import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import AppError
from app.db.session import get_db
from app.models.bus import Bus
from app.models.route import Route, RouteStop
from app.models.stop import Stop
from app.schemas.bus import BusEtaResponse, BusResponse
from app.services.eta_service import calculate_route_eta

router = APIRouter(prefix="/buses", tags=["Buses"])


def _bus_to_response(bus: Bus) -> BusResponse:
    lat, lng = bus.current_location
    return BusResponse(
        id=bus.id,
        plate_number=bus.plate_number,
        route_id=bus.route_id,
        route_number=bus.route.number if bus.route else "",
        route_name=bus.route.name if bus.route else "",
        route_color=bus.route.color if bus.route else "#6366F1",
        lat=lat,
        lng=lng,
        heading=bus.heading,
        speed_kmh=bus.speed_kmh,
        status=bus.status,
        current_segment_idx=bus.current_segment_idx,
        segment_progress=bus.segment_progress,
        updated_at=bus.updated_at,
    )


@router.get("", response_model=list[BusResponse])
async def list_buses(
    route_id: uuid.UUID | None = Query(default=None),
    db: AsyncSession = Depends(get_db),
) -> list[BusResponse]:
    """List buses, optionally filtered by route_id."""
    stmt = select(Bus).options(selectinload(Bus.route)).order_by(Bus.plate_number.asc())
    if route_id is not None:
        stmt = stmt.where(Bus.route_id == route_id)
    buses = (await db.scalars(stmt)).all()
    return [_bus_to_response(b) for b in buses]


@router.get("/{bus_id}", response_model=BusResponse)
async def get_bus(bus_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> BusResponse:
    """Get a single bus by ID."""
    bus = await db.scalar(select(Bus).where(Bus.id == bus_id).options(selectinload(Bus.route)))
    if bus is None:
        raise AppError(
            code="BUS_NOT_FOUND",
            message="Bus not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return _bus_to_response(bus)


@router.get("/{bus_id}/eta", response_model=BusEtaResponse)
async def get_bus_eta(
    bus_id: uuid.UUID,
    stop_id: uuid.UUID = Query(...),
    db: AsyncSession = Depends(get_db),
) -> BusEtaResponse:
    """Compute ETA for a specific bus to reach a target stop."""
    bus = await db.scalar(
        select(Bus)
        .where(Bus.id == bus_id)
        .options(
            selectinload(Bus.route).selectinload(Route.route_stops).selectinload(RouteStop.stop)
        )
    )
    if bus is None:
        raise AppError(
            code="BUS_NOT_FOUND",
            message="Bus not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    stop = await db.scalar(select(Stop).where(Stop.id == stop_id))
    if stop is None:
        raise AppError(
            code="STOP_NOT_FOUND",
            message="Bus stop not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    ordered_stops = [rs.stop for rs in sorted(bus.route.route_stops, key=lambda rs: rs.sequence)]
    bus_lat, bus_lng = bus.current_location
    eta = calculate_route_eta(
        bus_lat=bus_lat,
        bus_lng=bus_lng,
        speed_kmh=bus.speed_kmh,
        current_segment_idx=bus.current_segment_idx,
        segment_progress=bus.segment_progress,
        ordered_stops=ordered_stops,
        target_stop_id=stop_id,
    )
    if eta is None:
        raise AppError(
            code="ETA_UNAVAILABLE",
            message="Bus has already passed this stop or does not serve it.",
            status_code=status.HTTP_400_BAD_REQUEST,
        )

    return BusEtaResponse(
        bus_id=bus.id,
        plate_number=bus.plate_number,
        stop_id=stop.id,
        stop_name=stop.name,
        route_id=bus.route.id,
        route_number=bus.route.number,
        eta_minutes=eta.eta_minutes,
        estimated_arrival=eta.estimated_arrival,
        distance_m=eta.distance_m,
        speed_kmh=bus.speed_kmh,
    )
