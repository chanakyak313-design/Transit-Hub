import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserResponse


async def register_user(session: AsyncSession, payload: RegisterRequest) -> TokenResponse:
    """Register a new user and issue access + refresh tokens."""
    normalized_email = payload.email.strip().lower()
    existing = await session.scalar(select(User).where(User.email == normalized_email))
    if existing is not None:
        raise AppError(
            code="EMAIL_ALREADY_EXISTS",
            message="An account with this email already exists.",
            status_code=status.HTTP_409_CONFLICT,
        )

    user = User(
        email=normalized_email,
        password_hash=hash_password(payload.password),
        name=payload.name.strip(),
    )
    session.add(user)
    await session.commit()
    await session.refresh(user)

    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
        user=UserResponse.model_validate(user),
    )


async def login_user(session: AsyncSession, payload: LoginRequest) -> TokenResponse:
    """Authenticate a user by email/password and return JWT tokens."""
    normalized_email = payload.email.strip().lower()
    user = await session.scalar(select(User).where(User.email == normalized_email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise AppError(
            code="INVALID_CREDENTIALS",
            message="Invalid email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
        user=UserResponse.model_validate(user),
    )


async def refresh_tokens(session: AsyncSession, refresh_token: str) -> TokenResponse:
    """Validate a refresh token and issue a fresh token pair."""
    user_id_str = decode_token(refresh_token, expected_type="refresh")
    try:
        user_uuid = uuid.UUID(user_id_str)
    except ValueError as exc:
        raise AppError(
            code="INVALID_TOKEN",
            message="Invalid token subject.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    user = await session.scalar(select(User).where(User.id == user_uuid))
    if user is None:
        raise AppError(
            code="USER_NOT_FOUND",
            message="User associated with token no longer exists.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
        user=UserResponse.model_validate(user),
    )
