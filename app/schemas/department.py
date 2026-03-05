# app/schemas/department.py
from pydantic import BaseModel
from datetime import datetime

class DepartmentResponse(BaseModel):
    id: str
    name: str
    code: str
    created_at: datetime

    model_config = {"from_attributes": True}
