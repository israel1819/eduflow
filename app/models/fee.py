# =============================================================================
# app/models/fee.py
# =============================================================================
# Fee records and payment tracking.
#
# DATA INTEGRITY:
#   - Amounts stored as NUMERIC(10,2) in paise (smallest INR unit).
#   - Financial records are NEVER hard-deleted (audit, legal compliance).
#   - Payment and FeeRecord are separate tables:
#       FeeRecord → what is owed
#       Payment   → how it was paid
# =============================================================================

import uuid
from datetime import datetime, date
from enum import Enum as PyEnum
from decimal import Decimal

from sqlalchemy import String, DateTime, Date, Numeric, Text, ForeignKey, Enum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


class FeeStatus(str, PyEnum):
    PENDING = "PENDING"
    PARTIAL = "PARTIAL"
    PAID = "PAID"
    OVERDUE = "OVERDUE"


class PaymentStatus(str, PyEnum):
    PENDING = "PENDING"     # Order created, awaiting payment
    CAPTURED = "CAPTURED"   # Payment successful (confirmed by webhook)
    FAILED = "FAILED"       # Payment failed or expired


class Payment(Base):
    """
    Records each payment gateway transaction.
    Created when a student initiates checkout; updated by webhook on completion.
    """
    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    student_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    # Razorpay identifiers
    gateway_order_id: Mapped[str] = mapped_column(String(100), nullable=False)    # Created by us
    gateway_payment_id: Mapped[str | None] = mapped_column(String(100), nullable=True)  # Returned by Razorpay

    # Amount in paise (INR smallest unit): ₹100 = 10000 paise
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)

    method: Mapped[str | None] = mapped_column(String(50), nullable=True)  # "upi", "card", "netbanking"
    status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, name="payment_status_enum"),
        nullable=False,
        default=PaymentStatus.PENDING,
    )

    # S3 URL to the PDF receipt (generated asynchronously after payment)
    receipt_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    student: Mapped["User"] = relationship("User")

    __table_args__ = (
        Index("ix_payments_student_id", "student_id"),
        Index("ix_payments_gateway_order_id", "gateway_order_id"),
    )


class FeeRecord(Base):
    """
    Represents a fee that a student owes (e.g. tuition, hostel, exam fee).
    Linked to a Payment once paid.
    """
    __tablename__ = "fee_records"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    student_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    fee_type: Mapped[str] = mapped_column(String(100), nullable=False)  # "Tuition", "Hostel", "Exam"
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    amount_paid: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False, default=0)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)
    semester: Mapped[str | None] = mapped_column(String(20), nullable=True)  # "2024-SEM1"

    status: Mapped[FeeStatus] = mapped_column(
        Enum(FeeStatus, name="fee_status_enum"),
        nullable=False,
        default=FeeStatus.PENDING,
    )

    # Linked payment (null until paid)
    payment_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("payments.id", ondelete="RESTRICT"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    student: Mapped["User"] = relationship("User")
    payment: Mapped["Payment"] = relationship("Payment")

    __table_args__ = (
        Index("ix_fee_records_student_id", "student_id"),
        Index("ix_fee_records_status", "status"),
    )
