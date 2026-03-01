# =============================================================================
# app/services/exam_service.py
# =============================================================================

from datetime import datetime, timezone, timedelta
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.exam import (
    Exam, ExamStatus, Question, QuestionType, Option,
    ExamSession, ExamSubmission, SubmissionAnswer,
)
from app.models.user import User
from app.schemas.exam import ExamCreateRequest, ExamSubmitRequest, LeaderboardEntry


async def create_exam_with_questions(
    data: ExamCreateRequest,
    admin_id: str,
    db: AsyncSession,
) -> Exam:
    """
    Create an exam and all its questions/options in ONE transaction.
    If anything fails, everything rolls back — no partial data.
    """
    exam = Exam(
        title=data.title,
        description=data.description,
        created_by=admin_id,
        department_id=data.department_id,
        start_time=data.start_time,
        duration_minutes=data.duration_minutes,
        total_marks=data.total_marks,
        status=ExamStatus.DRAFT,
    )
    db.add(exam)
    await db.flush()  # Get exam.id without committing

    for q_data in data.questions:
        question = Question(
            exam_id=exam.id,
            text=q_data.text,
            type=q_data.type,
            marks=q_data.marks,
            order=q_data.order,
        )
        db.add(question)
        await db.flush()  # Get question.id

        for opt_data in q_data.options:
            option = Option(
                question_id=question.id,
                text=opt_data.text,
                is_correct=opt_data.is_correct,
            )
            db.add(option)

    await db.commit()
    await db.refresh(exam)
    return exam


async def start_exam_session(
    exam_id: str,
    student_id: str,
    db: AsyncSession,
) -> Exam:
    """
    Start a student's exam session.

    RULES:
    1. Exam must be PUBLISHED.
    2. Current time must be within [start_time, start_time + duration].
    3. Student must not have already submitted.
    4. Creates an ExamSession record to track time.
    """
    result = await db.execute(select(Exam).where(Exam.id == exam_id))
    exam = result.scalar_one_or_none()

    if not exam or exam.status != ExamStatus.PUBLISHED:
        raise HTTPException(status_code=404, detail="Exam not found or not yet published")

    now = datetime.now(timezone.utc)
    exam_end = exam.start_time + timedelta(minutes=exam.duration_minutes)

    if now < exam.start_time:
        raise HTTPException(status_code=400, detail=f"Exam starts at {exam.start_time.isoformat()}")
    if now > exam_end:
        raise HTTPException(status_code=400, detail="Exam time has expired")

    # Check if already submitted
    submitted_check = await db.execute(
        select(ExamSubmission)
        .where(ExamSubmission.exam_id == exam_id)
        .where(ExamSubmission.student_id == student_id)
    )
    if submitted_check.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="You have already submitted this exam")

    # Create or get session (idempotent)
    session_check = await db.execute(
        select(ExamSession)
        .where(ExamSession.exam_id == exam_id)
        .where(ExamSession.student_id == student_id)
    )
    if not session_check.scalar_one_or_none():
        session = ExamSession(
            exam_id=exam_id,
            student_id=student_id,
            started_at=now,
            ends_at=exam_end,
        )
        db.add(session)
        await db.commit()

    return exam


async def submit_exam(
    exam_id: str,
    student_id: str,
    data: ExamSubmitRequest,
    db: AsyncSession,
) -> tuple[ExamSubmission, list[LeaderboardEntry]]:
    """
    Process exam submission:
    1. Auto-grade MCQ answers.
    2. Flag DESCRIPTIVE answers for manual review.
    3. Compute total score.
    4. Return updated leaderboard.
    """
    # Check session exists (student must have started the exam)
    session_result = await db.execute(
        select(ExamSession)
        .where(ExamSession.exam_id == exam_id)
        .where(ExamSession.student_id == student_id)
    )
    if not session_result.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="You haven't started this exam")

    total_score = Decimal("0")
    is_pending_review = False
    submission_answers = []

    for answer_data in data.answers:
        # Fetch the question
        q_result = await db.execute(select(Question).where(Question.id == answer_data.question_id))
        question = q_result.scalar_one_or_none()
        if not question:
            continue

        answer = SubmissionAnswer(
            question_id=question.id,
            selected_option_id=answer_data.selected_option_id,
            descriptive_answer=answer_data.descriptive_answer,
        )

        if question.type == QuestionType.MCQ and answer_data.selected_option_id:
            # Auto-grade: check if selected option is the correct one
            opt_result = await db.execute(
                select(Option).where(Option.id == answer_data.selected_option_id)
            )
            option = opt_result.scalar_one_or_none()
            if option and option.is_correct:
                answer.is_correct = True
                answer.marks_awarded = Decimal(str(question.marks))
                total_score += answer.marks_awarded
            else:
                answer.is_correct = False
                answer.marks_awarded = Decimal("0")
        elif question.type == QuestionType.DESCRIPTIVE:
            # Must be manually graded by admin later
            is_pending_review = True

        submission_answers.append(answer)

    # Create submission
    submission = ExamSubmission(
        exam_id=exam_id,
        student_id=student_id,
        total_score=total_score if not is_pending_review else None,
        is_pending_review=is_pending_review,
    )
    db.add(submission)
    await db.flush()

    for ans in submission_answers:
        ans.submission_id = submission.id
        db.add(ans)

    await db.commit()
    await db.refresh(submission)

    # Build updated leaderboard
    leaderboard = await get_exam_leaderboard(exam_id, db)
    return submission, leaderboard


async def get_exam_leaderboard(exam_id: str, db: AsyncSession) -> list[LeaderboardEntry]:
    """
    Compute the current exam leaderboard.
    Sorted by total_score DESC, then submitted_at ASC (earlier = better on tie).
    """
    result = await db.execute(
        select(ExamSubmission, User.name)
        .join(User, User.id == ExamSubmission.student_id)
        .where(ExamSubmission.exam_id == exam_id)
        .where(ExamSubmission.total_score.isnot(None))
        .order_by(ExamSubmission.total_score.desc(), ExamSubmission.submitted_at.asc())
    )
    rows = result.all()

    leaderboard = []
    for rank, (submission, student_name) in enumerate(rows, start=1):
        leaderboard.append(LeaderboardEntry(
            rank=rank,
            student_name=student_name,
            score=float(submission.total_score),
            submitted_at=submission.submitted_at,
        ))

    return leaderboard
