# =============================================================================
# app/routers/results.py
# =============================================================================

import csv
import io
from decimal import Decimal

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, func

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, require_student
from app.models.result import Result
from app.models.exam import Exam
from app.models.subject import Subject
from app.models.user import User
from app.tasks.notifications import notify_results_published

router = APIRouter(prefix="/results", tags=["Results & Marks"])


def _compute_grade(obtained: Decimal, maximum: Decimal) -> str:
    """Compute letter grade based on percentage score."""
    pct = float(obtained / maximum * 100) if maximum else 0
    if pct >= 90: return "A+"
    if pct >= 80: return "A"
    if pct >= 70: return "B"
    if pct >= 60: return "C"
    if pct >= 50: return "D"
    return "F"


@router.post(
    "/upload",
    status_code=status.HTTP_201_CREATED,
    summary="Upload marks CSV (ADMIN only)",
)
async def upload_results(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Parse a CSV of student marks and bulk-upsert into results table.
    Results are NOT published until admin explicitly calls the publish endpoint.

    CSV columns: student_email, subject_name, marks_obtained, max_marks, exam_id
    """
    content = await file.read()
    reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))

    saved = 0
    errors = []

    for i, row in enumerate(reader, start=2):
        try:
            student_email = row["student_email"].strip()
            subject_name = row["subject_name"].strip()
            marks_obtained = Decimal(row["marks_obtained"].strip())
            max_marks = Decimal(row["max_marks"].strip())
            exam_id = row["exam_id"].strip()

            # Look up student
            student_result = await db.execute(select(User).where(User.email == student_email))
            student = student_result.scalar_one_or_none()
            if not student:
                errors.append(f"Row {i}: Student '{student_email}' not found")
                continue

            # Look up subject by name
            subject_result = await db.execute(select(Subject).where(Subject.name == subject_name))
            subject = subject_result.scalar_one_or_none()
            if not subject:
                errors.append(f"Row {i}: Subject '{subject_name}' not found")
                continue

            grade = _compute_grade(marks_obtained, max_marks)

            # Upsert (update if exists, insert if not)
            from sqlalchemy.dialects.postgresql import insert as pg_insert
            stmt = pg_insert(Result).values(
                student_id=str(student.id),
                exam_id=exam_id,
                subject_id=str(subject.id),
                marks_obtained=marks_obtained,
                max_marks=max_marks,
                grade=grade,
                is_published=False,
            )
            stmt = stmt.on_conflict_do_update(
                constraint="uq_result_student_exam_subject",
                set_={
                    "marks_obtained": stmt.excluded.marks_obtained,
                    "max_marks": stmt.excluded.max_marks,
                    "grade": stmt.excluded.grade,
                },
            )
            await db.execute(stmt)
            saved += 1

        except Exception as e:
            errors.append(f"Row {i}: {str(e)}")

    await db.commit()
    return {"saved": saved, "errors": errors}


@router.patch(
    "/{exam_id}/publish",
    summary="Publish results for an exam (ADMIN only)",
)
async def publish_results(
    exam_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Make results visible to students. Triggers push + email notifications.
    Once published, students can see their marks and rankings.
    """
    await db.execute(
        update(Result)
        .where(Result.exam_id == exam_id)
        .values(is_published=True)
    )
    await db.commit()

    # Notify all affected students asynchronously
    notify_results_published.delay(exam_id)

    return {"message": f"Results published for exam {exam_id}"}


@router.get(
    "/my",
    summary="Student views own results (USER only)",
)
async def my_results(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_student),
):
    """
    Returns the student's published results with rank and class average.
    Groups results by exam for a clean display.
    """
    # Fetch published results for current user
    result = await db.execute(
        select(Result, Exam, Subject)
        .join(Exam, Exam.id == Result.exam_id)
        .join(Subject, Subject.id == Result.subject_id)
        .where(Result.student_id == str(current_user.id))
        .where(Result.is_published == True)
        .order_by(Exam.start_time.desc())
    )
    rows = result.all()

    output = []
    for result_obj, exam, subject in rows:
        # Compute rank: count students with higher marks in same exam/subject
        rank_result = await db.execute(
            select(func.count()).select_from(Result)
            .where(Result.exam_id == str(exam.id))
            .where(Result.subject_id == str(subject.id))
            .where(Result.marks_obtained > result_obj.marks_obtained)
        )
        rank = (rank_result.scalar() or 0) + 1  # 1-indexed rank

        # Compute class average
        avg_result = await db.execute(
            select(func.avg(Result.marks_obtained))
            .where(Result.exam_id == str(exam.id))
            .where(Result.subject_id == str(subject.id))
            .where(Result.is_published == True)
        )
        class_avg = round(float(avg_result.scalar() or 0), 2)

        output.append({
            "exam_title": exam.title,
            "subject_name": subject.name,
            "marks_obtained": float(result_obj.marks_obtained),
            "max_marks": float(result_obj.max_marks),
            "grade": result_obj.grade,
            "rank": rank,
            "class_average": class_avg,
        })

    return output


@router.get(
    "/class/{exam_id}",
    summary="Class analytics for an exam (ADMIN only)",
)
async def class_results(
    exam_id: str,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_admin),
):
    """Returns all results for a given exam with averages and grade distribution."""
    result = await db.execute(
        select(Result, User, Subject)
        .join(User, User.id == Result.student_id)
        .join(Subject, Subject.id == Result.subject_id)
        .where(Result.exam_id == exam_id)
        .order_by(Result.marks_obtained.desc())
    )
    rows = result.all()

    return [
        {
            "student_name": user.name,
            "student_email": user.email,
            "subject": subject.name,
            "marks_obtained": float(r.marks_obtained),
            "max_marks": float(r.max_marks),
            "grade": r.grade,
            "is_published": r.is_published,
        }
        for r, user, subject in rows
    ]
