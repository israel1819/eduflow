# =============================================================================
# app/routers/exams.py
# =============================================================================
# Exam router — CRUD, session management, submission, WebSocket leaderboard.
#
# WEBSOCKET FLOW:
#   1. Client connects: ws://api/v1/exams/{exam_id}/leaderboard/ws?token=<jwt>
#   2. Server verifies JWT from query param (cookies can't be sent via WS).
#   3. Server sends current leaderboard snapshot immediately.
#   4. Every time a student submits, server broadcasts updated leaderboard.
#   5. On disconnect, connection is removed from the room.
# =============================================================================

import json
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, status, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, require_student, require_super_admin
from app.core.security import verify_token
from app.models.exam import Exam, ExamStatus
from app.models.user import User
from app.schemas.exam import (
    ExamCreateRequest, ExamResponse, ExamSubmitRequest,
    SubmissionResponse, ManualGradeRequest,
)
from app.services.exam_service import (
    create_exam_with_questions, start_exam_session,
    submit_exam, get_exam_leaderboard,
)
from app.utils.websocket_manager import ws_manager

router = APIRouter(prefix="/exams", tags=["Exams & Leaderboard"])


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Create exam with questions (ADMIN only)",
)
async def create_exam(
    data: ExamCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Create an exam with all its questions and MCQ options in a single transaction.
    Exam starts in DRAFT status — admin must publish it before students can access.
    """
    exam = await create_exam_with_questions(data, str(current_user.id), db)
    return {"id": str(exam.id), "title": exam.title, "status": exam.status.value}


@router.get(
    "",
    summary="List published/active exams",
)
async def list_exams(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns published exams visible to the current user."""
    from sqlalchemy import select
    from app.models.user import UserRole
    
    stmt = select(Exam)
    
    if current_user.role == UserRole.USER:
        stmt = stmt.where(Exam.status == ExamStatus.PUBLISHED)
        
    result = await db.execute(stmt.order_by(Exam.start_time.asc()))
    exams = result.scalars().all()
    return [
        {
            "id": str(e.id),
            "title": e.title,
            "start_time": e.start_time.isoformat(),
            "duration_minutes": e.duration_minutes,
            "total_marks": e.total_marks,
            "status": e.status.value,
            "admin_comment": e.admin_comment,
            "admin_results_comment": e.admin_results_comment,
        }
        for e in exams
    ]


@router.patch(
    "/{exam_id}/publish",
    summary="Publish an exam (ADMIN only)",
)
async def publish_exam(
    exam_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Change exam status from DRAFT → PUBLISHED so students can see it."""
    from sqlalchemy import select, update
    await db.execute(
        update(Exam).where(Exam.id == exam_id).values(status=ExamStatus.PUBLISHED)
    )
    await db.commit()
    return {"message": "Exam published"}


@router.patch(
    "/{exam_id}/comment",
    summary="Add comment to an exam (SUPER_ADMIN only)",
)
async def comment_on_exam(
    exam_id: str,
    comment: str = Query(..., description="Comment text"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    """Super Admin can add remarks to an exam/timetable."""
    from sqlalchemy import update
    await db.execute(
        update(Exam).where(Exam.id == exam_id).values(admin_comment=comment)
    )
    await db.commit()
    return {"message": "Comment added successfully"}


@router.patch(
    "/{exam_id}/results_comment",
    summary="Add results comment to an exam (SUPER_ADMIN only)",
)
async def comment_on_exam_results(
    exam_id: str,
    comment: str = Query(..., description="Results comment text"),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    """Super Admin can add remarks to exam results."""
    from sqlalchemy import update
    await db.execute(
        update(Exam).where(Exam.id == exam_id).values(admin_results_comment=comment)
    )
    await db.commit()
    return {"message": "Results comment added successfully"}


@router.get(
    "/{exam_id}/start",
    summary="Start exam session (USER only)",
)
async def start_exam(
    exam_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_student),
):
    """
    Verify the exam is active, create an ExamSession record, and return questions.
    MCQ options are returned WITHOUT `is_correct` field (excluded in response schema).
    """
    from sqlalchemy import select as sa_select
    from sqlalchemy.orm import selectinload
    from app.models.exam import Exam as ExamModel, Question, Option

    exam = await start_exam_session(exam_id, str(current_user.id), db)

    # Load questions + options eagerly (avoids N+1 queries)
    exam_with_questions = await db.execute(
        sa_select(ExamModel)
        .options(
            selectinload(ExamModel.questions).selectinload(Question.options)
        )
        .where(ExamModel.id == exam_id)
    )
    full_exam = exam_with_questions.scalar_one()

    return {
        "exam_id": str(full_exam.id),
        "title": full_exam.title,
        "duration_minutes": full_exam.duration_minutes,
        "questions": [
            {
                "id": str(q.id),
                "text": q.text,
                "type": q.type.value,
                "marks": q.marks,
                "order": q.order,
                "options": [
                    {"id": str(o.id), "text": o.text}
                    # NOTE: is_correct deliberately excluded here
                    for o in q.options
                ],
            }
            for q in sorted(full_exam.questions, key=lambda q: q.order)
        ],
    }


@router.post(
    "/{exam_id}/submit",
    response_model=SubmissionResponse,
    summary="Submit exam answers (USER only)",
)
async def submit_exam_answers(
    exam_id: str,
    data: ExamSubmitRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_student),
):
    """
    Submit answers for an exam.
    - MCQ: auto-graded immediately.
    - DESCRIPTIVE: flagged for manual admin review.

    After scoring, broadcasts updated leaderboard to all connected WebSocket clients.
    """
    submission, leaderboard = await submit_exam(
        exam_id=exam_id,
        student_id=str(current_user.id),
        data=data,
        db=db,
    )

    # Broadcast updated leaderboard to all WebSocket watchers
    leaderboard_data = [
        {
            "rank": entry.rank,
            "student_name": entry.student_name,
            "score": entry.score,
            "submitted_at": entry.submitted_at.isoformat(),
        }
        for entry in leaderboard
    ]
    await ws_manager.broadcast_to_exam(exam_id, leaderboard_data)

    return SubmissionResponse.model_validate(submission)


@router.patch(
    "/{exam_id}/grade/{submission_id}",
    summary="Manually grade a descriptive answer (ADMIN only)",
)
async def manual_grade(
    exam_id: str,
    submission_id: str,
    data: ManualGradeRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Admin grades a DESCRIPTIVE submission answer.
    After grading, total_score is recomputed and leaderboard is updated.
    """
    from sqlalchemy import select, update
    from app.models.exam import SubmissionAnswer, ExamSubmission
    from decimal import Decimal

    # Update the specific answer
    await db.execute(
        update(SubmissionAnswer)
        .where(SubmissionAnswer.id == data.answer_id)
        .values(marks_awarded=data.marks_awarded, is_correct=data.marks_awarded > 0)
    )

    # Recompute total score for this submission
    from sqlalchemy import func
    score_result = await db.execute(
        select(func.sum(SubmissionAnswer.marks_awarded))
        .where(SubmissionAnswer.submission_id == submission_id)
    )
    total = score_result.scalar() or Decimal("0")

    await db.execute(
        update(ExamSubmission)
        .where(ExamSubmission.id == submission_id)
        .values(total_score=total)
    )
    await db.commit()

    # Rebroadcast updated leaderboard
    leaderboard = await get_exam_leaderboard(exam_id, db)
    await ws_manager.broadcast_to_exam(
        exam_id,
        [{"rank": e.rank, "student_name": e.student_name, "score": e.score} for e in leaderboard],
    )
    return {"message": "Grade saved", "total_score": float(total)}


# =============================================================================
# WebSocket endpoint — Live Leaderboard
# =============================================================================

@router.websocket("/{exam_id}/leaderboard/ws")
async def leaderboard_websocket(
    exam_id: str,
    websocket: WebSocket,
    token: str = Query(..., description="JWT access token (passed as query param)"),
    db: AsyncSession = Depends(get_db),
):
    """
    WebSocket endpoint for live exam leaderboard.

    Connection URL: ws://api/v1/exams/{exam_id}/leaderboard/ws?token=<jwt>

    On connect:
    - Validates JWT token (from query param — cookies can't be sent via WS).
    - Sends the current leaderboard snapshot immediately.
    - Keeps connection open; updates pushed when any student submits.

    On disconnect:
    - Cleans up the connection from the room.
    """
    # Verify JWT from query param
    payload = verify_token(token, expected_type="access")
    if not payload:
        await websocket.close(code=4001, reason="Invalid or expired token")
        return

    # Connect to exam room
    await ws_manager.connect(websocket, exam_id)

    try:
        # Send current leaderboard snapshot on connect
        leaderboard = await get_exam_leaderboard(exam_id, db)
        snapshot = [
            {
                "rank": e.rank,
                "student_name": e.student_name,
                "score": e.score,
                "submitted_at": e.submitted_at.isoformat(),
            }
            for e in leaderboard
        ]
        await websocket.send_text(json.dumps({
            "type": "leaderboard_snapshot",
            "data": snapshot,
        }))

        # Keep the connection alive — receive (and ignore) any client messages
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        # Normal disconnect — clean up
        ws_manager.disconnect(websocket, exam_id)
    except Exception:
        # Unexpected error — also clean up
        ws_manager.disconnect(websocket, exam_id)
