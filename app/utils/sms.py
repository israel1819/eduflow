# =============================================================================
# app/utils/sms.py
# =============================================================================
# Twilio SMS utility with per-user rate limiting via Redis.
# =============================================================================

import re
import asyncio
import logging
from app.core.config import settings

logger = logging.getLogger(__name__)

# E.164 phone format: +[country][number], 8-15 digits total
PHONE_REGEX = re.compile(r"^\+[1-9]\d{7,14}$")


async def send_sms(to: str, message: str) -> None:
    """
    Send an SMS via Twilio.
    Validates phone format, runs sync Twilio SDK in thread executor.
    Never raises — logs on failure.
    """
    if not PHONE_REGEX.match(to):
        logger.warning("Invalid phone number format: %s (must be E.164)", to)
        return

    if not settings.TWILIO_ACCOUNT_SID or not settings.TWILIO_AUTH_TOKEN:
        logger.warning("Twilio credentials not configured — skipping SMS")
        return

    def _send():
        from twilio.rest import Client
        client = Client(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN)
        msg = client.messages.create(
            body=message,
            from_=settings.TWILIO_PHONE_NUMBER,
            to=to,
        )
        return msg.sid

    try:
        loop = asyncio.get_event_loop()
        sid = await loop.run_in_executor(None, _send)
        logger.info("SMS sent to %s — sid: %s", to, sid)
    except Exception as e:
        logger.error("SMS failed to %s: %s", to, str(e))


async def send_with_rate_limit(
    user_id: str,
    event_type: str,
    to: str,
    message: str,
    redis_client,
) -> None:
    """
    Send SMS only if not sent recently (1-hour cooldown per user per event).

    DESIGN: Rate limiting prevents flooding a student with the same SMS
    (e.g. if attendance is re-uploaded multiple times in one hour).

    Args:
        user_id: User UUID (used as part of the Redis key).
        event_type: Event identifier, e.g. "absence", "leave_approved".
        redis_client: aioredis client instance.
    """
    cache_key = f"sms:{user_id}:{event_type}"

    # Check if we've already sent this type of SMS recently
    already_sent = await redis_client.get(cache_key)
    if already_sent:
        logger.debug("SMS rate-limited for user %s event %s", user_id, event_type)
        return

    await send_sms(to, message)

    # Set 1-hour cooldown
    await redis_client.setex(cache_key, 3600, "1")


# ---------------------------------------------------------------------------
# Convenience wrappers
# ---------------------------------------------------------------------------

async def send_absence_alert(student, subject: str, date: str, redis_client) -> None:
    """Send absence-specific SMS with rate limiting."""
    if not student.phone:
        return
    message = (
        f"EduFlow: You were marked ABSENT in {subject} on {date}. "
        f"Contact your faculty if this is an error."
    )
    await send_with_rate_limit(
        user_id=str(student.id),
        event_type=f"absence_{date}_{subject}",
        to=student.phone,
        message=message,
        redis_client=redis_client,
    )


async def send_leave_decision(student, status: str, from_date, to_date, redis_client) -> None:
    """Send leave decision SMS with rate limiting."""
    if not student.phone:
        return
    icon = "✅" if status == "APPROVED" else "❌"
    message = (
        f"EduFlow: Your leave from {from_date} to {to_date} was {status} {icon}. "
        f"Login to view details."
    )
    await send_with_rate_limit(
        user_id=str(student.id),
        event_type=f"leave_decision_{from_date}",
        to=student.phone,
        message=message,
        redis_client=redis_client,
    )
