import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import AppError
from app.db.session import get_db
from app.models.route import Route, RouteStop
from app.schemas.route import RouteDetail, RouteStopItem, RouteSummary

router = APIRouter(prefix="/routes", tags=["Routes"])


@router.get("", response_model=list[RouteSummary])
async def list_routes(db: AsyncSession = Depends(get_db)) -> list[RouteSummary]:
    """List all bus routes."""
    routes = (
        await db.scalars(
            select(Route).options(selectinload(Route.route_stops)).order_by(Route.number.asc())
        )
    ).all()
    return [
        RouteSummary(
            id=r.id,
            number=r.number,
            name=r.name,
            color=r.color,
            start_stop_id=r.start_stop_id,
            end_stop_id=r.end_stop_id,
            stop_count=len(r.route_stops),
        )
        for r in routes
    ]


@router.get("/{route_id}", response_model=RouteDetail)
async def get_route(route_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> RouteDetail:
    """Get a route with its ordered stops."""
    route = await db.scalar(
        select(Route)
        .where(Route.id == route_id)
        .options(selectinload(Route.route_stops).selectinload(RouteStop.stop))
    )
    if route is None:
        raise AppError(
            code="ROUTE_NOT_FOUND",
            message="Bus route not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    ordered = sorted(route.route_stops, key=lambda rs: rs.sequence)
    stops = []
    for rs in ordered:
        lat, lng = rs.stop.location
        stops.append(
            RouteStopItem(
                stop_id=rs.stop.id,
                name=rs.stop.name,
                code=rs.stop.code,
                address=rs.stop.address,
                lat=lat,
                lng=lng,
                sequence=rs.sequence,
            )
        )

    return RouteDetail(
        id=route.id,
        number=route.number,
        name=route.name,
        color=route.color,
        start_stop_id=route.start_stop_id,
        end_stop_id=route.end_stop_id,
        stop_count=len(stops),
        stops=stops,
    )
