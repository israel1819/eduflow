# =============================================================================
# app/tasks/pdf_tasks.py
# =============================================================================
# Background task: generate PDF receipt and upload to S3.
# =============================================================================

import asyncio
import logging
from app.tasks.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    max_retries=3,
    default_retry_delay=30,
    name="app.tasks.pdf_tasks.generate_and_send_receipt",
)
def generate_and_send_receipt(self, payment_id: str):
    """
    After successful payment:
    1. Generate a PDF fee receipt using WeasyPrint.
    2. Upload PDF to AWS S3.
    3. Update payment.receipt_url in the database.
    4. Send email to student with receipt link.
    5. Send push notification.
    """
    try:
        asyncio.run(_generate_and_send_receipt_async(payment_id))
    except Exception as exc:
        logger.error(f"generate_and_send_receipt failed for payment {payment_id}: {exc}")
        raise self.retry(exc=exc)


async def _generate_and_send_receipt_async(payment_id: str):
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.fee import Payment
    from app.models.user import User
    from app.utils.pdf_generator import generate_fee_receipt, upload_pdf_to_s3
    from app.utils.mailer import send_email, fee_receipt_html
    from app.utils.push_notifications import send_to_one

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Payment).where(Payment.id == payment_id))
        payment = result.scalar_one_or_none()
        if not payment:
            return

        student_result = await db.execute(select(User).where(User.id == payment.student_id))
        student = student_result.scalar_one_or_none()
        if not student:
            return

        # Generate PDF bytes
        receipt_data = {
            "student_name": student.name,
            "roll_no": student.id[:8].upper(),
            "fee_type": "Fee Payment",
            "amount": f"₹{float(payment.amount):,.2f}",
            "payment_id": payment.gateway_payment_id or payment.id,
            "gateway_ref": payment.gateway_order_id,
            "paid_at": payment.paid_at.strftime("%d %b %Y, %I:%M %p") if payment.paid_at else "N/A",
            "college_name": "EduFlow College",
        }
        pdf_bytes = generate_fee_receipt(receipt_data)

        # Upload to S3
        s3_key = f"receipts/{payment.student_id}/{payment.id}.pdf"
        receipt_url = await upload_pdf_to_s3(pdf_bytes, s3_key)

        # Update payment record with receipt URL
        payment.receipt_url = receipt_url
        await db.commit()

        # Email with receipt link
        html = fee_receipt_html(
            student_name=student.name,
            amount=str(payment.amount),
            payment_id=str(payment.gateway_payment_id),
            paid_at=str(payment.paid_at),
            receipt_url=receipt_url,
        )
        await send_email(
            to=student.email,
            subject="Fee Receipt — EduFlow",
            html_content=html,
        )

        # Push notification
        if student.fcm_token:
            await send_to_one(
                student.fcm_token,
                title="Payment Successful ✅",
                body=f"₹{float(payment.amount):,.2f} paid. Receipt sent to your email.",
            )

        logger.info(f"Receipt generated for payment {payment_id}: {receipt_url}")
