# =============================================================================
# app/schemas/fee.py
# =============================================================================

from pydantic import BaseModel, Field
from datetime import date, datetime
from decimal import Decimal
from typing import Optional
from app.models.fee import FeeStatus, PaymentStatus


class FeeCreateRequest(BaseModel):
    """POST /fees/create — SUPER_ADMIN creates a fee record for a student."""
    student_id: str
    fee_type: str = Field(min_length=2, max_length=100)  # "Tuition", "Hostel"
    amount: Decimal = Field(gt=0, description="Amount in INR (rupees, not paise)")
    due_date: date
    semester: Optional[str] = None


class FeeRecordResponse(BaseModel):
    """Fee record as seen by student."""
    id: str
    fee_type: str
    amount: Decimal
    due_date: date
    status: FeeStatus
    semester: Optional[str]

    model_config = {"from_attributes": True}


class CreateOrderResponse(BaseModel):
    """Returned after creating a Razorpay order — sent to frontend to open checkout."""
    order_id: str
    amount: int          # In paise (multiply rupees by 100)
    currency: str = "INR"
    key_id: str          # Razorpay key_id (safe to expose to frontend)


class PaymentResponse(BaseModel):
    """Transaction record response."""
    id: str
    gateway_order_id: str
    gateway_payment_id: Optional[str]
    amount: Decimal
    method: Optional[str]
    status: PaymentStatus
    paid_at: Optional[datetime]

    model_config = {"from_attributes": True}


class FeeSummaryResponse(BaseModel):
    """Aggregated fee summary returned to student dashboard."""
    total_pending: Decimal
    total_paid: Decimal
    fee_records: list[FeeRecordResponse]
