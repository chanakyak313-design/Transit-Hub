import uuid

from sqlalchemy import ForeignKey, Integer, String, UniqueConstraint, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Route(Base):
    """Transit bus route connecting ordered stops."""

    __tablename__ = "routes"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    number: Mapped[str] = mapped_column(String(24), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    start_stop_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("stops.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    end_stop_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("stops.id", ondelete="RESTRICT"), index=True, nullable=False
    )
    color: Mapped[str] = mapped_column(String(16), nullable=False)

    start_stop = relationship("Stop", foreign_keys=[start_stop_id])
    end_stop = relationship("Stop", foreign_keys=[end_stop_id])
    route_stops = relationship(
        "RouteStop",
        back_populates="route",
        order_by="RouteStop.sequence",
        cascade="all, delete-orphan",
    )
    buses = relationship("Bus", back_populates="route", cascade="all, delete-orphan")


class RouteStop(Base):
    """Ordered association between a route and its stops."""

    __tablename__ = "route_stops"
    __table_args__ = (UniqueConstraint("route_id", "sequence", name="uq_route_stops_route_seq"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    route_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("routes.id", ondelete="CASCADE"), index=True, nullable=False
    )
    stop_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("stops.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)

    route = relationship("Route", back_populates="route_stops")
    stop = relationship("Stop", back_populates="route_stops")
