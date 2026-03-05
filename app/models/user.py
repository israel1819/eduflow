# =============================================================================
# app/models/user.py
# =============================================================================
# User ORM model — the central entity of the system.
#
# DESIGN DECISIONS:
#   - UUID primary keys: harder to enumerate than sequential integers.
#   - Soft deletes via is_active: never hard-delete user records (audit trail).
#   - Role enum stored as a string column (not integer) for readability in DB.
#   - fcm_token: Firebase Cloud Messaging token for push notifications.
# =============================================================================

import uuid
from enum import Enum as PyEnum
from datetime import datetime

from sqlalchemy import String, Boolean, DateTime, Enum, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


class UserRole(str, PyEnum):
    """
    Three-tier role hierarchy:
      SUPER_ADMIN → HOD / Institution head (full access)
      ADMIN       → Faculty / Teacher (department-level access)
      USER        → Student (read-own access)
    """
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    FINANCE = "FINANCE"
    USER = "USER"


class User(Base):
    __tablename__ = "users"

    # ── Primary key ───────────────────────────────────────────────────────────
    id: Mapped[str] = mapped_column(
        String(36),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),  # Generate UUID on Python side
    )

    # ── Core identity fields ──────────────────────────────────────────────────
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    # ── Role & department ─────────────────────────────────────────────────────
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role_enum"),
        nullable=False,
        default=UserRole.USER,
    )
    department_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("departments.id", ondelete="RESTRICT"),
        nullable=True,
    )

    # ── Push notification token ───────────────────────────────────────────────
    fcm_token: Mapped[str | None] = mapped_column(String(512), nullable=True)

    # ── Phone number (E.164 format for Twilio SMS) ──────────────────────────
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)

    # ── Leave balance (students start with 20 leaves per year) ───────────────
    leave_balance: Mapped[int] = mapped_column(default=20)

    # ── Soft delete & status ─────────────────────────────────────────────────
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    # ── Audit timestamps ──────────────────────────────────────────────────────
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),       # Auto-updated on every row modification
    )

    # ── Relationships ─────────────────────────────────────────────────────────
    # back_populates creates the two-way link between User and Department
    department: Mapped["Department"] = relationship("Department", back_populates="users")

    # ── Indexes for fast lookups ──────────────────────────────────────────────
    __table_args__ = (
        Index("ix_users_email", "email"),
        Index("ix_users_department_id", "department_id"),
        Index("ix_users_role", "role"),
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email} role={self.role}>"
