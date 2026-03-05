import asyncio
import sys
import os
import uuid

# Add project root to Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.database import AsyncSessionLocal, engine
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.department import Department

async def seed_missing():
    async with AsyncSessionLocal() as db:
        try:
            # 1. Look for existing department or create one
            result = await db.execute(select(Department).limit(1))
            dept = result.scalar_one_or_none()
            
            if not dept:
                dept = Department(
                    id=str(uuid.uuid4()),
                    name="Computer Science",
                    code="CS",
                )
                db.add(dept)
                await db.flush()
                print(f"Department created: {dept.name} ({dept.code})")
            
            # Check if admin1 exists to avoid UniqueViolation
            res = await db.execute(select(User).where(User.email == "professor1@eduflow.com"))
            if not res.scalar_one_or_none():
                admin1 = User(
                    id=str(uuid.uuid4()),
                    name="Prof. Alice Johnson",
                    email="professor1@eduflow.com",
                    password_hash=hash_password("Professor@123"),
                    role=UserRole.ADMIN,
                    department_id=dept.id,
                    phone="+919111111111",
                )
                db.add(admin1)
                print("Seeded professor1@eduflow.com")

            res = await db.execute(select(User).where(User.email == "professor2@eduflow.com"))
            if not res.scalar_one_or_none():
                admin2 = User(
                    id=str(uuid.uuid4()),
                    name="Prof. Bob Smith",
                    email="professor2@eduflow.com",
                    password_hash=hash_password("Professor@123"),
                    role=UserRole.ADMIN,
                    department_id=dept.id,
                    phone="+919222222222",
                )
                db.add(admin2)
                print("Seeded professor2@eduflow.com")
            
            await db.commit()
            print("Successfully checked and seeded missing professors")
        except Exception as e:
            await db.rollback()
            print(f"Error seeding missing users: {e}")

if __name__ == "__main__":
    asyncio.run(seed_missing())
