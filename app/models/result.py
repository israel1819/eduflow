# =============================================================================
# app/models/result.py
# =============================================================================

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import String, DateTime, Numeric, Boolean, Integer, ForeignKey, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Result(Base):
    """
    Stores a student's marks for one subject in one exam.
    is_published controls visibility: admins upload first, then publish when ready.
    """
    __tablename__ = "results"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    student_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    exam_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("exams.id", ondelete="RESTRICT"), nullable=False
    )
    subject_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("subjects.id", ondelete="RESTRICT"), nullable=False
    )

    marks_obtained: Mapped[Decimal] = mapped_column(Numeric(6, 2), nullable=False)
    max_marks: Mapped[Decimal] = mapped_column(Numeric(6, 2), nullable=False)
    grade: Mapped[str] = mapped_column(String(5), nullable=False)   # "A+", "A", "B", "C", "D", "F"

    # Rank computed at query time using window functions; stored as a cache
    rank: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # Admin uploads results privately, then publishes to reveal to students
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    student: Mapped["User"] = relationship("User")
    subject: Mapped["Subject"] = relationship("Subject")

    __table_args__ = (
        # One result per student per subject per exam
        UniqueConstraint("student_id", "exam_id", "subject_id", name="uq_result_student_exam_subject"),
        Index("ix_results_student_id", "student_id"),
        Index("ix_results_exam_id", "exam_id"),
    )
