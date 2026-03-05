# =============================================================================
# app/models/exam.py
# =============================================================================
# Exam, Question, Option, Submission, and Session models.
#
# DATA FLOW:
#   Admin creates Exam → Admin adds Questions & Options
#   Student starts Exam → ExamSession created (timer starts)
#   Student submits → ExamSubmission + SubmissionAnswers stored
#   MCQ graded automatically; DESCRIPTIVE graded manually by admin
# =============================================================================

import uuid
from datetime import datetime
from decimal import Decimal
from enum import Enum as PyEnum

from sqlalchemy import (
    String, DateTime, Integer, Boolean, Text, Numeric,
    ForeignKey, Enum, UniqueConstraint, Index
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


class ExamStatus(str, PyEnum):
    DRAFT = "DRAFT"           # Admin is still preparing questions
    PUBLISHED = "PUBLISHED"   # Visible to students; can be started
    COMPLETED = "COMPLETED"   # Past end time; no new submissions


class QuestionType(str, PyEnum):
    MCQ = "MCQ"               # Auto-graded using is_correct on Option
    DESCRIPTIVE = "DESCRIPTIVE"  # Manually graded by admin


class Exam(Base):
    __tablename__ = "exams"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_by: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    department_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=True
    )

    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    total_marks: Mapped[int] = mapped_column(Integer, nullable=False)

    status: Mapped[ExamStatus] = mapped_column(
        Enum(ExamStatus, name="exam_status_enum"),
        nullable=False,
        default=ExamStatus.DRAFT,
    )
    admin_comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    admin_results_comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    creator: Mapped["User"] = relationship("User", foreign_keys=[created_by])
    questions: Mapped[list["Question"]] = relationship("Question", back_populates="exam", order_by="Question.order")

    __table_args__ = (Index("ix_exams_status", "status"),)


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    exam_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False
    )
    text: Mapped[str] = mapped_column(Text, nullable=False)
    type: Mapped[QuestionType] = mapped_column(
        Enum(QuestionType, name="question_type_enum"), nullable=False
    )
    marks: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)  # Display order

    # ── Relationships ─────────────────────────────────────────────────────────
    exam: Mapped["Exam"] = relationship("Exam", back_populates="questions")
    options: Mapped[list["Option"]] = relationship("Option", back_populates="question")

    __table_args__ = (Index("ix_questions_exam_id", "exam_id"),)


class Option(Base):
    __tablename__ = "options"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    question_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False
    )
    text: Mapped[str] = mapped_column(Text, nullable=False)

    # SECURITY: is_correct is NEVER returned to students via API (excluded in response schema)
    is_correct: Mapped[bool] = mapped_column(Boolean, default=False)

    # ── Relationships ─────────────────────────────────────────────────────────
    question: Mapped["Question"] = relationship("Question", back_populates="options")

    __table_args__ = (Index("ix_options_question_id", "question_id"),)


class ExamSession(Base):
    """
    Tracks when a student started the exam (for timer enforcement).
    One per student per exam — prevents re-taking or extending.
    """
    __tablename__ = "exam_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    exam_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False
    )
    student_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    ends_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)  # started_at + duration

    __table_args__ = (
        UniqueConstraint("exam_id", "student_id", name="uq_exam_session_student"),
    )


class ExamSubmission(Base):
    """
    Final submission record — one per student per exam.
    MCQ scores auto-computed; DESCRIPTIVE pending until admin grades.
    """
    __tablename__ = "exam_submissions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    exam_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("exams.id", ondelete="CASCADE"), nullable=False
    )
    student_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    total_score: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)  # null until all graded
    is_pending_review: Mapped[bool] = mapped_column(Boolean, default=False)  # True if any DESCRIPTIVE answers

    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    student: Mapped["User"] = relationship("User")
    answers: Mapped[list["SubmissionAnswer"]] = relationship("SubmissionAnswer", back_populates="submission")

    __table_args__ = (
        UniqueConstraint("exam_id", "student_id", name="uq_submission_student_exam"),
        Index("ix_submissions_exam_id", "exam_id"),
    )


class SubmissionAnswer(Base):
    """One answer per question in an ExamSubmission."""
    __tablename__ = "submission_answers"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    submission_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("exam_submissions.id", ondelete="CASCADE"), nullable=False
    )
    question_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False
    )

    # For MCQ
    selected_option_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("options.id", ondelete="SET NULL"), nullable=True
    )
    # For DESCRIPTIVE
    descriptive_answer: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Grading result
    is_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    marks_awarded: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)

    # ── Relationships ─────────────────────────────────────────────────────────
    submission: Mapped["ExamSubmission"] = relationship("ExamSubmission", back_populates="answers")

    __table_args__ = (Index("ix_submission_answers_submission_id", "submission_id"),)
