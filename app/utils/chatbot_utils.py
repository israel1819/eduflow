# =============================================================================
# app/utils/chatbot_utils.py
# =============================================================================
# AI Chatbot utilities: context building, history management, OpenAI calls.
#
# DESIGN:
#   - Role-aware context: each user type gets a custom system prompt with
#     live data from the database injected as JSON.
#   - Conversation history persisted in Redis (TTL: 2 hours).
#   - Uses AsyncOpenAI for non-blocking API calls.
# =============================================================================

import json
import logging
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Context builder: query live student / admin data
# ---------------------------------------------------------------------------

async def build_user_context(user, db: AsyncSession) -> dict:
    """
    Build a dictionary of live account data to inject into the system prompt.
    Data differs by user role to keep the prompt relevant and concise.
    """
    from sqlalchemy import select, func
    from app.models.attendance import Attendance, AttendanceStatus
    from app.models.fee import FeeRecord, FeeStatus
    from app.models.exam import Exam, ExamStatus
    from app.models.leave import Leave, LeaveStatus

    context = {"role": user.role.value, "name": user.name}

    if user.role.value == "USER":
        # Student context: attendance, pending fees, upcoming exams
        from datetime import datetime, timezone

        # Attendance summary per subject
        att_result = await db.execute(
            select(
                Attendance.subject_id,
                func.count().filter(Attendance.status == AttendanceStatus.PRESENT).label("present"),
                func.count().label("total"),
            )
            .where(Attendance.student_id == user.id)
            .group_by(Attendance.subject_id)
        )
        attendance = [
            {"subject_id": row.subject_id, "pct": round(row.present / row.total * 100, 1) if row.total else 0}
            for row in att_result.all()
        ]
        context["attendance"] = attendance

        # Pending fees
        fee_result = await db.execute(
            select(func.sum(FeeRecord.amount))
            .where(FeeRecord.student_id == user.id)
            .where(FeeRecord.status == FeeStatus.PENDING)
        )
        context["pending_fees"] = float(fee_result.scalar() or 0)

        # Leave balance
        context["leave_balance"] = user.leave_balance

        # Upcoming exams (next 3)
        exam_result = await db.execute(
            select(Exam.title, Exam.start_time)
            .where(Exam.status == ExamStatus.PUBLISHED)
            .where(Exam.start_time > datetime.now(timezone.utc))
            .order_by(Exam.start_time)
            .limit(3)
        )
        context["upcoming_exams"] = [
            {"title": row.title, "start": row.start_time.isoformat()}
            for row in exam_result.all()
        ]

    elif user.role.value in ("ADMIN", "SUPER_ADMIN"):
        # Admin context: pending leaves, unpublished results, active exams
        from app.models.result import Result

        leave_count = await db.execute(
            select(func.count()).select_from(Leave)
            .where(Leave.status == LeaveStatus.PENDING)
        )
        context["pending_leaves"] = leave_count.scalar()

        unpublished_count = await db.execute(
            select(func.count()).select_from(Result).where(Result.is_published == False)
        )
        context["unpublished_results"] = unpublished_count.scalar()

        active_exams = await db.execute(
            select(func.count()).select_from(Exam)
            .where(Exam.status == ExamStatus.PUBLISHED)
        )
        context["active_exams"] = active_exams.scalar()

    return context


def build_system_prompt(user, context: dict) -> str:
    """
    Construct the AI system prompt, injecting live user context.
    The prompt instructs the AI to be helpful, concise and never invent data.
    """
    context_json = json.dumps(context, indent=2)
    return f"""You are EduFlow Assistant, an AI helper embedded in a college management portal.

User Role: {user.role.value}
User Name: {user.name}

Live Account Data:
{context_json}

Instructions:
- Be concise, friendly and helpful.
- Answer platform navigation questions with step-by-step instructions.
- Use the Live Account Data above when answering questions about the user's account.
- NEVER invent data that is not in the Live Account Data above.
- For sensitive actions (payments, leave), guide users to the correct portal section.
- Keep responses under 200 words unless a detailed explanation is needed.
"""


# ---------------------------------------------------------------------------
# Redis-based chat history
# ---------------------------------------------------------------------------

async def get_chat_history(user_id: str, redis_client) -> list[dict]:
    """
    Fetch the last N messages for a user from Redis.
    Returns empty list if no history exists.
    """
    key = f"chat:{user_id}"
    raw = await redis_client.get(key)
    if not raw:
        return []
    try:
        messages = json.loads(raw)
        # Keep only the last 10 messages to limit context window cost
        return messages[-10:]
    except Exception:
        return []


async def save_chat_history(user_id: str, messages: list[dict], redis_client) -> None:
    """Save chat history to Redis with 2-hour TTL."""
    key = f"chat:{user_id}"
    await redis_client.setex(key, 7200, json.dumps(messages))


# ---------------------------------------------------------------------------
# OpenAI API call
# ---------------------------------------------------------------------------

async def call_openai(messages: list[dict]) -> str:
    """
    Make an async call to OpenAI's chat completion API.

    Args:
        messages: List of {role, content} dicts (includes system prompt + history).

    Returns:
        The assistant's reply string.
    """
    if not settings.OPENAI_API_KEY:
        return "AI assistant is not configured. Please contact the administrator."

    try:
        from openai import AsyncOpenAI, RateLimitError

        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        response = await client.chat.completions.create(
            model=settings.OPENAI_MODEL,
            messages=messages,
            max_tokens=400,
        )
        return response.choices[0].message.content

    except Exception as e:
        if "RateLimitError" in type(e).__name__:
            return "I'm temporarily busy due to high demand. Please try again in a moment."
        logger.error("OpenAI API error: %s", e)
        return "I encountered an error. Please try again."
