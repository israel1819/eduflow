# =============================================================================
# app/schemas/auth.py
# =============================================================================
# Pydantic v2 request/response schemas for the auth module.
#
# DESIGN: Schemas are separate from ORM models.
#   - Request schemas: validate incoming user input (strict).
#   - Response schemas: shape outgoing JSON (hide sensitive fields like password_hash).
#   - from_attributes=True allows creating a schema from an ORM model instance.
# =============================================================================

from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
from app.models.user import UserRole


class LoginRequest(BaseModel):
    """POST /auth/login request body."""
    email: EmailStr
    password: str = Field(min_length=6, description="Minimum 6 characters")


class RegisterRequest(BaseModel):
    """POST /auth/register — SUPER_ADMIN only."""
    name: str = Field(min_length=2, max_length=255)
    email: EmailStr
    password: str = Field(min_length=8, description="Minimum 8 characters")
    role: UserRole = UserRole.USER
    department_id: Optional[str] = None
    phone: Optional[str] = None

    @field_validator("phone")
    @classmethod
    def validate_phone(cls, v):
        """Must be E.164 format: +91XXXXXXXXXX"""
        import re
        if v and not re.match(r"^\+[1-9]\d{7,14}$", v):
            raise ValueError("Phone must be in E.164 format, e.g. +919876543210")
        return v


class TokenResponse(BaseModel):
    """Returned on successful login."""
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    """Safe user representation — never exposes password_hash."""
    id: str
    name: str
    email: str
    role: UserRole
    department_id: Optional[str]
    is_active: bool
    phone: Optional[str]

    # This config allows: UserResponse.model_validate(user_orm_object)
    model_config = {"from_attributes": True}


class UpdateFCMTokenRequest(BaseModel):
    """PATCH /auth/fcm-token — stores push notification token."""
    fcm_token: str = Field(min_length=10)
