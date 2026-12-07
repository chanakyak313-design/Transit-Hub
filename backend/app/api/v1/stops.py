import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import AppError
from app.db.session import get_db
from app.models.route import RouteStop
from app.models.stop import Stop
from app.schemas.stop import (
    ArrivalItem,
    NearbyStopItem,
    PaginatedStopsResponse,
    RouteBadge,
    StopDetail,
    StopSummary,
)
from app.services.eta_service import get_arrivals_for_stop
from app.services.stop_service import get_nearby_stops, get_stops_paginated, search_stops

router = APIRouter(prefix="/stops", tags=["Stops"])


@router.get("", response_model=PaginatedStopsResponse)
async def list_stops(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
) -> PaginatedStopsResponse:
    """List bus stops with pagination."""
    items, total = await get_stops_paginated(db, page=page, page_size=page_size)
    return PaginatedStopsResponse(items=items, total=total, page=page, page_size=page_size)


@router.get("/nearby", response_model=list[NearbyStopItem])
async def nearby_stops(
    lat: float = Query(..., ge=-90.0, le=90.0),
    lng: float = Query(..., ge=-180.0, le=180.0),
    radius_m: float = Query(default=5000.0, gt=0.0, le=50000.0),
    db: AsyncSession = Depends(get_db),
) -> list[NearbyStopItem]:
    """Find bus stops within radius_m sorted by distance."""
    return await get_nearby_stops(db, lat=lat, lng=lng, radius_m=radius_m)


@router.get("/search", response_model=list[StopSummary])
async def search(
    q: str = Query(..., min_length=1, max_length=100),
    db: AsyncSession = Depends(get_db),
) -> list[StopSummary]:
    """Search stops by name, code, or address (case-insensitive)."""
    return await search_stops(db, query=q)


@router.get("/{stop_id}", response_model=StopDetail)
async def get_stop(stop_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> StopDetail:
    """Get detailed information for a single stop."""
    stop = await db.scalar(
        select(Stop)
        .where(Stop.id == stop_id)
        .options(selectinload(Stop.route_stops).selectinload(RouteStop.route))
    )
    if stop is None:
        raise AppError(
            code="STOP_NOT_FOUND",
            message="Bus stop not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    lat, lng = stop.location
    seen: dict[uuid.UUID, RouteBadge] = {}
    for rs in stop.route_stops:
        if rs.route and rs.route.id not in seen:
            seen[rs.route.id] = RouteBadge(
                id=rs.route.id,
                number=rs.route.number,
                name=rs.route.name,
                color=rs.route.color,
            )

    return StopDetail(
        id=stop.id,
        name=stop.name,
        code=stop.code,
        lat=lat,
        lng=lng,
        address=stop.address,
        created_at=stop.created_at,
        routes=list(seen.values()),
    )


@router.get("/{stop_id}/arrivals", response_model=list[ArrivalItem])
async def get_stop_arrivals(
    stop_id: uuid.UUID, db: AsyncSession = Depends(get_db)
) -> list[ArrivalItem]:
    """Get live upcoming bus arrivals with ETAs for a stop."""
    exists = await db.scalar(select(Stop.id).where(Stop.id == stop_id))
    if exists is None:
        raise AppError(
            code="STOP_NOT_FOUND",
            message="Bus stop not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return await get_arrivals_for_stop(db, stop_id)
