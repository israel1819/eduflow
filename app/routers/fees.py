# =============================================================================
# app/routers/fees.py
# =============================================================================

from fastapi import APIRouter, Depends, Request, HTTPException, status, Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from decimal import Decimal

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_super_admin, require_student
from app.models.fee import FeeRecord, FeeStatus, Payment
from app.models.user import User, UserRole
from app.schemas.fee import FeeCreateRequest, FeeRecordResponse, CreateOrderResponse, FeeSummaryResponse
from app.services.fee_service import (
    create_fee_record, create_razorpay_order,
    verify_webhook_signature, process_webhook_payment,
)
from app.tasks.pdf_tasks import generate_and_send_receipt

router = APIRouter(prefix="/fees", tags=["Fees & Payments"])


@router.post(
    "/create",
    response_model=FeeRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a fee obligation for a student (SUPER_ADMIN only)",
)
async def create_fee(
    data: FeeCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_super_admin),
):
    """HOD creates a new fee entry (e.g. tuition, hostel) for a student."""
    record = await create_fee_record(
        student_id=data.student_id,
        fee_type=data.fee_type,
        amount=data.amount,
        due_date=data.due_date,
        semester=data.semester,
        admin_id=str(current_user.id),
        db=db,
    )
    return FeeRecordResponse.model_validate(record)


@router.get(
    "/my",
    response_model=FeeSummaryResponse,
    summary="Get my fee summary (USER only)",
)
async def my_fees(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_student),
):
    """Returns all fee records with totals for the current student."""
    result = await db.execute(
        select(FeeRecord)
        .where(FeeRecord.student_id == str(current_user.id))
        .order_by(FeeRecord.due_date.asc())
    )
    records = result.scalars().all()

    total_pending = sum(r.amount for r in records if r.status == FeeStatus.PENDING)
    total_paid = sum(r.amount for r in records if r.status == FeeStatus.PAID)

    return FeeSummaryResponse(
        total_pending=total_pending,
        total_paid=total_paid,
        fee_records=[FeeRecordResponse.model_validate(r) for r in records],
    )


@router.post(
    "/order",
    response_model=CreateOrderResponse,
    summary="Create a Razorpay payment order (USER only)",
)
async def create_order(
    fee_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_student),
):
    """
    Initiates the payment flow for a pending fee.
    Returns the Razorpay order data needed by the frontend checkout.
    """
    order_data = await create_razorpay_order(
        fee_id=fee_id,
        student_id=str(current_user.id),
        db=db,
    )
    return CreateOrderResponse(**order_data)


@router.post(
    "/webhook",
    summary="Razorpay webhook — payment confirmation (PUBLIC, signature-verified)",
    status_code=status.HTTP_200_OK,
)
async def razorpay_webhook(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Razorpay calls this endpoint when a payment is completed.

    SECURITY:
    1. Read raw request body (signature is computed on exact bytes).
    2. Verify HMAC-SHA256 signature using webhook secret.
    3. Only then process the payment — prevents spoofed webhook calls.

    Returns {"status": "ok"} immediately; PDF generation happens in background.
    """
    body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    # Reject if signature fails
    if not verify_webhook_signature(body, signature):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    import json
    payload = json.loads(body)

    # Extract payment info from Razorpay payload structure
    payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
    order_id = payment_entity.get("order_id")
    payment_id = payment_entity.get("id")
    method = payment_entity.get("method")

    if not order_id or not payment_id:
        raise HTTPException(status_code=400, detail="Missing payment data in webhook")

    payment = await process_webhook_payment(order_id, payment_id, method, db)

    # Dispatch background task: generate receipt, send email + push
    generate_and_send_receipt.delay(str(payment.id))

    return {"status": "ok"}


@router.get(
    "/receipt/{payment_id}",
    summary="Download PDF receipt (USER only — own payments)",
)
async def get_receipt(
    payment_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_student),
):
    """
    Returns a presigned S3 URL to download the payment PDF receipt.
    Students can only access their own receipts.
    """
    result = await db.execute(
        select(Payment)
        .where(Payment.id == payment_id)
        .where(Payment.student_id == str(current_user.id))
    )
    payment = result.scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")

    if not payment.receipt_url:
        raise HTTPException(status_code=404, detail="Receipt not yet generated")

    return {"receipt_url": payment.receipt_url}


@router.get(
    "/history",
    summary="Transaction history (USER sees own; ADMIN sees department)",
)
async def payment_history(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns payment transaction history."""
    query = select(Payment)
    if current_user.role == UserRole.USER:
        query = query.where(Payment.student_id == str(current_user.id))

    query = query.order_by(Payment.created_at.desc()).limit(100)
    result = await db.execute(query)
    payments = result.scalars().all()

    return [
        {
            "id": str(p.id),
            "gateway_order_id": p.gateway_order_id,
            "gateway_payment_id": p.gateway_payment_id,
            "amount": float(p.amount),
            "method": p.method,
            "status": p.status.value,
            "paid_at": str(p.paid_at) if p.paid_at else None,
            "receipt_url": p.receipt_url,
        }
        for p in payments
    ]
