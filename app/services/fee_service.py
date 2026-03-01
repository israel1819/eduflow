# =============================================================================
# app/services/fee_service.py
# =============================================================================

import hmac
import hashlib
from decimal import Decimal
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.fee import FeeRecord, FeeStatus, Payment, PaymentStatus
from app.models.user import User
from app.core.config import settings


async def create_fee_record(
    student_id: str,
    fee_type: str,
    amount: Decimal,
    due_date,
    semester: str | None,
    admin_id: str,
    db: AsyncSession,
) -> FeeRecord:
    """SUPER_ADMIN creates a new fee obligation for a student."""
    record = FeeRecord(
        student_id=student_id,
        fee_type=fee_type,
        amount=amount,
        due_date=due_date,
        semester=semester,
        status=FeeStatus.PENDING,
    )
    db.add(record)
    await db.commit()
    await db.refresh(record)
    return record


async def create_razorpay_order(
    fee_id: str,
    student_id: str,
    db: AsyncSession,
) -> dict:
    """
    Create a Razorpay payment order and store a PENDING payment record.

    Returns the order data needed by the frontend to open Razorpay checkout.
    """
    import razorpay  # Imported here to avoid ImportError if razorpay not installed

    # Fetch the fee record
    result = await db.execute(
        select(FeeRecord)
        .where(FeeRecord.id == fee_id)
        .where(FeeRecord.student_id == student_id)
        .where(FeeRecord.status == FeeStatus.PENDING)
    )
    fee = result.scalar_one_or_none()
    if not fee:
        raise HTTPException(status_code=404, detail="Fee record not found or already paid")

    try:
        client = razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )
        # Razorpay expects amount in paise (smallest INR unit)
        amount_paise = int(fee.amount * 100)
        order = client.order.create({
            "amount": amount_paise,
            "currency": "INR",
            "receipt": str(fee.id),
        })
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Payment gateway error: {str(e)}")

    # Store pending payment
    payment = Payment(
        student_id=student_id,
        gateway_order_id=order["id"],
        amount=fee.amount,
        status=PaymentStatus.PENDING,
    )
    db.add(payment)
    await db.commit()

    return {
        "order_id": order["id"],
        "amount": amount_paise,
        "currency": "INR",
        "key_id": settings.RAZORPAY_KEY_ID,  # Safe to expose to frontend
    }


def verify_webhook_signature(body: bytes, signature: str) -> bool:
    """
    Verify Razorpay webhook authenticity using HMAC-SHA256.

    SECURITY: Uses hmac.compare_digest() — constant-time comparison that
    prevents timing attacks (where attacker could guess signature byte-by-byte
    based on how long the comparison takes).
    """
    expected = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode(),
        body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


async def process_webhook_payment(
    order_id: str,
    payment_id: str,
    method: str | None,
    db: AsyncSession,
) -> Payment:
    """
    Called after Razorpay webhook is verified.
    Marks payment CAPTURED and fee record PAID.
    """
    # Find the payment by order_id
    result = await db.execute(
        select(Payment).where(Payment.gateway_order_id == order_id)
    )
    payment = result.scalar_one_or_none()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found")

    # Update payment
    payment.gateway_payment_id = payment_id
    payment.status = PaymentStatus.CAPTURED
    payment.method = method
    payment.paid_at = datetime.now(timezone.utc)

    # Find and update the associated fee record
    fee_result = await db.execute(
        select(FeeRecord)
        .where(FeeRecord.student_id == payment.student_id)
        .where(FeeRecord.status == FeeStatus.PENDING)
    )
    fee = fee_result.scalar_one_or_none()
    if fee:
        fee.status = FeeStatus.PAID
        fee.payment_id = payment.id

    await db.commit()
    await db.refresh(payment)
    return payment
