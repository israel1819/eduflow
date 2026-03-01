# =============================================================================
# app/schemas/attendance.py
# =============================================================================

from pydantic import BaseModel, EmailStr, field_validator
from datetime import date
from app.models.attendance import AttendanceStatus


class AttendanceRowSchema(BaseModel):
    """Represents one row parsed from the uploaded CSV."""
    student_email: EmailStr
    date: date
    status: AttendanceStatus
    subject_id: str

    @field_validator("date")
    @classmethod
    def date_not_future(cls, v):
        from datetime import date as dt
        if v > dt.today():
            raise ValueError("Attendance date cannot be in the future")
        return v


class ManualAttendanceRequest(BaseModel):
    """POST /attendance/manual — mark a single attendance record."""
    student_id: str
    subject_id: str
    date: date
    status: AttendanceStatus


class AttendanceUploadResponse(BaseModel):
    """Summary returned after CSV upload."""
    saved: int
    absent_notified: int
    errors: list[str] = []  # Any row-level validation errors


class SubjectAttendanceSummary(BaseModel):
    """Per-subject attendance breakdown for a student."""
    subject_id: str
    subject_name: str
    present: int
    absent: int
    leave: int
    total: int
    percentage: float  # (present / total) * 100
