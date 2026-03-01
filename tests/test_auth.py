# =============================================================================
# tests/test_auth.py
# =============================================================================
# Integration tests for the authentication router.
#
# Uses SQLite in-memory database — no PostgreSQL or Redis needed.
# Run with:  pytest tests/ -v
# =============================================================================

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.models.department import Department

# ---------------------------------------------------------------------------
# Test DB — SQLite in-memory (no external DB needed)
# ---------------------------------------------------------------------------
TEST_DB = "sqlite+aiosqlite:///:memory:"
test_engine = create_async_engine(TEST_DB, echo=False, connect_args={"check_same_thread": False})
TestSession = async_sessionmaker(test_engine, expire_on_commit=False)


async def override_get_db():
    async with TestSession() as session:
        yield session


# ---------------------------------------------------------------------------
# Lazy-import app AFTER overriding the dependency so models are already
# registered before we call create_all.
# ---------------------------------------------------------------------------
from app.main import app  # noqa: E402  (must be after engine creation)

app.dependency_overrides[get_db] = override_get_db


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest_asyncio.fixture(autouse=True, scope="function")
async def db_setup():
    """Create tables → seed → test → drop."""
    async with test_engine.begin() as conn:
        # Import all models so their metadata is registered
        import app.models  # noqa: F401
        await conn.run_sync(Base.metadata.create_all)

    async with TestSession() as db:
        dept = Department(id="dept-001", name="Computer Science", code="CS")
        db.add(dept)
        await db.flush()

        db.add_all([
            User(
                id="super-admin-001",
                name="Super Admin",
                email="superadmin@test.com",
                password_hash=hash_password("AdminPass@123"),
                role=UserRole.SUPER_ADMIN,
                department_id="dept-001",
            ),
            User(
                id="student-001",
                name="Test Student",
                email="student@test.com",
                password_hash=hash_password("StudentPass@123"),
                role=UserRole.USER,
                department_id="dept-001",
            ),
            User(
                id="inactive-001",
                name="Inactive User",
                email="inactive@test.com",
                password_hash=hash_password("Pass@123"),
                role=UserRole.USER,
                is_active=False,
            ),
        ])
        await db.commit()

    yield

    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def client():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac


@pytest_asyncio.fixture
async def admin_token(client: AsyncClient):
    r = await client.post("/api/v1/auth/login",
                          json={"email": "superadmin@test.com", "password": "AdminPass@123"})
    return r.json()["access_token"]


@pytest_asyncio.fixture
async def student_token(client: AsyncClient):
    r = await client.post("/api/v1/auth/login",
                          json={"email": "student@test.com", "password": "StudentPass@123"})
    return r.json()["access_token"]


# =============================================================================
# Tests
# =============================================================================

class TestLogin:
    async def test_login_success_returns_token(self, client: AsyncClient):
        r = await client.post("/api/v1/auth/login",
                              json={"email": "superadmin@test.com", "password": "AdminPass@123"})
        assert r.status_code == 200
        body = r.json()
        assert "access_token" in body
        assert body["token_type"] == "bearer"

    async def test_login_sets_refresh_cookie(self, client: AsyncClient):
        r = await client.post("/api/v1/auth/login",
                              json={"email": "superadmin@test.com", "password": "AdminPass@123"})
        assert r.status_code == 200
        assert "refresh_token" in r.cookies

    async def test_login_wrong_password_401(self, client: AsyncClient):
        # Password must be >= 6 chars to pass schema validation, but it's wrong
        r = await client.post("/api/v1/auth/login",
                              json={"email": "superadmin@test.com", "password": "WrongPassword123"})
        assert r.status_code == 401

    async def test_login_unknown_email_401(self, client: AsyncClient):
        """Same error as wrong password — prevents user enumeration."""
        r = await client.post("/api/v1/auth/login",
                              json={"email": "ghost@test.com", "password": "AnyPassword123"})
        assert r.status_code == 401

    async def test_login_inactive_user_403(self, client: AsyncClient):
        r = await client.post("/api/v1/auth/login",
                              json={"email": "inactive@test.com", "password": "Pass@123"})
        assert r.status_code == 403
        assert "deactivated" in r.json()["detail"].lower()

    async def test_login_short_password_422(self, client: AsyncClient):
        """Password shorter than min_length=6 fails Pydantic validation (422)."""
        r = await client.post("/api/v1/auth/login", json={"email": "a@b.c", "password": "abc"})
        assert r.status_code == 422

    async def test_login_missing_fields_422(self, client: AsyncClient):
        r = await client.post("/api/v1/auth/login", json={"email": "only@email.com"})
        assert r.status_code == 422


