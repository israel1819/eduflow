# =============================================================================
# app/core/database.py
# =============================================================================
# Async SQLAlchemy setup using the asyncpg driver.
#
# DESIGN PATTERN: Unit of Work via async context manager.
#   - Engine is created once at module load (singleton).
#   - AsyncSession is created per-request and injected via FastAPI's Depends().
#   - Each request gets its own isolated session; committed or rolled-back when done.
#
# DATA INTEGRITY: Sessions are not auto-committed — every successful write must
# call await session.commit(). This prevents partial writes on exceptions.
# =============================================================================

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    AsyncEngine,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy import text

from app.core.config import settings

# ---------------------------------------------------------------------------
# Engine — one per application process.
# echo=True logs every SQL statement (useful in DEBUG mode).
# pool_pre_ping=True verifies connections before use to handle DB restarts.
# ---------------------------------------------------------------------------
engine: AsyncEngine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,             # Log SQL in development only
    pool_size=10,                    # Max connections held open
    max_overflow=20,                 # Extra connections allowed beyond pool_size
    pool_pre_ping=True,              # Test connection health before every use
)

# ---------------------------------------------------------------------------
# Session factory — use this to create new sessions.
# expire_on_commit=False keeps objects usable after commit (important for async).
# ---------------------------------------------------------------------------
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False,
)


# ---------------------------------------------------------------------------
# Base class — all ORM models must inherit from this.
# ---------------------------------------------------------------------------
class Base(DeclarativeBase):
    """
    Single declarative base for all SQLAlchemy ORM models.
    Import this in every model file:  from app.core.database import Base
    """
    pass


# ---------------------------------------------------------------------------
# Dependency injection helper — used with FastAPI's Depends().
#
# Usage in a router:
#   async def my_endpoint(db: AsyncSession = Depends(get_db)):
#       result = await db.execute(select(User))
# ---------------------------------------------------------------------------
async def get_db() -> AsyncSession:
    """
    Yield an AsyncSession for the duration of one HTTP request.
    Session is automatically closed (and rolled back on error) via try/finally.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            # Roll back any partial writes if an unhandled exception occurred
            await session.rollback()
            raise
        finally:
            # Always close — returns connection to pool
            await session.close()


# ---------------------------------------------------------------------------
# Health check helper — used in GET /health endpoint.
# ---------------------------------------------------------------------------
async def check_db_connection() -> bool:
    """Return True if the database is reachable."""
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
        return True
    except Exception:
        return False
