# =============================================================================
# app/services/auth_service.py
# =============================================================================
# Business logic for authentication.
#
# DESIGN PATTERN: Service Layer.
#   Routers handle HTTP concerns (request parsing, status codes, cookies).
#   Services contain pure business logic (database operations, rules).
#   This separation makes services easy to unit-test without HTTP context.
# =============================================================================

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status

from app.models.user import User, UserRole
from app.core.security import hash_password, verify_password, create_access_token, create_refresh_token
from app.schemas.auth import RegisterRequest


async def authenticate_user(email: str, password: str, db: AsyncSession) -> User:
    """
    Verify email/password and return the user.

    RAISES:
        401 if email not found or password is wrong.
        403 if account is deactivated.

    NOTE: We return the same 401 error for both "user not found" and
    "wrong password" to prevent user enumeration attacks.
    """
    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    # Same error message for both "not found" and "wrong password"
    # This prevents attackers from knowing which emails are registered
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated.",
        )

    return user


async def register_user(data: RegisterRequest, db: AsyncSession) -> User:
    """
    Create a new user account.

    RAISES:
        409 Conflict if email already exists.
    """
    # Check for duplicate email
    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Email '{data.email}' is already registered",
        )

    user = User(
        name=data.name,
        email=data.email,
        password_hash=hash_password(data.password),
        role=data.role,
        department_id=data.department_id,
        phone=data.phone,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


def generate_tokens(user: User) -> dict:
    """
    Generate both access and refresh tokens for a given user.
    The 'sub' claim stores the user's ID as a string.
    """
    token_data = {"sub": str(user.id)}
    return {
        "access_token": create_access_token(token_data),
        "refresh_token": create_refresh_token(token_data),
    }