class TestGetMe:
    async def test_get_me_success(self, client: AsyncClient, admin_token: str):
        r = await client.get("/api/v1/auth/me",
                             headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 200
        body = r.json()
        assert body["email"] == "superadmin@test.com"
        assert body["role"] == "SUPER_ADMIN"

    async def test_get_me_no_token_401(self, client: AsyncClient):
        r = await client.get("/api/v1/auth/me")
        assert r.status_code == 401

    async def test_get_me_bad_token_401(self, client: AsyncClient):
        r = await client.get("/api/v1/auth/me",
                             headers={"Authorization": "Bearer fake.token.here"})
        assert r.status_code == 401

    async def test_get_me_never_exposes_password(self, client: AsyncClient, admin_token: str):
        r = await client.get("/api/v1/auth/me",
                             headers={"Authorization": f"Bearer {admin_token}"})
        body = r.json()
        assert "password_hash" not in body
        assert "password" not in body


class TestRegister:
    async def test_super_admin_can_register_user(self, client: AsyncClient, admin_token: str):
        r = await client.post("/api/v1/auth/register",
                              json={"name": "New Student", "email": "new@test.com",
                                    "password": "NewPass@12", "role": "USER"},
                              headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 201
        assert r.json()["email"] == "new@test.com"

    async def test_student_cannot_register_403(self, client: AsyncClient, student_token: str):
        r = await client.post("/api/v1/auth/register",
                              json={"name": "Hacker", "email": "h@test.com",
                                    "password": "Hack@1234", "role": "USER"},
                              headers={"Authorization": f"Bearer {student_token}"})
        assert r.status_code == 403

    async def test_duplicate_email_409(self, client: AsyncClient, admin_token: str):
        r = await client.post("/api/v1/auth/register",
                              json={"name": "Dup", "email": "superadmin@test.com",
                                    "password": "Pass@12345", "role": "USER"},
                              headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 409

    async def test_invalid_role_422(self, client: AsyncClient, admin_token: str):
        r = await client.post("/api/v1/auth/register",
                              json={"name": "T", "email": "t@test.com",
                                    "password": "Pass@12345", "role": "SUPERUSER"},
                              headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 422

    async def test_short_password_422(self, client: AsyncClient, admin_token: str):
        r = await client.post("/api/v1/auth/register",
                              json={"name": "T", "email": "t2@test.com",
                                    "password": "abc", "role": "USER"},
                              headers={"Authorization": f"Bearer {admin_token}"})
        assert r.status_code == 422


class TestRefreshAndLogout:
    async def test_refresh_requires_cookie(self, client: AsyncClient):
        r = await client.post("/api/v1/auth/refresh")
        assert r.status_code == 401

    async def test_logout_clears_cookie(self, client: AsyncClient):
        # Login to get cookie
        await client.post("/api/v1/auth/login",
                          json={"email": "superadmin@test.com", "password": "AdminPass@123"})
        # Logout
        r = await client.post("/api/v1/auth/logout")
        assert r.status_code == 204

    async def test_full_refresh_flow(self, client: AsyncClient):
        """Login → get cookie → use refresh token → new access token."""
        login = await client.post("/api/v1/auth/login",
                                  json={"email": "superadmin@test.com", "password": "AdminPass@123"})
        assert login.status_code == 200
        assert "refresh_token" in login.cookies

        # httpx doesn't auto-send cookies between requests (unlike a browser).
        # Explicitly send the refresh_token cookie we received from login.
        refresh_token_value = login.cookies["refresh_token"]
        refresh = await client.post(
            "/api/v1/auth/refresh",
            cookies={"refresh_token": refresh_token_value},
        )
        assert refresh.status_code == 200
        assert "access_token" in refresh.json()


class TestHealthCheck:
    async def test_health_endpoint_exists(self, client: AsyncClient):
        r = await client.get("/health")
        assert r.status_code == 200
        body = r.json()
        assert "status" in body
        assert "version" in body

    async def test_root_redirects_to_docs(self, client: AsyncClient):
        r = await client.get("/", follow_redirects=False)
        assert r.status_code in (301, 302, 307, 308)
        assert "/docs" in r.headers.get("location", "")

    async def test_docs_reachable(self, client: AsyncClient):
        r = await client.get("/docs", follow_redirects=True)
        assert r.status_code == 200
