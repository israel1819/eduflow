# =============================================================================
# app/routers/auth.py
# =============================================================================
# Authentication router — login, register, refresh, logout, profile.
#
# COOKIE STRATEGY:
#   Access token  → returned in JSON body (stored in memory by the frontend)
#   Refresh token → stored in an httpOnly cookie (JS cannot read it)
#
# An httpOnly cookie is invisible to JavaScript, preventing XSS attacks
# from stealing the refresh token. The access token should NOT be stored
# in localStorage for the same reason.
# =============================================================================

from fastapi import APIRouter, Depends, HTTPException, status, Request, Response, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_super_admin
from app.core.security import verify_token
from app.schemas.auth import (
    LoginRequest, RegisterRequest, TokenResponse, UserResponse, UpdateFCMTokenRequest
)
from app.services.auth_service import authenticate_user, register_user, generate_tokens
from app.models.user import User

router = APIRouter(
    prefix="/auth",
    tags=["Authentication"],
)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Login with email and password",
    status_code=status.HTTP_200_OK,
)
async def login(
    data: LoginRequest,
    response: Response,           # FastAPI injects this to let us set cookies
    db: AsyncSession = Depends(get_db),
):
    """
    Authenticate user and return tokens.

    - **access_token**: Short-lived (15 min). Include in `Authorization: Bearer <token>` header.
    - **refresh_token**: Long-lived (7 days). Stored in httpOnly cookie automatically.
    """
    user = await authenticate_user(data.email, data.password, db)
    tokens = generate_tokens(user)

    # Store refresh token in httpOnly cookie (invisible to JavaScript)
    response.set_cookie(
        key="refresh_token",
        value=tokens["refresh_token"],
        httponly=True,          # Cannot be read by JS — prevents XSS token theft
        secure=True,            # Only sent over HTTPS
        samesite="lax",         # CSRF protection (allows normal navigation)
        max_age=7 * 24 * 3600, # 7 days in seconds
        path="/api/v1/auth",    # Only sent to auth endpoints
    )

    return TokenResponse(access_token=tokens["access_token"])


@router.post(
    "/refresh",
    response_model=TokenResponse,
    summary="Issue a new access token using the refresh token cookie",
)
async def refresh_token(request: Request, response: Response):
    """
    Read the httpOnly refresh token cookie and issue a new access token.
    The refresh token itself is not rotated (stateless design for MVP).
    """
    refresh = request.cookies.get("refresh_token")
    if not refresh:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token missing")

    payload = verify_token(refresh, expected_type="refresh")
    if not payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired refresh token")

    from app.core.security import create_access_token
    new_access_token = create_access_token({"sub": payload["sub"]})
    return TokenResponse(access_token=new_access_token)


@router.post(
    "/logout",
    summary="Invalidate the refresh token cookie",
    status_code=status.HTTP_204_NO_CONTENT,
)
async def logout(response: Response):
    """
    Clear the refresh token cookie.
    The frontend should also discard the access token from memory.
    """
    response.delete_cookie("refresh_token", path="/api/v1/auth")
    return None


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current user profile",
)
async def get_me(current_user: User = Depends(get_current_user)):
    """Return the authenticated user's profile data."""
    return UserResponse.model_validate(current_user)


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new user account (SUPER_ADMIN only)",
)
async def register(
    data: RegisterRequest,
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_super_admin),  # enforces role check
):
    """
    Only SUPER_ADMIN can create new accounts.
    Validates for duplicate emails before inserting.
    """
    user = await register_user(data, db)
    return UserResponse.model_validate(user)


@router.post(
    "/register/bulk",
    status_code=status.HTTP_201_CREATED,
    summary="Bulk create new accounts via CSV (SUPER_ADMIN only)",
)
async def register_bulk(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_super_admin),
):
    """
    Expects a CSV with columns: name, email, password, role, department_id.
    department_id should be UUID or left blank.
    """
    import csv
    import io
    from pydantic import ValidationError

    content = await file.read()
    reader = csv.DictReader(io.StringIO(content.decode("utf-8-sig")))
    
    saved = 0
    errors = []
    
    for i, row in enumerate(reader, start=2):
        try:
            clean_row = {k: (v.strip() if v and v.strip() else None) for k, v in row.items()}
            req = RegisterRequest.model_validate(clean_row)
            await register_user(req, db)
            saved += 1
        except ValidationError as ve:
            msgs = ", ".join([f"{e['loc'][0]}: {e['msg']}" for e in ve.errors()])
            errors.append(f"Row {i}: {msgs}")
        except HTTPException as he:
            errors.append(f"Row {i}: {he.detail}")
        except Exception as e:
            errors.append(f"Row {i}: {str(e)}")
            
    return {"saved": saved, "errors": errors}


@router.get(
    "/users",
    response_model=list[UserResponse],
    summary="List all users (SUPER_ADMIN only)",
)
async def list_users(
    db: AsyncSession = Depends(get_db),
    _admin: User = Depends(require_super_admin),
):
    """Returns a list of all registered users in the system."""
    from sqlalchemy import select
    result = await db.execute(select(User).order_by(User.created_at.desc()))
    users = result.scalars().all()
    return [UserResponse.model_validate(u) for u in users]


@router.patch(
    "/fcm-token",
    summary="Update Firebase Cloud Messaging token for push notifications",
    status_code=status.HTTP_200_OK,
)
async def update_fcm_token(
    data: UpdateFCMTokenRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Called by the frontend after obtaining a new FCM device token.
    Stores the token so the backend can send push notifications to this device.
    """
    current_user.fcm_token = data.fcm_token
    await db.commit()
    return {"message": "FCM token updated"}
