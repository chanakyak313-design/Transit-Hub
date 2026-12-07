import uuid
from datetime import UTC, datetime

from sqlalchemy import DateTime, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base
from app.models.geo import GeoPointType


class Stop(Base):
    """Bus stop with PostGIS geographic coordinates."""

    __tablename__ = "stops"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    name: Mapped[str] = mapped_column(String(150), index=True, nullable=False)
    code: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    location: Mapped[tuple[float, float]] = mapped_column(GeoPointType, nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=lambda: datetime.now(UTC), nullable=False
    )

    route_stops = relationship("RouteStop", back_populates="stop", cascade="all, delete-orphan")
    favorites = relationship("Favorite", back_populates="stop", cascade="all, delete-orphan")
