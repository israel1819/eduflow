# =============================================================================
# app/routers/leave.py
# =============================================================================

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin, require_student, require_super_admin
from app.models.leave import Leave, LeaveStatus
from app.models.user import User
from app.schemas.leave import LeaveApplyRequest, LeaveReviewRequest, LeaveResponse
from app.services.leave_service import apply_for_leave, review_leave
from app.tasks.notifications import notify_admin_new_leave, notify_student_leave_decision

router = APIRouter(prefix="/leave", tags=["Leave Management"])


@router.post(
    "/apply",
    response_model=LeaveResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit a leave application (USER only)",
)
async def apply_leave(
    data: LeaveApplyRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Student submits a leave application.
    Triggers an email notification to the department admin via Celery.
    """
    leave = await apply_for_leave(data, str(current_user.id), db)

    # Notify admin asynchronously (fire-and-forget)
    notify_admin_new_leave.delay(str(leave.id))

    return LeaveResponse(
        id=str(leave.id),
        from_date=leave.from_date,
        to_date=leave.to_date,
        reason=leave.reason,
        status=leave.status,
        admin_remark=leave.admin_remark,
        attachment_url=leave.attachment_url,
        created_at=str(leave.created_at),
    )


@router.get(
    "/my",
    response_model=list[LeaveResponse],
    summary="Get my leave history (USER only)",
)
async def my_leaves(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Returns all leave applications submitted by the current student."""
    result = await db.execute(
        select(Leave)
        .where(Leave.student_id == str(current_user.id))
        .order_by(Leave.created_at.desc())
    )
    leaves = result.scalars().all()
    return [
        LeaveResponse(
            id=str(l.id),
            from_date=l.from_date,
            to_date=l.to_date,
            reason=l.reason,
            status=l.status,
            admin_remark=l.admin_remark,
            attachment_url=l.attachment_url,
            created_at=str(l.created_at),
        )
        for l in leaves
    ]


@router.get(
    "/pending",
    summary="List all pending leave applications (ADMIN only)",
)
async def get_pending_leaves(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Returns all PENDING leave applications from students in the admin's department.
    ADMIN can only see their own department's students.
    """
    query = select(Leave, User).join(User, User.id == Leave.student_id).where(Leave.status == LeaveStatus.PENDING)
    
    from app.models.user import UserRole
    if current_user.role == UserRole.ADMIN:
        query = query.where(User.department_id == current_user.department_id).where(User.role == UserRole.USER)
    elif current_user.role == UserRole.SUPER_ADMIN:
        query = query.where(User.role == UserRole.ADMIN)
        
    query = query.order_by(Leave.created_at.asc())
    result = await db.execute(query)
    rows = result.all()
    return [
        {
            "id": str(leave.id),
            "student_name": user.name,
            "student_email": user.email,
            "from_date": str(leave.from_date),
            "to_date": str(leave.to_date),
            "reason": leave.reason,
            "attachment_url": leave.attachment_url,
            "applied_at": str(leave.created_at),
        }
        for leave, user in rows
    ]


@router.patch(
    "/{leave_id}/review",
    response_model=LeaveResponse,
    summary="Approve or decline a leave application (ADMIN only)",
)
async def review_leave_application(
    leave_id: str,
    data: LeaveReviewRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """
    Admin reviews a pending leave application.
    - Validates department membership.
    - If APPROVED: deducts from student.leave_balance atomically.
    - Notifies student via push + email.
    """
    leave = await review_leave(leave_id, data, current_user, db)

    # Notify student of the decision asynchronously
    notify_student_leave_decision.delay(str(leave.id))

    return LeaveResponse(
        id=str(leave.id),
        from_date=leave.from_date,
        to_date=leave.to_date,
        reason=leave.reason,
        status=leave.status,
        admin_remark=leave.admin_remark,
        attachment_url=leave.attachment_url,
        created_at=str(leave.created_at),
    )


@router.get(
    "/all",
    summary="All leave applications across department (SUPER_ADMIN only)",
)
async def all_leaves(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    """Full leave history for all departments — HOD view."""
    from app.models.user import UserRole
    result = await db.execute(
        select(Leave, User)
        .join(User, User.id == Leave.student_id)
        .where(User.role == UserRole.ADMIN)
        .order_by(Leave.created_at.desc())
        .limit(500)  # Paginate in production
    )
    rows = result.all()
    return [
        {
            "id": str(leave.id),
            "student_name": user.name,
            "student_email": user.email,
            "reason": leave.reason,
            "attachment_url": leave.attachment_url,
            "status": leave.status.value,
            "from_date": str(leave.from_date),
            "to_date": str(leave.to_date),
            "applied_at": str(leave.created_at),
        }
        for leave, user in rows
    ]
