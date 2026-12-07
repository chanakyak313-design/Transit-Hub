import uuid

from geoalchemy2.functions import ST_Distance, ST_DWithin, ST_GeogFromText
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.route import RouteStop
from app.models.stop import Stop
from app.schemas.stop import NearbyStopItem, RouteBadge, StopSummary
from app.services.eta_service import get_arrivals_for_stop
from app.services.geo_utils import haversine_distance_m

WALKING_SPEED_M_PER_MIN = 80.0


def stop_to_summary(stop: Stop) -> StopSummary:
    lat, lng = stop.location
    return StopSummary(
        id=stop.id,
        name=stop.name,
        code=stop.code,
        lat=lat,
        lng=lng,
        address=stop.address,
        created_at=stop.created_at,
    )


async def get_stops_paginated(
    session: AsyncSession, page: int, page_size: int
) -> tuple[list[StopSummary], int]:
    """Return paginated stops and total count."""
    total = await session.scalar(select(func.count(Stop.id))) or 0
    offset = (page - 1) * page_size
    stops = (
        await session.scalars(
            select(Stop).order_by(Stop.name.asc()).offset(offset).limit(page_size)
        )
    ).all()
    return [stop_to_summary(s) for s in stops], int(total)


async def get_nearby_stops(
    session: AsyncSession, lat: float, lng: float, radius_m: float
) -> list[NearbyStopItem]:
    """Find stops within radius_m sorted by distance (PostGIS ST_DWithin on PostgreSQL)."""
    dialect_name = session.bind.dialect.name if session.bind else "sqlite"

    stop_distances: list[tuple[Stop, float]] = []

    if dialect_name == "postgresql":
        origin = ST_GeogFromText(f"SRID=4326;POINT({lng} {lat})")
        dist_expr = ST_Distance(Stop.location, origin).label("distance_m")
        stmt = (
            select(Stop, dist_expr)
            .where(ST_DWithin(Stop.location, origin, radius_m))
            .options(selectinload(Stop.route_stops).selectinload(RouteStop.route))
            .order_by(dist_expr.asc())
        )
        rows = (await session.execute(stmt)).all()
        for stop, dist in rows:
            stop_distances.append((stop, float(dist)))
    else:
        stops = (
            await session.scalars(
                select(Stop).options(selectinload(Stop.route_stops).selectinload(RouteStop.route))
            )
        ).all()
        for stop in stops:
            s_lat, s_lng = stop.location
            dist = haversine_distance_m(lat, lng, s_lat, s_lng)
            if dist <= radius_m:
                stop_distances.append((stop, dist))
        stop_distances.sort(key=lambda pair: pair[1])

    results: list[NearbyStopItem] = []
    for stop, dist_m in stop_distances:
        s_lat, s_lng = stop.location
        seen_routes: dict[uuid.UUID, RouteBadge] = {}
        for rs in stop.route_stops:
            if rs.route and rs.route.id not in seen_routes:
                seen_routes[rs.route.id] = RouteBadge(
                    id=rs.route.id,
                    number=rs.route.number,
                    name=rs.route.name,
                    color=rs.route.color,
                )

        arrivals = await get_arrivals_for_stop(session, stop.id)
        walking_min = max(1, round(dist_m / WALKING_SPEED_M_PER_MIN))

        results.append(
            NearbyStopItem(
                id=stop.id,
                name=stop.name,
                code=stop.code,
                lat=s_lat,
                lng=s_lng,
                address=stop.address,
                created_at=stop.created_at,
                distance_m=round(dist_m, 1),
                walking_minutes=walking_min,
                routes=list(seen_routes.values()),
                next_arrivals=arrivals[:3],
            )
        )

    return results


async def search_stops(session: AsyncSession, query: str) -> list[StopSummary]:
    """Case-insensitive search across stop name, code, and address."""
    pattern = f"%{query.strip()}%"
    stops = (
        await session.scalars(
            select(Stop)
            .where(
                or_(
                    Stop.name.ilike(pattern),
                    Stop.code.ilike(pattern),
                    Stop.address.ilike(pattern),
                )
            )
            .order_by(Stop.name.asc())
            .limit(25)
        )
    ).all()
    return [stop_to_summary(s) for s in stops]
