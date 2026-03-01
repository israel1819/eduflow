# =============================================================================
# app/models/attendance.py
# =============================================================================
# Stores one attendance record per student per subject per date.
#
# CONSTRAINT: UniqueConstraint(student_id, subject_id, date) ensures
# that uploading the same CSV twice is safe — it's an upsert, not a duplicate insert.
# =============================================================================

import uuid
from datetime import datetime, date
from enum import Enum as PyEnum

from sqlalchemy import String, DateTime, Date, ForeignKey, Enum, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


class AttendanceStatus(str, PyEnum):
    """P = Present, A = Absent, L = Leave"""
    PRESENT = "PRESENT"
    ABSENT = "ABSENT"
    LEAVE = "LEAVE"


class Attendance(Base):
    __tablename__ = "attendance"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    # Who attended
    student_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    # Which subject
    subject_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("subjects.id", ondelete="RESTRICT"), nullable=False
    )

    date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[AttendanceStatus] = mapped_column(
        Enum(AttendanceStatus, name="attendance_status_enum"), nullable=False
    )

    # Which admin uploaded this record
    uploaded_by: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    student: Mapped["User"] = relationship("User", foreign_keys=[student_id])
    subject: Mapped["Subject"] = relationship("Subject")
    uploader: Mapped["User"] = relationship("User", foreign_keys=[uploaded_by])

    __table_args__ = (
        # Prevents duplicate records for same student/subject/date
        UniqueConstraint("student_id", "subject_id", "date", name="uq_attendance_student_subject_date"),
        Index("ix_attendance_student_id", "student_id"),
        Index("ix_attendance_subject_id", "subject_id"),
        Index("ix_attendance_date", "date"),
    )
