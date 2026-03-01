# =============================================================================
# app/services/attendance_service.py
# =============================================================================
# Business logic for attendance tracking.
# =============================================================================

import csv
import io
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.dialects.postgresql import insert as pg_insert

from app.models.attendance import Attendance, AttendanceStatus
from app.models.user import User
from app.models.subject import Subject
from app.schemas.attendance import AttendanceRowSchema, SubjectAttendanceSummary


def compute_grade_from_percentage(pct: float) -> str:
    """Grade helper used across services."""
    if pct >= 90: return "A+"
    if pct >= 80: return "A"
    if pct >= 70: return "B"
    if pct >= 60: return "C"
    if pct >= 50: return "D"
    return "F"


async def process_csv_upload(
    csv_content: bytes,
    uploader_id: str,
    db: AsyncSession,
) -> dict:
    """
    Parse and bulk-upsert attendance records from a CSV file.

    Expected CSV columns: student_email, date, status, subject_id

    Returns a dict: {saved: int, absent_student_ids: list[str], errors: list[str]}

    DESIGN NOTE: Uses PostgreSQL's INSERT ... ON CONFLICT DO UPDATE (upsert)
    so re-uploading the same CSV is idempotent — same record just updates.
    """
    text = csv_content.decode("utf-8-sig")  # Handle BOM character from Excel exports
    reader = csv.DictReader(io.StringIO(text))

    rows_to_insert = []
    absent_student_ids = []
    errors = []

    for i, row in enumerate(reader, start=2):  # Row 2 = first data row (1=header)
        try:
            # Validate row using Pydantic schema
            parsed = AttendanceRowSchema(**{
                "student_email": row.get("student_email", "").strip(),
                "date": row.get("date", "").strip(),
                "status": row.get("status", "").strip().upper(),
                "subject_id": row.get("subject_id", "").strip(),
            })
        except Exception as e:
            errors.append(f"Row {i}: {str(e)}")
            continue  # Skip invalid rows but process the rest

        # Look up student by email
        result = await db.execute(select(User).where(User.email == parsed.student_email))
        student = result.scalar_one_or_none()

        if not student:
            errors.append(f"Row {i}: Student '{parsed.student_email}' not found")
            continue

        rows_to_insert.append({
            "student_id": student.id,
            "subject_id": parsed.subject_id,
            "date": parsed.date,
            "status": parsed.status,
            "uploaded_by": uploader_id,
        })

        if parsed.status == AttendanceStatus.ABSENT:
            absent_student_ids.append(student.id)

    # Bulk upsert — one DB round trip for all rows
    if rows_to_insert:
        stmt = pg_insert(Attendance).values(rows_to_insert)
        # On conflict (same student/subject/date), update the status
        stmt = stmt.on_conflict_do_update(
            constraint="uq_attendance_student_subject_date",
            set_={"status": stmt.excluded.status, "uploaded_by": stmt.excluded.uploaded_by},
        )
        await db.execute(stmt)
        await db.commit()

    return {
        "saved": len(rows_to_insert),
        "absent_student_ids": absent_student_ids,
        "errors": errors,
    }


async def get_student_attendance_summary(
    student_id: str,
    db: AsyncSession,
) -> list[SubjectAttendanceSummary]:
    """
    Compute per-subject attendance breakdown for a student.
    Aggregates PRESENT / ABSENT / LEAVE counts and calculates percentage.
    """
    # GROUP BY subject, count each status
    result = await db.execute(
        select(
            Attendance.subject_id,
            Subject.name.label("subject_name"),
            func.count().filter(Attendance.status == AttendanceStatus.PRESENT).label("present"),
            func.count().filter(Attendance.status == AttendanceStatus.ABSENT).label("absent"),
            func.count().filter(Attendance.status == AttendanceStatus.LEAVE).label("leave"),
            func.count().label("total"),
        )
        .join(Subject, Subject.id == Attendance.subject_id)
        .where(Attendance.student_id == student_id)
        .group_by(Attendance.subject_id, Subject.name)
    )
    rows = result.all()

    summaries = []
    for row in rows:
        pct = (row.present / row.total * 100) if row.total > 0 else 0.0
        summaries.append(SubjectAttendanceSummary(
            subject_id=row.subject_id,
            subject_name=row.subject_name,
            present=row.present,
            absent=row.absent,
            leave=row.leave,
            total=row.total,
            percentage=round(pct, 2),
        ))

    return summaries
