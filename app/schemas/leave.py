# =============================================================================
# app/schemas/leave.py
# =============================================================================

from pydantic import BaseModel, Field, field_validator, model_validator
from datetime import date
from typing import Literal, Optional
from app.models.leave import LeaveStatus


class LeaveApplyRequest(BaseModel):
    """POST /leave/apply — student submits a leave application."""
    from_date: date
    to_date: date
    reason: str = Field(min_length=10, max_length=1000)
    attachment_url: Optional[str] = None

    @field_validator("from_date")
    @classmethod
    def from_date_not_past(cls, v):
        from datetime import date as dt
        if v < dt.today():
            raise ValueError("from_date must be today or in the future")
        return v

    @model_validator(mode="after")
    def validate_duration(self):
        """Ensure to_date >= from_date and total leave <= 30 days."""
        if self.to_date < self.from_date:
            raise ValueError("to_date must be on or after from_date")
        duration = (self.to_date - self.from_date).days + 1
        if duration > 30:
            raise ValueError("Leave duration cannot exceed 30 days")
        return self


class LeaveReviewRequest(BaseModel):
    """PATCH /leave/{id}/review — admin approves or declines."""
    status: Literal["APPROVED", "DECLINED"]
    admin_remark: Optional[str] = Field(None, max_length=500)


class LeaveResponse(BaseModel):
    """Leave record returned to client."""
    id: str
    from_date: date
    to_date: date
    reason: str
    status: LeaveStatus
    admin_remark: Optional[str]
    attachment_url: Optional[str]
    created_at: str

    model_config = {"from_attributes": True}
