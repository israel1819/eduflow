# =============================================================================
# app/main.py
# =============================================================================
# FastAPI application bootstrap.
#
# THINGS THAT HAPPEN HERE:
#   1. FastAPI app is instantiated with metadata (title, version, docs URL).
#   2. Lifespan context manager handles startup / shutdown logic.
#   3. CORS middleware configured to allow frontend origins.
#   4. Global exception handlers for clean error responses.
#   5. All domain routers are registered under /api/v1 prefix.
#   6. Health check endpoint for load balancer / uptime monitor pings.
# =============================================================================

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

from app.core.config import settings
from app.core.database import engine, Base, check_db_connection

# ── Routers ──────────────────────────────────────────────────────────────────
from app.routers import auth, attendance, leave, fees, results, announcements, exams, chatbot, department, timetables

# Configure structured logging
logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


# =============================================================================
# Lifespan — runs once at startup and once at shutdown
# =============================================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Startup: create database tables (if they don't exist).
    Note: In production, use Alembic migrations instead of create_all.
          create_all is safe for development and first-run.
    Shutdown: close database connection pool.

    IMPORTANT: DB connection failure is non-fatal on startup — the server
    still boots and serves /docs. Missing DB will be reported by /health.
    """
    logger.info("🚀 EduFlow API starting up...")

    # Import all models so their metadata is registered (needed for create_all)
    import app.models  # noqa: F401 — side-effect import

    # Try to connect and create tables — non-fatal if DB is not yet available
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        logger.info("✅ Database tables verified / created")
    except Exception as e:
        # Server starts even if DB is unreachable (shows as 'degraded' in /health)
        logger.warning(
            "⚠️  Could not connect to database on startup: %s\n"
            "   Start PostgreSQL and restart, or use `docker compose up`", e
        )

    logger.info("✅ EduFlow API ready — visit /docs for Swagger UI")

    yield  # Application runs after this yield

    # Shutdown cleanup
    logger.info("🛑 EduFlow API shutting down...")
    await engine.dispose()  # Close all database connections
    logger.info("✅ Database connections closed")


# =============================================================================
# FastAPI app instance
# =============================================================================

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="""
    ## EduFlow — Education Workflow Management Platform

    A college-campus workflow management system unifying:
    - **Authentication & RBAC** — JWT tokens, role-based access (Super Admin / Admin / Student)
    - **Attendance** — CSV bulk upload, manual entry, per-subject analytics
    - **Leave Management** — Application workflow with admin approval
    - **Fees & Payments** — Razorpay integration with webhook verification
    - **Results & Marks** — CSV upload, publish gate, student rankings
    - **Announcements** — Targeted broadcast with scheduling
    - **Exams & Leaderboard** — MCQ auto-grading, WebSocket live leaderboard
    - **AI Chatbot** — Context-aware assistant (OpenAI gpt-4o-mini)

    ### Authentication
    Use the `/api/v1/auth/login` endpoint to get an access token.
    Click **Authorize** and enter: `Bearer <your_token>`
    """,
    docs_url="/docs",           # Swagger UI
    redoc_url="/redoc",         # ReDoc alternative docs
    lifespan=lifespan,
)


# =============================================================================
# Middleware
# =============================================================================

app.add_middleware(
    CORSMiddleware,
    # Combine ENV origins with robust development origins to prevent Vite port-bump CORS errors
    allow_origins=settings.CORS_ORIGINS + [
        f"http://localhost:{port}" for port in range(5173, 5180)
    ] + [
        f"http://127.0.0.1:{port}" for port in range(5173, 5180)
    ] + ["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,     # Required for httpOnly cookie (refresh token)
    allow_methods=["*"],         # Allow all HTTP methods
    allow_headers=["*"],         # Allow all headers including Authorization
)


# =============================================================================
# Global Exception Handlers
# =============================================================================

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    """
    Custom handler for Pydantic validation errors.
    Returns a clean 422 with human-readable error messages instead of the default verbose format.
    """
    errors = []
    for error in exc.errors():
        field = " → ".join(str(loc) for loc in error["loc"] if loc != "body")
        errors.append({"field": field, "message": error["msg"]})

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": "Validation failed", "errors": errors},
    )


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    """
    Catch-all handler for unexpected server errors.
    Returns 500 with a generic message (never expose stack traces in production).
    """
    logger.exception("Unhandled exception: %s", str(exc))
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred. Please try again later."},
    )


# =============================================================================
# Request Logging Middleware
# =============================================================================

@app.middleware("http")
async def log_requests(request: Request, call_next):
    """Log every incoming request with method, path, and response status."""
    import time
    start = time.perf_counter()
    response = await call_next(request)
    duration_ms = (time.perf_counter() - start) * 1000
    logger.info(
        "%s %s → %d (%.1fms)",
        request.method, request.url.path,
        response.status_code, duration_ms,
    )
    return response


# =============================================================================
# Health Check Endpoint
# =============================================================================

@app.get(
    "/health",
    tags=["System"],
    summary="Service health check (used by Docker / load balancer)",
)
async def health_check():
    """
    Returns service health status.
    Pinged every 5 minutes by UptimeRobot for uptime monitoring.
    Docker healthcheck: `curl -f http://localhost:8000/health`
    """
    db_ok = await check_db_connection()

    # Check Redis connectivity
    redis_ok = False
    try:
        import redis.asyncio as aioredis
        redis_client = aioredis.from_url(settings.REDIS_URL)
        await redis_client.ping()
        await redis_client.aclose()
        redis_ok = True
    except Exception:
        pass

    overall_status = "ok" if (db_ok and redis_ok) else "degraded"

    return {
        "status": overall_status,
        "version": settings.APP_VERSION,
        "database": "connected" if db_ok else "unreachable",
        "redis": "connected" if redis_ok else "unreachable",
    }


# =============================================================================
# Router Registration — all under /api/v1 prefix
# =============================================================================

API_PREFIX = "/api/v1"

app.include_router(auth.router,          prefix=API_PREFIX)
app.include_router(attendance.router,    prefix=API_PREFIX)
app.include_router(leave.router,         prefix=API_PREFIX)
app.include_router(fees.router,          prefix=API_PREFIX)
app.include_router(results.router,       prefix=API_PREFIX)
app.include_router(announcements.router, prefix=API_PREFIX)
app.include_router(exams.router,         prefix=API_PREFIX)
app.include_router(chatbot.router,       prefix=API_PREFIX)
app.include_router(department.router,    prefix=API_PREFIX)
app.include_router(timetables.router,    prefix=API_PREFIX)


# =============================================================================
# Root redirect
# =============================================================================

@app.get("/", include_in_schema=False)
async def root():
    """Redirect users landing on / to the API docs."""
    from fastapi.responses import RedirectResponse
    return RedirectResponse(url="/docs")
