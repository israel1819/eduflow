# =============================================================================
# app/models/announcement.py
# =============================================================================

import uuid
from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import String, DateTime, Text, ForeignKey, Enum, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


class TargetRole(str, PyEnum):
    ALL = "ALL"       # Broadcast to everyone
    ADMIN = "ADMIN"   # Faculty only
    USER = "USER"     # Students only


class Announcement(Base):
    __tablename__ = "announcements"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)

    created_by: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    # Targeting: who sees this announcement
    target_role: Mapped[TargetRole] = mapped_column(
        Enum(TargetRole, name="target_role_enum"),
        nullable=False,
        default=TargetRole.ALL,
    )
    # Optional: restrict to one department only
    target_department_id: Mapped[str | None] = mapped_column(
        String(36), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=True
    )

    # Optional: schedule for future delivery (handled by Celery beat)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    attachment_url: Mapped[str | None] = mapped_column(String(512), nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    creator: Mapped["User"] = relationship("User")
    reads: Mapped[list["AnnouncementRead"]] = relationship("AnnouncementRead", back_populates="announcement")

    __table_args__ = (
        Index("ix_announcements_target_role", "target_role"),
        Index("ix_announcements_created_at", "created_at"),
    )


class AnnouncementRead(Base):
    """
    Tracks which users have read which announcements.
    Inserted with read_at=None when broadcast; updated when user PATCH /read.
    """
    __tablename__ = "announcement_reads"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))

    announcement_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("announcements.id", ondelete="CASCADE"), nullable=False
    )
    user_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # ── Relationships ─────────────────────────────────────────────────────────
    announcement: Mapped["Announcement"] = relationship("Announcement", back_populates="reads")

    __table_args__ = (
        UniqueConstraint("announcement_id", "user_id", name="uq_announcement_read_user"),
        Index("ix_announcement_reads_user_id", "user_id"),
    )
