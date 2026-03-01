# =============================================================================
# app/models/subject.py
# =============================================================================
import uuid
from datetime import datetime
from sqlalchemy import String, DateTime, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func
from app.core.database import Base


class Subject(Base):
    __tablename__ = "subjects"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    code: Mapped[str] = mapped_column(String(20), nullable=False)  # e.g. "CS101"

    # Which department owns this subject
    department_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False
    )
    # The admin (faculty) responsible for this subject
    admin_id: Mapped[str] = mapped_column(
        String(36), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # ── Relationships ─────────────────────────────────────────────────────────
    department: Mapped["Department"] = relationship("Department", back_populates="subjects")
    admin: Mapped["User"] = relationship("User", foreign_keys=[admin_id])

    __table_args__ = (
        Index("ix_subjects_department_id", "department_id"),
        Index("ix_subjects_admin_id", "admin_id"),
    )

    def __repr__(self) -> str:
        return f"<Subject {self.code}>"
