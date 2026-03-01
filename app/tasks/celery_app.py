# =============================================================================
# app/tasks/celery_app.py
# =============================================================================
# Celery application instance.
#
# WHY CELERY?
# Some operations are too slow for a synchronous HTTP response:
#   - Sending 500 emails after publishing results
#   - Generating and uploading a PDF receipt
#   - Sending bulk push notifications
# Celery offloads these to background workers, letting the HTTP request
# return immediately with a 200 OK while the work happens asynchronously.
#
# Architecture:
#   FastAPI API → dispatch task to Redis queue → Celery worker picks it up
#   → worker executes task → stores result in Redis backend
# =============================================================================

from celery import Celery
from app.core.config import settings

# ---------------------------------------------------------------------------
# Create the Celery app.
# broker = the message queue (we use Redis)
# backend = where task results are stored (also Redis)
# ---------------------------------------------------------------------------
celery_app = Celery(
    "eduflow",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL,
    include=[
        "app.tasks.notifications",  # Auto-discover task modules
        "app.tasks.pdf_tasks",
    ],
)

# ---------------------------------------------------------------------------
# Configuration
# ---------------------------------------------------------------------------
celery_app.conf.update(
    # Serialise tasks as JSON (human-readable, safer than pickle)
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",    # IST timezone for scheduled tasks
    enable_utc=True,

    # Task retry settings
    task_acks_late=True,        # Acknowledge only after task completes (safer)
    task_reject_on_worker_lost=True,  # Re-queue if worker crashes mid-task

    # Result TTL — keep task results for 1 hour
    result_expires=3600,

    # Celery Beat schedule (if using periodic tasks)
    beat_schedule={
        # Example: Mark overdue fees every day at midnight
        # "mark-overdue-fees": {
        #     "task": "app.tasks.notifications.mark_overdue_fees",
        #     "schedule": crontab(hour=0, minute=0),
        # },
    },
)
