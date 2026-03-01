# =============================================================================
# app/routers/attendance.py
# =============================================================================

from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, require_super_admin
from app.models.user import User, UserRole
from app.schemas.attendance import (
    AttendanceUploadResponse, ManualAttendanceRequest, SubjectAttendanceSummary
)
from app.services.attendance_service import process_csv_upload, get_student_attendance_summary
from app.tasks.notifications import send_absence_alerts

router = APIRouter(prefix="/attendance", tags=["Attendance"])

MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB


@router.post(
    "/upload",
    response_model=AttendanceUploadResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload attendance CSV (ADMIN only)",
)
async def upload_attendance(
    file: UploadFile = File(..., description="CSV file: student_email,date,status,subject_id"),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Parse and bulk-upsert attendance records from a CSV file.
    Automatically dispatches absence notifications via Celery.

    CSV format (header required):
    ```
    student_email,date,status,subject_id
    student1@edu.com,2024-03-01,ABSENT,<uuid>
    ```
    """
    # Validate file type
    if not file.filename.endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only CSV files are accepted")

    # Read and size-check the file
    content = await file.read()
    if len(content) > MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="File too large. Maximum size is 5 MB")

    result = await process_csv_upload(
        csv_content=content,
        uploader_id=str(current_user.id),
        db=db,
    )

    # Dispatch Celery background task for absence notifications
    # (non-blocking — HTTP response returns immediately)
    if result["absent_student_ids"]:
        # We need the date from the first row in the CSV as representative date
        # For simplicity, we pass it as a string; the task will handle per-student
        from datetime import date
        send_absence_alerts.delay(
            result["absent_student_ids"],
            str(date.today()),
            "unknown",  # subject_id would need to be parsed from CSV
        )

    return AttendanceUploadResponse(
        saved=result["saved"],
        absent_notified=len(result["absent_student_ids"]),
        errors=result["errors"],
    )


@router.post(
    "/manual",
    status_code=status.HTTP_201_CREATED,
    summary="Mark individual attendance record (ADMIN only)",
)
async def mark_manual_attendance(
    data: ManualAttendanceRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Mark or update a single student's attendance for a specific date and subject."""
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    from app.models.attendance import Attendance

    stmt = pg_insert(Attendance).values(
        student_id=data.student_id,
        subject_id=data.subject_id,
        date=data.date,
        status=data.status,
        uploaded_by=str(current_user.id),
    )
    stmt = stmt.on_conflict_do_update(
        constraint="uq_attendance_student_subject_date",
        set_={"status": stmt.excluded.status, "uploaded_by": stmt.excluded.uploaded_by},
    )
    await db.execute(stmt)
    await db.commit()
    return {"message": "Attendance recorded"}


@router.get(
    "/student/{student_id}",
    response_model=list[SubjectAttendanceSummary],
    summary="Get attendance summary for a student",
)
async def get_student_attendance(
    student_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns per-subject attendance breakdown.

    RBAC:
    - USER (student): can only access their own student_id.
    - ADMIN / SUPER_ADMIN: can access any student_id.
    """
    # Students can only see their own data
    if current_user.role == UserRole.USER and str(current_user.id) != student_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Students can only view their own attendance",
        )

    return await get_student_attendance_summary(student_id, db)


@router.get(
    "/report",
    summary="Department-wide attendance report (SUPER_ADMIN only)",
)
async def department_attendance_report(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    """Returns attendance statistics aggregated across the whole department."""
    from sqlalchemy import select, func
    from app.models.attendance import Attendance, AttendanceStatus
    from app.models.user import User as UserModel

    result = await db.execute(
        select(
            UserModel.name,
            UserModel.email,
            func.count().filter(Attendance.status == AttendanceStatus.PRESENT).label("present"),
            func.count().label("total"),
        )
        .join(Attendance, Attendance.student_id == UserModel.id)
        .group_by(UserModel.id, UserModel.name, UserModel.email)
        .order_by(func.count().filter(Attendance.status == AttendanceStatus.PRESENT).desc())
    )
    rows = result.all()
    return [
        {
            "student_name": row.name,
            "email": row.email,
            "present": row.present,
            "total": row.total,
            "percentage": round(row.present / row.total * 100, 2) if row.total else 0,
        }
        for row in rows
    ]
