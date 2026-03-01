# =============================================================================
# app/schemas/announcement.py
# =============================================================================

from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, Literal
from app.models.announcement import TargetRole


class AnnouncementCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    body: str = Field(min_length=10)
    target_role: TargetRole = TargetRole.ALL
    target_department_id: Optional[str] = None
    scheduled_at: Optional[datetime] = None     # Future scheduling via Celery ETA
    attachment_url: Optional[str] = None


class AnnouncementResponse(BaseModel):
    id: str
    title: str
    body: str
    target_role: TargetRole
    attachment_url: Optional[str]
    created_at: datetime
    is_read: bool = False  # Computed via LEFT JOIN on announcement_reads

    model_config = {"from_attributes": True}


# =============================================================================
# app/schemas/result.py
# =============================================================================
from pydantic import BaseModel
from decimal import Decimal


class ResultUploadRow(BaseModel):
    """One row from the CSV upload."""
    student_email: str
    subject_name: str
    marks_obtained: Decimal
    max_marks: Decimal
    exam_id: str


class ResultResponse(BaseModel):
    """Student view of their own result."""
    exam_title: str
    subject_name: str
    marks_obtained: Decimal
    max_marks: Decimal
    grade: str
    rank: Optional[int]
    class_average: Optional[float]


class ResultUploadResponse(BaseModel):
    saved: int
    errors: list[str] = []
