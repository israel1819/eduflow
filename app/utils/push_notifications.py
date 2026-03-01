# =============================================================================
# app/utils/push_notifications.py
# =============================================================================
# Firebase Cloud Messaging (FCM) push notification utility.
#
# DESIGN: All send functions catch exceptions and log — never propagate.
# Firebase SDK calls are synchronous, so we run them in a thread executor
# to avoid blocking the async event loop.
# =============================================================================

import asyncio
import logging
from typing import Optional
from app.core.config import settings

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Initialize Firebase Admin SDK — only once per process (module-level singleton)
# ---------------------------------------------------------------------------
_firebase_initialized = False

def _init_firebase():
    """Lazy initialisation — skips if credentials not configured."""
    global _firebase_initialized
    if _firebase_initialized:
        return
    if not settings.FIREBASE_CREDENTIALS_PATH:
        logger.warning("FIREBASE_CREDENTIALS_PATH not set — push notifications disabled")
        return
    try:
        import firebase_admin
        from firebase_admin import credentials
        cred = credentials.Certificate(settings.FIREBASE_CREDENTIALS_PATH)
        firebase_admin.initialize_app(cred)
        _firebase_initialized = True
        logger.info("Firebase Admin SDK initialized")
    except Exception as e:
        logger.error("Failed to initialize Firebase: %s", e)


# ---------------------------------------------------------------------------
# Push notification functions
# ---------------------------------------------------------------------------

async def send_to_one(
    fcm_token: str,
    title: str,
    body: str,
    data: dict | None = None,
) -> None:
    """
    Send a push notification to a single device.

    Args:
        fcm_token: The device's Firebase registration token.
        title: Notification title.
        body: Notification body text.
        data: Optional key-value payload (must be str: str).

    Never raises — logs error and returns silently on failure.
    """
    _init_firebase()
    if not _firebase_initialized:
        return

    try:
        from firebase_admin import messaging

        message = messaging.Message(
            notification=messaging.Notification(title=title, body=body),
            data={k: str(v) for k, v in (data or {}).items()},
            token=fcm_token,
        )

        # Run synchronous Firebase call in a thread executor
        # to avoid blocking the async event loop
        loop = asyncio.get_event_loop()
        result = await loop.run_in_executor(None, messaging.send, message)
        logger.debug("Push sent — message_id: %s", result)

    except Exception as e:
        logger.error("Push notification failed: %s", e)


async def send_to_many(
    tokens: list[str],
    title: str,
    body: str,
) -> list[str]:
    """
    Send push notifications to multiple devices via FCM multicast.
    Batches tokens into groups of 500 (FCM limit per request).

    Returns:
        List of invalid/unregistered tokens (for DB cleanup).
    """
    _init_firebase()
    if not _firebase_initialized:
        return []

    invalid_tokens = []
    batch_size = 500  # FCM multicast limit

    # Process in batches
    for i in range(0, len(tokens), batch_size):
        batch = tokens[i:i + batch_size]
        try:
            from firebase_admin import messaging

            multicast_message = messaging.MulticastMessage(
                notification=messaging.Notification(title=title, body=body),
                tokens=batch,
            )

            loop = asyncio.get_event_loop()
            response = await loop.run_in_executor(
                None, messaging.send_each_for_multicast, multicast_message
            )

            # Collect invalid tokens for cleanup
            for idx, result in enumerate(response.responses):
                if not result.success:
                    error_code = result.exception.code if result.exception else "unknown"
                    if error_code in ("registration-token-not-registered", "invalid-argument"):
                        invalid_tokens.append(batch[idx])

            logger.info(
                "Multicast batch %d/%d: %d success, %d failure",
                i // batch_size + 1,
                (len(tokens) + batch_size - 1) // batch_size,
                response.success_count,
                response.failure_count,
            )
        except Exception as e:
            logger.error("Multicast batch failed: %s", e)

    return invalid_tokens


async def notify_absence(
    student_id: str,
    subject: str,
    date: str,
    db,  # AsyncSession — avoid circular import
) -> None:
    """Convenience: query user's FCM token and send absence alert."""
    from sqlalchemy import select
    from app.models.user import User

    result = await db.execute(select(User).where(User.id == student_id))
    student = result.scalar_one_or_none()
    if student and student.fcm_token:
        await send_to_one(
            fcm_token=student.fcm_token,
            title="Attendance Alert 🔔",
            body=f"You were marked absent in {subject} on {date}.",
        )
