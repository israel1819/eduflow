# =============================================================================
# app/core/security.py
# =============================================================================
# JWT token management and password hashing.
#
# SECURITY DECISIONS:
#   - Access tokens: 15-minute expiry — short window limits damage if stolen.
#   - Refresh tokens: 7-day expiry, stored as httpOnly cookies (JS can't read).
#   - Passwords hashed with bcrypt (rounds=12) — industry standard, slow enough
#     to resist brute-force attacks.
#   - Tokens carry only user_id (UUID as string) — minimal payload.
#   - Using bcrypt directly (not via passlib) to avoid passlib/bcrypt 4.x
#     compatibility issues (__about__ attribute removal in bcrypt 4.x).
# =============================================================================

from datetime import datetime, timedelta, timezone
from typing import Optional

import bcrypt
from jose import JWTError, jwt

from app.core.config import settings


# ---------------------------------------------------------------------------
# Password hashing — using bcrypt library directly
# ---------------------------------------------------------------------------

def hash_password(plain_password: str) -> str:
    """
    Hash a plaintext password using bcrypt (cost factor 12).

    Bcrypt automatically generates and embeds a random salt — no need to
    store the salt separately. The hash contains: algorithm + cost + salt + hash.

    NEVER store plain passwords — only store the hash.
    """
    # bcrypt requires bytes; encode to UTF-8 first.
    # Truncate to 72 bytes — bcrypt silently ignores bytes beyond 72.
    password_bytes = plain_password.encode("utf-8")[:72]
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password_bytes, salt)
    return hashed.decode("utf-8")  # Store as string in DB


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """
    Safely compare a plaintext password against a stored bcrypt hash.
    bcrypt.checkpw uses constant-time comparison to prevent timing attacks.
    """
    try:
        password_bytes = plain_password.encode("utf-8")[:72]
        return bcrypt.checkpw(password_bytes, hashed_password.encode("utf-8"))
    except Exception:
        return False


# ---------------------------------------------------------------------------
# JWT utilities
# ---------------------------------------------------------------------------

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Create a short-lived JWT access token.

    Args:
        data: Payload to encode (should include 'sub': user_id string).
        expires_delta: Override default expiry. Uses settings if None.

    Returns:
        Signed JWT string.
    """
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + (
        expires_delta or timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    to_encode.update({
        "exp": expire,
        "type": "access",   # Explicit type prevents using refresh token as access
    })
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_refresh_token(data: dict) -> str:
    """
    Create a long-lived JWT refresh token (stored in httpOnly cookie).
    Refresh tokens are ONLY used to issue new access tokens.
    """
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({
        "exp": expire,
        "type": "refresh",  # Must be "refresh" — checked in verify_token()
    })
    return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def verify_token(token: str, expected_type: str = "access") -> Optional[dict]:
    """
    Decode and verify a JWT token.

    Args:
        token: The raw JWT string.
        expected_type: "access" or "refresh" — prevents token type confusion attacks.

    Returns:
        The decoded payload dict if valid, or None if invalid/expired.
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        # Guard: reject if token type doesn't match expected
        if payload.get("type") != expected_type:
            return None
        return payload
    except JWTError:
        # Catches: expired, invalid signature, malformed
        return None
