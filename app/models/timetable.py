import uuid
from datetime import datetime
from enum import Enum as PyEnum

from sqlalchemy import String, DateTime, Enum, Index
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql import func

from app.core.database import Base

class TimetableType(str, PyEnum):
    CLASS = "CLASS"
    EXAM = "EXAM"

class Timetable(Base):
    __tablename__ = "timetables"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    type: Mapped[TimetableType] = mapped_column(Enum(TimetableType, name="timetable_type_enum"), nullable=False)
    
    # Metadata for filtering
    department_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    semester: Mapped[str | None] = mapped_column(String(50), nullable=True)
    
    # Simple scaffold: we just store a link to the PDF or image file
    file_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    __table_args__ = (
        Index("ix_timetables_type", "type"),
        Index("ix_timetables_department_id", "department_id"),
    )
