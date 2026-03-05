# =============================================================================
# app/services/leave_service.py
# =============================================================================

from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update

from app.models.leave import Leave, LeaveStatus
from app.models.user import User
from app.schemas.leave import LeaveApplyRequest, LeaveReviewRequest


async def apply_for_leave(
    data: LeaveApplyRequest,
    student_id: str,
    db: AsyncSession,
) -> Leave:
    """Create a new leave application with PENDING status."""
    leave = Leave(
        student_id=student_id,
        from_date=data.from_date,
        to_date=data.to_date,
        reason=data.reason,
        attachment_url=data.attachment_url,
        status=LeaveStatus.PENDING,
    )
    db.add(leave)
    await db.commit()
    await db.refresh(leave)
    return leave


async def review_leave(
    leave_id: str,
    data: LeaveReviewRequest,
    reviewer: User,
    db: AsyncSession,
) -> Leave:
    """
    Admin approves or declines a leave application.

    RULES:
    1. Admin can only review leaves from students in their own department.
    2. If APPROVED, deduct from student.leave_balance atomically.
    3. If balance would go negative, raise 400.

    Uses a single transaction to ensure atomicity — if any step fails,
    the whole update is rolled back.
    """
    # Fetch leave with student data
    result = await db.execute(
        select(Leave).where(Leave.id == leave_id).where(Leave.status == LeaveStatus.PENDING)
    )
    leave = result.scalar_one_or_none()

    if not leave:
        raise HTTPException(status_code=404, detail="Leave application not found or already reviewed")

    # Fetch student
    student_result = await db.execute(select(User).where(User.id == leave.student_id))
    student = student_result.scalar_one_or_none()

    from app.models.user import UserRole

    # Role specific logic
    if reviewer.role == UserRole.ADMIN:
        if student.role != UserRole.USER:
            raise HTTPException(status_code=403, detail="Admins can only review Student leaves")
        if reviewer.department_id != student.department_id:
            raise HTTPException(status_code=403, detail="Cannot review leave for students outside your department")
            
    if reviewer.role == UserRole.SUPER_ADMIN:
        if student.role != UserRole.ADMIN:
            raise HTTPException(status_code=403, detail="Super Admins can only review Faculty leaves")

    new_status = LeaveStatus(data.status)
    duration_days = (leave.to_date - leave.from_date).days + 1

    if new_status == LeaveStatus.APPROVED:
        # Check leave balance
        if student.leave_balance < duration_days:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Student only has {student.leave_balance} leave days remaining",
            )
        # Deduct balance atomically
        await db.execute(
            update(User)
            .where(User.id == student.id)
            .values(leave_balance=User.leave_balance - duration_days)
        )

    # Update leave record
    leave.status = new_status
    leave.reviewed_by = reviewer.id
    leave.admin_remark = data.admin_remark
    leave.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(leave)
    return leave
