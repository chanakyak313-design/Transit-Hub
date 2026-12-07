import uuid

from fastapi import Depends, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppError
from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User

bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Validate Bearer access token and return the authenticated User."""
    if credentials is None or not credentials.credentials:
        raise AppError(
            code="UNAUTHORIZED",
            message="Authentication credentials were not provided.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    user_id_str = decode_token(credentials.credentials, expected_type="access")
    try:
        user_uuid = uuid.UUID(user_id_str)
    except ValueError as exc:
        raise AppError(
            code="INVALID_TOKEN",
            message="Invalid user identifier in token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc

    user = await db.scalar(select(User).where(User.id == user_uuid))
    if user is None:
        raise AppError(
            code="UNAUTHORIZED",
            message="User not found.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )
    return user
