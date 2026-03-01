# =============================================================================
# app/core/dependencies.py
# =============================================================================
# FastAPI dependency injection functions.
#
# DESIGN PATTERN: Dependency Injection via Depends().
#   FastAPI resolves these functions automatically when used as parameters.
#
#   Example:
#     @router.get("/profile")
#     async def get_profile(current_user: User = Depends(get_current_user)):
#         return current_user
#
#   Example with role guard:
#     @router.post("/create")
#     async def create(user: User = Depends(require_roles("ADMIN", "SUPER_ADMIN"))):
#         ...
# =============================================================================

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import get_db
from app.core.security import verify_token
from app.models.user import User

# ---------------------------------------------------------------------------
# OAuth2 scheme — FastAPI reads the Bearer token from the Authorization header.
# The tokenUrl tells Swagger UI which endpoint to call for the "Authorize" button.
# ---------------------------------------------------------------------------
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


# ---------------------------------------------------------------------------
# Core dependency: get the currently authenticated user.
# ---------------------------------------------------------------------------
async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Decode the JWT access token and fetch the corresponding User from the database.

    RAISES:
        401 Unauthorized — if token is missing, invalid, expired, or user not found.
        403 Forbidden — if account is deactivated (is_active=False).
    """
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    # 1. Decode token
    payload = verify_token(token, expected_type="access")
    if payload is None:
        raise credentials_exception

    # 2. Extract user ID from payload
    user_id: str = payload.get("sub")
    if user_id is None:
        raise credentials_exception

    # 3. Fetch user from database (verifies user still exists)
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if user is None:
        raise credentials_exception

    # 4. Check account is still active
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated. Contact your administrator.",
        )

    return user


# ---------------------------------------------------------------------------
# Role-based access control (RBAC) guard — factory function.
# ---------------------------------------------------------------------------
def require_roles(*allowed_roles: str):
    """
    Factory that returns a FastAPI dependency enforcing role-based access.

    Usage:
        @router.post("/admin-only")
        async def endpoint(user: User = Depends(require_roles("ADMIN", "SUPER_ADMIN"))):
            ...

    Args:
        *allowed_roles: One or more role strings ("SUPER_ADMIN", "ADMIN", "USER").

    Returns:
        A dependency function that raises 403 if the user's role is not in allowed_roles.
    """
    async def _check_role(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role.value not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required roles: {list(allowed_roles)}",
            )
        return current_user

    return _check_role


# ---------------------------------------------------------------------------
# Convenience role dependencies (used directly in endpoint signatures).
# ---------------------------------------------------------------------------

# Any authenticated user
require_any = get_current_user

# Admin or higher
require_admin = require_roles("ADMIN", "SUPER_ADMIN")

# Super Admin only
require_super_admin = require_roles("SUPER_ADMIN")

# Student role
require_student = require_roles("USER")
