# =============================================================================
# app/models/department.py
# =============================================================================
import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base


class Department(Base):
    __tablename__ = "departments"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    code: Mapped[str] = mapped_column(String(20), unique=True, nullable=False)  # e.g. "CS", "IT", "MECH"
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    users: Mapped[list["User"]] = relationship("User", back_populates="department")
    subjects: Mapped[list["Subject"]] = relationship("Subject", back_populates="department")

    __table_args__ = (Index("ix_departments_code", "code"),)

    def __repr__(self) -> str:
        return f"<Department {self.code}>"
