import asyncio
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import update
from app.core.database import AsyncSessionLocal
from app.models.exam import Exam
from datetime import datetime, timezone, timedelta

async def update_exam():
    async with AsyncSessionLocal() as db:
        new_start = datetime.now(timezone.utc) - timedelta(minutes=10)
        await db.execute(update(Exam).values(start_time=new_start, duration_minutes=120))
        await db.commit()
        print("Exam start time updated successfully!")

if __name__ == "__main__":
    asyncio.run(update_exam())
