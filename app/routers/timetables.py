from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List
from pydantic import BaseModel

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_roles
from app.models.timetable import Timetable, TimetableType
from app.models.user import User

router = APIRouter(
    prefix="/timetables",
    tags=["Timetables"],
)

class TimetableCreate(BaseModel):
    title: str
    type: TimetableType
    department_id: str | None = None
    semester: str | None = None
    file_url: str | None = None

class TimetableResponse(TimetableCreate):
    id: str
    created_at: str

    class Config:
        from_attributes = True

@router.post("/", response_model=TimetableResponse, status_code=status.HTTP_201_CREATED)
async def create_timetable(
    data: TimetableCreate,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles(["SUPER_ADMIN"])),
):
    """
    Super Admin creates a new Class or Exam Timetable.
    """
    new_timetable = Timetable(
        title=data.title,
        type=data.type,
        department_id=data.department_id,
        semester=data.semester,
        file_url=data.file_url,
    )
    db.add(new_timetable)
    await db.commit()
    await db.refresh(new_timetable)
    
    # Format for response
    result = TimetableResponse.model_validate(new_timetable)
    result.created_at = new_timetable.created_at.isoformat()
    return result

@router.get("/", response_model=List[TimetableResponse])
async def list_timetables(
    type: TimetableType = None,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """
    List all timetables, optionally filtered by type. All authenticated users can view.
    """
    query = select(Timetable).order_by(Timetable.created_at.desc())
    if type:
        query = query.where(Timetable.type == type)
        
    result = await db.execute(query)
    timetables = result.scalars().all()
    
    response_list = []
    for t in timetables:
        resp = TimetableResponse.model_validate(t)
        resp.created_at = t.created_at.isoformat()
        response_list.append(resp)
        
    return response_list

@router.delete("/{timetable_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_timetable(
    timetable_id: str,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_roles(["SUPER_ADMIN"])),
):
    """
    Super Admin deletes a timetable.
    """
    result = await db.execute(select(Timetable).where(Timetable.id == timetable_id))
    timetable = result.scalar_one_or_none()
    
    if not timetable:
        raise HTTPException(status_code=404, detail="Timetable not found")
        
    await db.delete(timetable)
    await db.commit()
    return None
