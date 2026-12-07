import time
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from typing import Any

import bcrypt
from fastapi import Request, status
from jose import JWTError, jwt

from app.core.config import get_settings
from app.core.exceptions import AppError


def hash_password(password: str) -> str:
    """Hash a plaintext password using bcrypt."""
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))


def create_token(subject: str, token_type: str, expires_delta: timedelta) -> str:
    """Create a signed JWT token with subject and type claims."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": token_type,
        "iat": int(now.timestamp()),
        "exp": int((now + expires_delta).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_access_token(user_id: str) -> str:
    """Create a short-lived access JWT (15 minutes by default)."""
    settings = get_settings()
    return create_token(
        subject=user_id,
        token_type="access",
        expires_delta=timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES),
    )


def create_refresh_token(user_id: str) -> str:
    """Create a long-lived refresh JWT (7 days by default)."""
    settings = get_settings()
    return create_token(
        subject=user_id,
        token_type="refresh",
        expires_delta=timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )


def decode_token(token: str, expected_type: str) -> str:
    """Decode and validate a JWT, returning the subject (user_id)."""
    settings = get_settings()
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except JWTError as exc:
        raise AppError(
            code="INVALID_TOKEN",
            message="Token is invalid or expired",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    subject = payload.get("sub")
    token_type = payload.get("type")
    if not isinstance(subject, str) or token_type != expected_type:
        raise AppError(
            code="INVALID_TOKEN",
            message="Invalid token type or subject",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return subject


class SlidingWindowRateLimiter:
    """In-memory sliding-window rate limiter keyed by client IP."""

    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str, max_requests: int, window_seconds: int) -> None:
        now = time.monotonic()
        window_start = now - window_seconds
        bucket = self._hits[key]
        while bucket and bucket[0] < window_start:
            bucket.popleft()
        if len(bucket) >= max_requests:
            raise AppError(
                code="RATE_LIMITED",
                message="Too many authentication requests. Please try again shortly.",
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            )
        bucket.append(now)

    def reset(self) -> None:
        self._hits.clear()


auth_rate_limiter = SlidingWindowRateLimiter()


async def rate_limit_auth(request: Request) -> None:
    """FastAPI dependency enforcing rate limits on auth endpoints."""
    settings = get_settings()
    client_host = request.client.host if request.client else "unknown"
    auth_rate_limiter.check(
        key=f"auth:{client_host}",
        max_requests=settings.AUTH_RATE_LIMIT_MAX_REQUESTS,
        window_seconds=settings.AUTH_RATE_LIMIT_WINDOW_SECONDS,
    )
