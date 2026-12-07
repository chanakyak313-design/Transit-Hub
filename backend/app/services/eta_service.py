import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.route import Route, RouteStop
from app.models.stop import Stop
from app.schemas.stop import ArrivalItem
from app.services.geo_utils import haversine_distance_m

MIN_SPEED_KMH = 10.0


@dataclass(frozen=True)
class EtaCalculation:
    distance_m: float
    eta_minutes: float
    estimated_arrival: datetime
    effective_speed_kmh: float


def calculate_route_eta(
    bus_lat: float,
    bus_lng: float,
    speed_kmh: float,
    current_segment_idx: int,
    segment_progress: float,
    ordered_stops: list[Stop],
    target_stop_id: uuid.UUID,
    now: datetime | None = None,
) -> EtaCalculation | None:
    """Compute route-polyline distance and ETA to target_stop_id.

    Returns None if the stop is not on the route or the bus has already passed it.
    """
    target_idx: int | None = None
    for idx, stop in enumerate(ordered_stops):
        if stop.id == target_stop_id:
            target_idx = idx
            break

    if target_idx is None:
        return None

    if target_idx < current_segment_idx or (
        target_idx == current_segment_idx and segment_progress > 0.0
    ):
        return None

    if target_idx == current_segment_idx and segment_progress == 0.0:
        distance_m = 0.0
    else:
        next_stop = ordered_stops[current_segment_idx + 1]
        next_lat, next_lng = next_stop.location
        distance_m = haversine_distance_m(bus_lat, bus_lng, next_lat, next_lng)

        for idx in range(current_segment_idx + 1, target_idx):
            s_a_lat, s_a_lng = ordered_stops[idx].location
            s_b_lat, s_b_lng = ordered_stops[idx + 1].location
            distance_m += haversine_distance_m(s_a_lat, s_a_lng, s_b_lat, s_b_lng)

    effective_speed = max(speed_kmh, MIN_SPEED_KMH)
    meters_per_minute = (effective_speed * 1000.0) / 60.0
    eta_minutes = round(distance_m / meters_per_minute, 1)
    ref_now = now or datetime.now(UTC)
    estimated_arrival = ref_now + timedelta(minutes=eta_minutes)

    return EtaCalculation(
        distance_m=round(distance_m, 1),
        eta_minutes=eta_minutes,
        estimated_arrival=estimated_arrival,
        effective_speed_kmh=effective_speed,
    )


async def get_arrivals_for_stop(session: AsyncSession, stop_id: uuid.UUID) -> list[ArrivalItem]:
    """Return sorted upcoming bus arrivals for a given stop."""
    route_ids_result = await session.scalars(
        select(RouteStop.route_id).where(RouteStop.stop_id == stop_id)
    )
    route_ids = list(set(route_ids_result.all()))
    if not route_ids:
        return []

    routes = (
        await session.scalars(
            select(Route)
            .where(Route.id.in_(route_ids))
            .options(
                selectinload(Route.route_stops).selectinload(RouteStop.stop),
                selectinload(Route.buses),
                selectinload(Route.end_stop),
            )
        )
    ).all()

    arrivals: list[ArrivalItem] = []
    now = datetime.now(UTC)

    for route in routes:
        ordered_stops = [rs.stop for rs in sorted(route.route_stops, key=lambda rs: rs.sequence)]
        destination = route.end_stop.name if route.end_stop else ordered_stops[-1].name

        for bus in route.buses:
            if bus.status != "active":
                continue
            bus_lat, bus_lng = bus.current_location
            eta = calculate_route_eta(
                bus_lat=bus_lat,
                bus_lng=bus_lng,
                speed_kmh=bus.speed_kmh,
                current_segment_idx=bus.current_segment_idx,
                segment_progress=bus.segment_progress,
                ordered_stops=ordered_stops,
                target_stop_id=stop_id,
                now=now,
            )
            if eta is None:
                continue

            arrivals.append(
                ArrivalItem(
                    bus_id=bus.id,
                    plate_number=bus.plate_number,
                    route_id=route.id,
                    route_number=route.number,
                    route_name=route.name,
                    route_color=route.color,
                    destination=destination,
                    eta_minutes=eta.eta_minutes,
                    estimated_arrival=eta.estimated_arrival,
                    distance_m=eta.distance_m,
                    speed_kmh=bus.speed_kmh,
                    status=bus.status,
                )
            )

    arrivals.sort(key=lambda item: item.eta_minutes)
    return arrivals
