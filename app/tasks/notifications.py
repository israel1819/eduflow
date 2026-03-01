# =============================================================================
# app/tasks/notifications.py
# =============================================================================
# Celery tasks for sending notifications (email, SMS, push).
#
# IMPORTANT: Celery tasks are synchronous (they run in a worker process, not
# the async FastAPI event loop). To call async DB functions, we use
# asyncio.run() to bridge sync → async.
#
# DESIGN: All notification tasks follow a "fire and forget" pattern:
#   - The API dispatches them with .delay() or .apply_async()
#   - The HTTP response returns immediately
#   - The worker executes the task in the background
#   - Failures are logged and retried (max 3 times with exponential backoff)
# =============================================================================

import asyncio
import logging
from celery import shared_task

from app.tasks.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,          # 'self' = access to retry logic
    max_retries=3,
    default_retry_delay=60,  # 60 seconds before first retry
    name="app.tasks.notifications.send_absence_alerts",
)
def send_absence_alerts(self, absent_student_ids: list[str], date: str, subject_id: str):
    """
    Send push + SMS notifications to absent students.
    Dispatched by attendance upload endpoint.

    Args:
        absent_student_ids: List of student UUIDs marked absent.
        date: Date string (YYYY-MM-DD).
        subject_id: Subject UUID.
    """
    try:
        asyncio.run(_send_absence_alerts_async(absent_student_ids, date, subject_id))
    except Exception as exc:
        logger.error(f"send_absence_alerts failed: {exc}")
        # Exponential backoff: 60s, 120s, 240s
        raise self.retry(exc=exc, countdown=60 * (2 ** self.request.retries))


async def _send_absence_alerts_async(
    absent_student_ids: list[str],
    date: str,
    subject_id: str,
):
    """Async inner function — runs inside asyncio.run()."""
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.user import User
    from app.models.subject import Subject
    from app.utils.push_notifications import send_to_one
    from app.utils.mailer import send_email, absence_alert_html

    async with AsyncSessionLocal() as db:
        # Get subject name
        subj_result = await db.execute(select(Subject).where(Subject.id == subject_id))
        subject = subj_result.scalar_one_or_none()
        subject_name = subject.name if subject else "unknown subject"

        for student_id in absent_student_ids:
            result = await db.execute(select(User).where(User.id == student_id))
            student = result.scalar_one_or_none()
            if not student:
                continue

            # Push notification (non-blocking, failures are swallowed)
            if student.fcm_token:
                await send_to_one(
                    fcm_token=student.fcm_token,
                    title="Attendance Alert 🔔",
                    body=f"You were marked absent in {subject_name} on {date}.",
                )

            # Email notification
            html = absence_alert_html(
                student_name=student.name,
                date=date,
                subject=subject_name,
                pct=75.0,  # Could be computed here
            )
            await send_email(
                to=student.email,
                subject=f"Absence Alert: {subject_name} on {date}",
                html_content=html,
            )

        logger.info(f"Absence alerts sent to {len(absent_student_ids)} students")


@celery_app.task(
    bind=True,
    max_retries=3,
    default_retry_delay=30,
    name="app.tasks.notifications.notify_admin_new_leave",
)
def notify_admin_new_leave(self, leave_id: str):
    """
    Notify the student's admin when a new leave application is submitted.
    """
    try:
        asyncio.run(_notify_admin_new_leave_async(leave_id))
    except Exception as exc:
        raise self.retry(exc=exc)


async def _notify_admin_new_leave_async(leave_id: str):
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.leave import Leave
    from app.models.user import User
    from app.utils.mailer import send_email

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Leave).where(Leave.id == leave_id))
        leave = result.scalar_one_or_none()
        if not leave:
            return

        student_result = await db.execute(select(User).where(User.id == leave.student_id))
        student = student_result.scalar_one_or_none()

        # Find admin for this department
        admin_result = await db.execute(
            select(User)
            .where(User.department_id == student.department_id)
            .where(User.role == "ADMIN")
        )
        admins = admin_result.scalars().all()

        for admin in admins:
            await send_email(
                to=admin.email,
                subject=f"New Leave Application from {student.name}",
                html_content=f"""
                <p>Student <b>{student.name}</b> has submitted a leave application.</p>
                <p>Period: {leave.from_date} to {leave.to_date}</p>
                <p>Reason: {leave.reason}</p>
                <p><a href=\"http://localhost:3000/leave\">Review Application →</a></p>
                """,
            )


@celery_app.task(
    bind=True,
    max_retries=3,
    name="app.tasks.notifications.notify_student_leave_decision",
)
def notify_student_leave_decision(self, leave_id: str):
    """Notify student of admin's leave decision (APPROVED / DECLINED)."""
    try:
        asyncio.run(_notify_student_leave_decision_async(leave_id))
    except Exception as exc:
        raise self.retry(exc=exc)


