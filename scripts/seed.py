# =============================================================================
# scripts/seed.py
# =============================================================================
# Database seed script — creates test data for development.
#
# Run with:  python scripts/seed.py
#
# Creates:
#   ✅ 1 Department (Computer Science)
#   ✅ 1 Super Admin
#   ✅ 2 Admin users (faculty)
#   ✅ 5 Student users
#   ✅ 2 Subjects
#   ✅ 1 Exam with 5 MCQ questions + 4 options each
#   ✅ 2 Pending fee records per student
# =============================================================================

import asyncio
import sys
import os

# Add project root to Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import AsyncSessionLocal, engine, Base
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.department import Department
from app.models.subject import Subject
from app.models.exam import Exam, Question, QuestionType, Option, ExamStatus
from app.models.fee import FeeRecord, FeeStatus

from datetime import datetime, timezone, timedelta, date
import uuid


async def seed():
    """Main seed function. Wrapped in try/except for safe rollback."""
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        
    async with AsyncSessionLocal() as db:
        try:
            print("\nStarting EduFlow database seed...\n")

            # ── 1. Department ─────────────────────────────────────────────────
            dept = Department(
                id=str(uuid.uuid4()),
                name="Computer Science",
                code="CS",
            )
            db.add(dept)
            await db.flush()
            print(f"Department created: {dept.name} ({dept.code})")

            # ── 2. Super Admin ────────────────────────────────────────────────
            super_admin = User(
                id=str(uuid.uuid4()),
                name="Dr. Super Admin",
                email="superadmin@eduflow.com",
                password_hash=hash_password("SuperAdmin@123"),
                role=UserRole.SUPER_ADMIN,
                department_id=dept.id,
                phone="+919000000000",
            )
            db.add(super_admin)
            await db.flush()
            print(f"Super Admin: {super_admin.email} / SuperAdmin@123")

            # ── 3. Admin users (Faculty) ──────────────────────────────────────
            admin1 = User(
                id=str(uuid.uuid4()),
                name="Prof. Alice Johnson",
                email="professor1@eduflow.com",
                password_hash=hash_password("Professor@123"),
                role=UserRole.ADMIN,
                department_id=dept.id,
                phone="+919111111111",
            )
            admin2 = User(
                id=str(uuid.uuid4()),
                name="Prof. Bob Smith",
                email="professor2@eduflow.com",
                password_hash=hash_password("Professor@123"),
                role=UserRole.ADMIN,
                department_id=dept.id,
                phone="+919222222222",
            )
            db.add_all([admin1, admin2])
            await db.flush()
            print(f"Admin 1: {admin1.email} / Professor@123")
            print(f"Admin 2: {admin2.email} / Professor@123")

            # ── 4. Students ───────────────────────────────────────────────────
            students = []
            for i in range(1, 6):
                student = User(
                    id=str(uuid.uuid4()),
                    name=f"Student {i}",
                    email=f"student{i}@eduflow.com",
                    password_hash=hash_password("Student@123"),
                    role=UserRole.USER,
                    department_id=dept.id,
                    phone=f"+9190000{i:05d}",
                    leave_balance=20,
                )
                students.append(student)
            db.add_all(students)
            await db.flush()
            print(f"5 students created: student1@eduflow.com ... student5@eduflow.com / Student@123")

            # ── 5. Subjects ───────────────────────────────────────────────────
            subject1 = Subject(
                id=str(uuid.uuid4()),
                name="Data Structures & Algorithms",
                code="CS201",
                department_id=dept.id,
                admin_id=admin1.id,
            )
            subject2 = Subject(
                id=str(uuid.uuid4()),
                name="Database Management Systems",
                code="CS301",
                department_id=dept.id,
                admin_id=admin2.id,
            )
            db.add_all([subject1, subject2])
            await db.flush()
            print(f"Subjects: {subject1.code}, {subject2.code}")

            # ── 6. Exam with 5 MCQ questions ──────────────────────────────────
            exam_start = datetime.now(timezone.utc) + timedelta(hours=1)
            exam = Exam(
                id=str(uuid.uuid4()),
                title="Mid-Semester Exam 2024",
                description="Covers arrays, linked lists, and basic SQL",
                created_by=admin1.id,
                department_id=dept.id,
                start_time=exam_start,
                duration_minutes=60,
                total_marks=50,
                status=ExamStatus.PUBLISHED,
            )
            db.add(exam)
            await db.flush()
            print(f"Exam created: '{exam.title}' (starts in 1 hour)")

            # 5 MCQ questions with 4 options each
            mcq_data = [
                {
                    "text": "What is the time complexity of binary search?",
                    "options": ["O(n)", "O(log n)", "O(n²)", "O(1)"],
                    "correct": 1,  # index of correct option
                },
                {
                    "text": "Which data structure uses LIFO order?",
                    "options": ["Queue", "Stack", "LinkedList", "Tree"],
                    "correct": 1,
                },
                {
                    "text": "What SQL keyword removes duplicate rows from a result set?",
                    "options": ["UNIQUE", "DISTINCT", "FILTER", "DEDUPE"],
                    "correct": 1,
                },
                {
                    "text": "In a singly linked list, each node contains:",
                    "options": [
                        "Only data",
                        "Data and one pointer",
                        "Data and two pointers",
                        "Only a pointer",
                    ],
                    "correct": 1,
                },
                {
                    "text": "Which normal form removes transitive dependencies?",
                    "options": ["1NF", "2NF", "3NF", "BCNF"],
                    "correct": 2,
                },
            ]

            for order, q_data in enumerate(mcq_data):
                question = Question(
                    id=str(uuid.uuid4()),
                    exam_id=exam.id,
                    text=q_data["text"],
                    type=QuestionType.MCQ,
                    marks=10,
                    order=order,
                )
                db.add(question)
                await db.flush()

                for opt_idx, opt_text in enumerate(q_data["options"]):
                    option = Option(
                        id=str(uuid.uuid4()),
                        question_id=question.id,
                        text=opt_text,
                        is_correct=(opt_idx == q_data["correct"]),
                    )
                    db.add(option)

            await db.flush()
            print(f"5 MCQ questions with 4 options each added to exam")

            # ── 7. Fee records for each student ───────────────────────────────
            fee_types = [
                ("Tuition Fee", 50000.00, date.today() + timedelta(days=30)),
                ("Hostel Fee", 25000.00, date.today() + timedelta(days=15)),
            ]
            for student in students:
                for fee_type, amount, due_date in fee_types:
                    fee = FeeRecord(
                        id=str(uuid.uuid4()),
                        student_id=student.id,
                        fee_type=fee_type,
                        amount=amount,
                        due_date=due_date,
                        status=FeeStatus.PENDING,
                        semester="2024-SEM2",
                    )
                    db.add(fee)

            await db.commit()
            print(f"2 pending fee records created for each of 5 students")

            print("\n" + "=" * 60)
            print("Seed completed successfully!")
            print("=" * 60)
            print("\n📋 Test Credentials:")
            print("  Super Admin : superadmin@eduflow.com / SuperAdmin@123")
            print("  Admin 1     : professor1@eduflow.com / Professor@123")
            print("  Admin 2     : professor2@eduflow.com / Professor@123")
            print("  Students    : student1@eduflow.com ... student5@eduflow.com / Student@123")
            print("\n🔗 API Docs   : http://localhost:8000/docs")
            print("🔗 ReDoc      : http://localhost:8000/redoc")
            print("🔗 Health     : http://localhost:8000/health")
            print()

        except Exception as e:
            await db.rollback()
            print(f"\nSeed failed: {e}")
            raise


if __name__ == "__main__":
    asyncio.run(seed())
