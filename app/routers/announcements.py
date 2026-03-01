# =============================================================================
# app/routers/announcements.py
# =============================================================================

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, insert

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_super_admin
from app.models.announcement import Announcement, AnnouncementRead, TargetRole
from app.models.user import User
from app.schemas.announcement import AnnouncementCreateRequest, AnnouncementResponse
from app.tasks.notifications import broadcast_announcement

router = APIRouter(prefix="/announcements", tags=["Announcements"])


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    summary="Create and broadcast an announcement (SUPER_ADMIN only)",
)
async def create_announcement(
    data: AnnouncementCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_super_admin),
):
    """
    Create an announcement and broadcast to targeted users.

    - If `scheduled_at` is in the future, Celery will delay delivery using ETA.
    - Otherwise, broadcast fires immediately.

    Celery handles: bulk push notifications (batches of 500) + individual emails.
    """
    ann = Announcement(
        title=data.title,
        body=data.body,
        created_by=str(current_user.id),
        target_role=data.target_role,
        target_department_id=data.target_department_id,
        scheduled_at=data.scheduled_at,
        attachment_url=data.attachment_url,
    )
    db.add(ann)
    await db.commit()
    await db.refresh(ann)

    now = datetime.now(timezone.utc)
    if data.scheduled_at and data.scheduled_at > now:
        # Schedule for future delivery using Celery ETA
        broadcast_announcement.apply_async(
            args=[str(ann.id)],
            eta=data.scheduled_at,
        )
    else:
        # Send immediately
        broadcast_announcement.delay(str(ann.id))

    return {
        "id": str(ann.id),
        "message": "Announcement created",
        "scheduled_at": str(data.scheduled_at) if data.scheduled_at else "immediate",
    }


@router.get(
    "",
    response_model=list[AnnouncementResponse],
    summary="List announcements relevant to current user",
)
async def list_announcements(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns announcements targeted to the current user's role.
    Includes `is_read` field based on whether the user has read each announcement.

    Ordering: newest first. Limit: 50.
    """
    # Query announcements for this user's role (ALL or matching role)
    result = await db.execute(
        select(Announcement, AnnouncementRead.read_at)
        .outerjoin(
            AnnouncementRead,
            (AnnouncementRead.announcement_id == Announcement.id) &
            (AnnouncementRead.user_id == str(current_user.id)),
        )
        .where(
            (Announcement.target_role == TargetRole.ALL) |
            (Announcement.target_role == current_user.role.value)
        )
        .order_by(Announcement.created_at.desc())
        .limit(50)
    )
    rows = result.all()

    return [
        AnnouncementResponse(
            id=str(ann.id),
            title=ann.title,
            body=ann.body,
            target_role=ann.target_role,
            attachment_url=ann.attachment_url,
            created_at=ann.created_at,
            is_read=read_at is not None,
        )
        for ann, read_at in rows
    ]


@router.patch(
    "/{announcement_id}/read",
    status_code=status.HTTP_200_OK,
    summary="Mark an announcement as read",
)
async def mark_as_read(
    announcement_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Called when the user views / opens an announcement.
    Uses upsert to be idempotent — calling twice is safe.
    """
    from sqlalchemy.dialects.postgresql import insert as pg_insert
    now = datetime.now(timezone.utc)

    stmt = pg_insert(AnnouncementRead).values(
        announcement_id=announcement_id,
        user_id=str(current_user.id),
        read_at=now,
    )
    stmt = stmt.on_conflict_do_update(
        constraint="uq_announcement_read_user",
        set_={"read_at": now},
    )
    await db.execute(stmt)
    await db.commit()

    return {"message": "Marked as read"}
