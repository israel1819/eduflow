# =============================================================================
# app/core/config.py
# =============================================================================
# Centralised configuration management using pydantic-settings.
# All environment variables are validated at startup — the app will CRASH
# intentionally if a required secret is missing, preventing silent failures.
#
# Usage:
#   from app.core.config import settings
#   print(settings.DATABASE_URL)
# =============================================================================

from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache


class Settings(BaseSettings):
    """
    Application settings loaded from environment variables / .env file.
    All fields are validated by Pydantic on startup.
    """

    # ── Database ─────────────────────────────────────────────────────────────
    # Use asyncpg driver: postgresql+asyncpg://user:pass@host:5432/dbname
    DATABASE_URL: str

    # ── Redis / Celery ────────────────────────────────────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── JWT Authentication ────────────────────────────────────────────────────
    JWT_SECRET_KEY: str                          # 256-bit random string minimum
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15        # Short-lived access token
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7           # Long-lived refresh token (cookie)

    # ── Application ───────────────────────────────────────────────────────────
    APP_NAME: str = "EduFlow API"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = False
    CORS_ORIGINS: list[str] = ["http://localhost:3000", "http://localhost:5173"]

    # ── External: Razorpay (Payments) ─────────────────────────────────────────
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    # ── External: SendGrid (Email) ────────────────────────────────────────────
    SENDGRID_API_KEY: str = ""
    SENDGRID_FROM_EMAIL: str = "noreply@eduflow.com"
    SENDGRID_FROM_NAME: str = "EduFlow"

    # ── External: Twilio (SMS) ────────────────────────────────────────────────
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_PHONE_NUMBER: str = ""           # E.164 format e.g. +15551234567

    # ── External: Firebase (Push Notifications) ───────────────────────────────
    FIREBASE_CREDENTIALS_PATH: str = "firebase-service-account.json"

    # ── External: OpenAI (AI Chatbot) ─────────────────────────────────────────
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"      # Cost-efficient for MVP

    # ── External: AWS S3 / Cloudflare R2 (File Storage) ──────────────────────
    AWS_S3_BUCKET: str = ""
    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "ap-south-1"         # Mumbai region (closest for India)

    # ── pydantic-settings configuration ───────────────────────────────────────
    model_config = SettingsConfigDict(
        env_file=".env",           # Load from .env file in project root
        env_file_encoding="utf-8",
        case_sensitive=True,       # DATABASE_URL ≠ database_url
        extra="ignore",            # Ignore any extra env vars not declared here
    )


# ---------------------------------------------------------------------------
# Singleton pattern: instantiate Settings once and cache it.
# Using @lru_cache means Python only constructs Settings ONE time per process,
# regardless of how many modules call get_settings().
# ---------------------------------------------------------------------------
@lru_cache()
def get_settings() -> Settings:
    return Settings()


# Convenience alias used throughout the codebase:  from app.core.config import settings
settings: Settings = get_settings()
