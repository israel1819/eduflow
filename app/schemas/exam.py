# =============================================================================
# app/schemas/exam.py
# =============================================================================

from pydantic import BaseModel, Field
from datetime import datetime
from decimal import Decimal
from typing import Optional
from app.models.exam import ExamStatus, QuestionType


# ── Request schemas ───────────────────────────────────────────────────────────

class OptionCreateRequest(BaseModel):
    text: str
    is_correct: bool = False


class QuestionCreateRequest(BaseModel):
    text: str
    type: QuestionType
    marks: int = Field(ge=1)
    order: int = Field(ge=0, default=0)
    options: list[OptionCreateRequest] = []  # Only relevant for MCQ


class ExamCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    description: Optional[str] = None
    start_time: datetime
    duration_minutes: int = Field(ge=5, le=300)
    total_marks: int = Field(ge=1)
    department_id: Optional[str] = None
    questions: list[QuestionCreateRequest] = []


class AnswerSubmitRequest(BaseModel):
    """One answer in an exam submission."""
    question_id: str
    selected_option_id: Optional[str] = None    # For MCQ
    descriptive_answer: Optional[str] = None    # For DESCRIPTIVE


class ExamSubmitRequest(BaseModel):
    answers: list[AnswerSubmitRequest]


class ManualGradeRequest(BaseModel):
    """PATCH /exams/{id}/grade/{submission_id} — admin grades a DESCRIPTIVE answer."""
    marks_awarded: Decimal = Field(ge=0)
    answer_id: str  # SubmissionAnswer.id


# ── Response schemas ──────────────────────────────────────────────────────────

class OptionResponse(BaseModel):
    """Option returned to students — is_correct is EXCLUDED for security."""
    id: str
    text: str
    model_config = {"from_attributes": True}


class QuestionResponse(BaseModel):
    id: str
    text: str
    type: QuestionType
    marks: int
    order: int
    options: list[OptionResponse]
    model_config = {"from_attributes": True}


class ExamResponse(BaseModel):
    id: str
    title: str
    description: Optional[str]
    start_time: datetime
    duration_minutes: int
    total_marks: int
    status: ExamStatus
    questions: list[QuestionResponse] = []
    model_config = {"from_attributes": True}


class LeaderboardEntry(BaseModel):
    """Single row in the live leaderboard."""
    rank: int
    student_name: str
    score: float
    submitted_at: datetime


class SubmissionResponse(BaseModel):
    id: str
    total_score: Optional[Decimal]
    is_pending_review: bool
    submitted_at: datetime
    model_config = {"from_attributes": True}
