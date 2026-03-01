# =============================================================================
# app/routers/chatbot.py
# =============================================================================
# AI Chatbot router — non-streaming, streaming (SSE), and history.

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, Field

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.utils.chatbot_utils import (
    build_user_context, build_system_prompt,
    get_chat_history, save_chat_history, call_openai,
)

router = APIRouter(prefix="/chatbot", tags=["AI Chatbot"])


class ChatMessageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


async def _get_redis():
    """Get an aioredis client. Imported lazily to avoid startup error if Redis not configured."""
    import redis.asyncio as aioredis
    from app.core.config import settings
    return aioredis.from_url(settings.REDIS_URL, decode_responses=True)


@router.post(
    "/message",
    summary="Send a message to EduFlow AI assistant",
)
async def chat(
    body: ChatMessageRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Send a message and receive a contextualised AI response.

    The AI system prompt is enriched with:
    - User role, name
    - Live data: attendance %, pending fees, upcoming exams (for students)
    - Pending leaves, unpublished results (for admins)

    Conversation history is stored in Redis (TTL: 2 hours, max 10 messages).
    """
    redis = await _get_redis()
    user_id = str(current_user.id)

    # Build context-aware system prompt
    context = await build_user_context(current_user, db)
    system_prompt = build_system_prompt(current_user, context)

    # Load conversation history
    history = await get_chat_history(user_id, redis)

    # Append user's new message
    history.append({"role": "user", "content": body.message})

    # Build messages list for OpenAI: [system, ...history]
    messages = [{"role": "system", "content": system_prompt}] + history

    # Call OpenAI
    reply = await call_openai(messages)

    # Append assistant reply to history and save
    history.append({"role": "assistant", "content": reply})
    await save_chat_history(user_id, history, redis)

    await redis.aclose()
    return {"reply": reply}


@router.post(
    "/stream",
    summary="Stream AI response as Server-Sent Events (SSE)",
)
async def chat_stream(
    body: ChatMessageRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Returns a StreamingResponse using Server-Sent Events (SSE).
    The frontend reads chunks using EventSource or fetch ReadableStream.

    Frontend example:
    ```js
    const response = await fetch("/api/v1/chatbot/stream", {method:"POST",...});
    const reader = response.body.getReader();
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      const chunk = new TextDecoder().decode(value);
      displayChunk(chunk); // Each chunk is a partial word/sentence
    }
    ```
    """
    redis = await _get_redis()
    user_id = str(current_user.id)

    context = await build_user_context(current_user, db)
    system_prompt = build_system_prompt(current_user, context)
    history = await get_chat_history(user_id, redis)
    history.append({"role": "user", "content": body.message})
    messages = [{"role": "system", "content": system_prompt}] + history

    from app.core.config import settings
    from openai import AsyncOpenAI

    client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
    full_reply = []

    async def generate():
        """
        Async generator that yields SSE-formatted chunks from OpenAI stream.
        Each chunk is formatted as: data: <text>\n\n
        The double newline signals end-of-event to SSE parsers.
        """
        async with client.chat.completions.stream(
            model=settings.OPENAI_MODEL,
            messages=messages,
            max_tokens=400,
        ) as stream:
            async for text in stream.text_stream:
                full_reply.append(text)
                yield f"data: {text}\n\n"

        # After streaming completes, save updated history to Redis
        assistant_msg = "".join(full_reply)
        history.append({"role": "assistant", "content": assistant_msg})
        await save_chat_history(user_id, history, redis)
        await redis.aclose()
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")


@router.get(
    "/history",
    summary="Get conversation history",
)
async def chat_history(
    current_user: User = Depends(get_current_user),
):
    """Returns the current user's chat history from Redis."""
    redis = await _get_redis()
    history = await get_chat_history(str(current_user.id), redis)
    await redis.aclose()
    return {"history": history}


@router.delete(
    "/history",
    summary="Clear conversation history",
    status_code=204,
)
async def clear_history(
    current_user: User = Depends(get_current_user),
):
    """Clears the user's conversation history from Redis."""
    redis = await _get_redis()
    await redis.delete(f"chat:{current_user.id}")
    await redis.aclose()
    return None
