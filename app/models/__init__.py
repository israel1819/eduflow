# =============================================================================
# app/models/__init__.py
# =============================================================================
# Re-export all models so Alembic can auto-discover them.
# Import this file in alembic/env.py BEFORE creating metadata.
# =============================================================================

from app.models.user import User, UserRole
from app.models.department import Department
from app.models.subject import Subject
from app.models.attendance import Attendance, AttendanceStatus
from app.models.leave import Leave, LeaveStatus
from app.models.fee import FeeRecord, FeeStatus, Payment, PaymentStatus
from app.models.result import Result
from app.models.exam import (
    Exam, ExamStatus,
    Question, QuestionType,
    Option,
    ExamSubmission, SubmissionAnswer,
    ExamSession,
)
from app.models.announcement import Announcement, AnnouncementRead, TargetRole

__all__ = [
    "User", "UserRole",
    "Department",
    "Subject",
    "Attendance", "AttendanceStatus",
    "Leave", "LeaveStatus",
    "FeeRecord", "FeeStatus", "Payment", "PaymentStatus",
    "Result",
    "Exam", "ExamStatus", "Question", "QuestionType",
    "Option", "ExamSubmission", "SubmissionAnswer", "ExamSession",
    "Announcement", "AnnouncementRead", "TargetRole",
]