async def _notify_student_leave_decision_async(leave_id: str):
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.leave import Leave
    from app.models.user import User
    from app.utils.push_notifications import send_to_one
    from app.utils.mailer import send_email, leave_decision_html

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Leave).where(Leave.id == leave_id))
        leave = result.scalar_one_or_none()
        if not leave:
            return

        student_result = await db.execute(select(User).where(User.id == leave.student_id))
        student = student_result.scalar_one_or_none()
        if not student:
            return

        status_icon = "✅" if leave.status.value == "APPROVED" else "❌"
        push_title = f"Leave {leave.status.value.title()} {status_icon}"
        push_body = f"Your leave from {leave.from_date} to {leave.to_date} was {leave.status.value.lower()}."

        if student.fcm_token:
            await send_to_one(student.fcm_token, push_title, push_body)

        html = leave_decision_html(
            student_name=student.name,
            status=leave.status.value,
            from_date=str(leave.from_date),
            to_date=str(leave.to_date),
            remark=leave.admin_remark,
        )
        await send_email(
            to=student.email,
            subject=f"Leave Application {leave.status.value}",
            html_content=html,
        )


@celery_app.task(
    bind=True,
    max_retries=3,
    name="app.tasks.notifications.broadcast_announcement",
)
def broadcast_announcement(self, announcement_id: str):
    """
    Send push + email to all targeted users for an announcement.
    Supports scheduling via apply_async(eta=scheduled_at).
    """
    try:
        asyncio.run(_broadcast_announcement_async(announcement_id))
    except Exception as exc:
        raise self.retry(exc=exc)


async def _broadcast_announcement_async(announcement_id: str):
    from sqlalchemy import select, insert
    from app.core.database import AsyncSessionLocal
    from app.models.announcement import Announcement, AnnouncementRead
    from app.models.user import User
    from app.utils.push_notifications import send_to_many
    from app.utils.mailer import send_email, announcement_html

    async with AsyncSessionLocal() as db:
        ann_result = await db.execute(
            select(Announcement).where(Announcement.id == announcement_id)
        )
        ann = ann_result.scalar_one_or_none()
        if not ann:
            return

        # Build target user query based on targeting settings
        query = select(User).where(User.is_active == True)
        if ann.target_role.value != "ALL":
            query = query.where(User.role == ann.target_role.value)
        if ann.target_department_id:
            query = query.where(User.department_id == ann.target_department_id)

        users_result = await db.execute(query)
        users = users_result.scalars().all()

        # Create read records (unread initially)
        read_records = [
            {"announcement_id": announcement_id, "user_id": u.id, "read_at": None}
            for u in users
        ]
        if read_records:
            await db.execute(
                insert(AnnouncementRead)
                .values(read_records)
                .prefix_with("OR IGNORE")  # Skip duplicates
            )
            await db.commit()

        # Send push notifications in batches of 500
        fcm_tokens = [u.fcm_token for u in users if u.fcm_token]
        if fcm_tokens:
            await send_to_many(fcm_tokens, title=ann.title, body=ann.body[:100])

        # Send emails
        for user in users:
            html = announcement_html(
                recipient_name=user.name,
                title=ann.title,
                body=ann.body,
                attachment_url=ann.attachment_url,
            )
            await send_email(to=user.email, subject=ann.title, html_content=html)


@celery_app.task(
    bind=True,
    max_retries=3,
    name="app.tasks.notifications.notify_results_published",
)
def notify_results_published(self, exam_id: str):
    """Notify all students their results are available after admin publishes."""
    try:
        asyncio.run(_notify_results_published_async(exam_id))
    except Exception as exc:
        raise self.retry(exc=exc)


async def _notify_results_published_async(exam_id: str):
    from sqlalchemy import select
    from app.core.database import AsyncSessionLocal
    from app.models.result import Result
    from app.models.exam import Exam
    from app.models.user import User
    from app.utils.push_notifications import send_to_one
    from app.utils.mailer import send_email, results_published_html

    async with AsyncSessionLocal() as db:
        exam_result = await db.execute(select(Exam).where(Exam.id == exam_id))
        exam = exam_result.scalar_one_or_none()
        if not exam:
            return

        results_result = await db.execute(
            select(Result).where(Result.exam_id == exam_id).where(Result.is_published == True)
        )
        results = results_result.scalars().all()

        notified_student_ids = set()
        for result in results:
            if result.student_id in notified_student_ids:
                continue
            notified_student_ids.add(result.student_id)

            student_result = await db.execute(select(User).where(User.id == result.student_id))
            student = student_result.scalar_one_or_none()
            if not student:
                continue

            if student.fcm_token:
                await send_to_one(
                    student.fcm_token,
                    title="Results Published 📊",
                    body=f"Your results for '{exam.title}' are now available.",
                )

            html = results_published_html(student.name, exam.title)
            await send_email(
                to=student.email,
                subject=f"Results Published: {exam.title}",
                html_content=html,
            )
