import asyncio
import contextlib
import json
import logging
import random
from datetime import UTC, datetime

from fastapi import WebSocket
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.db.session import AsyncSessionLocal
from app.models.bus import Bus
from app.models.route import Route, RouteStop
from app.models.stop import Stop
from app.schemas.bus import BusResponse
from app.services.geo_utils import calculate_bearing, haversine_distance_m, interpolate_coords

logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manages active WebSocket clients for live bus telemetry."""

    def __init__(self) -> None:
        self._connections: set[WebSocket] = set()

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.add(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        self._connections.discard(websocket)

    async def broadcast(self, payload: dict) -> None:
        if not self._connections:
            return
        message = json.dumps(payload)
        dead: list[WebSocket] = []
        for ws in list(self._connections):
            try:
                await ws.send_text(message)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self._connections.discard(ws)


ws_manager = ConnectionManager()


def advance_bus_state(
    ordered_stops: list[Stop],
    current_segment_idx: int,
    segment_progress: float,
    speed_kmh: float,
    interval_seconds: float,
) -> tuple[int, float, float, float, float, float]:
    """Advance a bus along its ordered stop polyline over interval_seconds.

    Returns (new_seg_idx, new_progress, new_lat, new_lng, new_heading, new_speed_kmh).
    """
    num_segments = len(ordered_stops) - 1
    if num_segments <= 0:
        lat, lng = ordered_stops[0].location
        return (0, 0.0, lat, lng, 0.0, speed_kmh)

    # Gentle realistic speed variation within 20-40 km/h
    jitter = random.uniform(-2.0, 2.0)
    new_speed = max(20.0, min(40.0, speed_kmh + jitter))
    distance_step_m = (new_speed * 1000.0 / 3600.0) * interval_seconds

    seg_idx = current_segment_idx % num_segments
    progress = max(0.0, min(1.0, segment_progress))

    remaining_m = distance_step_m
    while remaining_m > 0:
        s1_lat, s1_lng = ordered_stops[seg_idx].location
        s2_lat, s2_lng = ordered_stops[seg_idx + 1].location
        seg_len_m = max(haversine_distance_m(s1_lat, s1_lng, s2_lat, s2_lng), 1.0)
        dist_left_in_seg = (1.0 - progress) * seg_len_m

        if remaining_m < dist_left_in_seg:
            progress += remaining_m / seg_len_m
            remaining_m = 0.0
        else:
            remaining_m -= dist_left_in_seg
            seg_idx = (seg_idx + 1) % num_segments
            progress = 0.0

    s1_lat, s1_lng = ordered_stops[seg_idx].location
    s2_lat, s2_lng = ordered_stops[seg_idx + 1].location
    new_lat, new_lng = interpolate_coords(s1_lat, s1_lng, s2_lat, s2_lng, progress)
    new_heading = calculate_bearing(s1_lat, s1_lng, s2_lat, s2_lng)

    return (seg_idx, progress, new_lat, new_lng, new_heading, round(new_speed, 1))


async def step_simulation_once(session: AsyncSession, interval_seconds: float) -> list[dict]:
    """Advance all active buses in the database and return serialized snapshots."""
    buses = (
        await session.scalars(
            select(Bus)
            .where(Bus.status == "active")
            .options(
                selectinload(Bus.route).selectinload(Route.route_stops).selectinload(RouteStop.stop)
            )
        )
    ).all()

    now = datetime.now(UTC)
    snapshots: list[dict] = []

    for bus in buses:
        if not bus.route or not bus.route.route_stops:
            continue
        ordered_stops = [
            rs.stop for rs in sorted(bus.route.route_stops, key=lambda rs: rs.sequence)
        ]
        if len(ordered_stops) < 2:
            continue

        seg_idx, progress, lat, lng, heading, speed = advance_bus_state(
            ordered_stops=ordered_stops,
            current_segment_idx=bus.current_segment_idx,
            segment_progress=bus.segment_progress,
            speed_kmh=bus.speed_kmh,
            interval_seconds=interval_seconds,
        )
        bus.current_segment_idx = seg_idx
        bus.segment_progress = progress
        bus.current_location = (lat, lng)
        bus.heading = heading
        bus.speed_kmh = speed
        bus.updated_at = now

        snapshots.append(
            BusResponse(
                id=bus.id,
                plate_number=bus.plate_number,
                route_id=bus.route.id,
                route_number=bus.route.number,
                route_name=bus.route.name,
                route_color=bus.route.color,
                lat=lat,
                lng=lng,
                heading=heading,
                speed_kmh=speed,
                status=bus.status,
                current_segment_idx=seg_idx,
                segment_progress=progress,
                updated_at=now,
            ).model_dump(mode="json")
        )

    await session.commit()
    return snapshots


async def simulation_loop() -> None:
    """Background asyncio task updating bus positions every SIMULATION_INTERVAL_SECONDS."""
    settings = get_settings()
    interval = settings.SIMULATION_INTERVAL_SECONDS
    logger.info("Starting bus simulation loop (interval=%.1fs)", interval)

    while True:
        try:
            await asyncio.sleep(interval)
            async with AsyncSessionLocal() as session:
                snapshots = await step_simulation_once(session, interval)
            await ws_manager.broadcast(
                {
                    "type": "bus_positions",
                    "timestamp": datetime.now(UTC).isoformat(),
                    "buses": snapshots,
                }
            )
        except asyncio.CancelledError:
            logger.info("Bus simulation loop cancelled.")
            raise
        except Exception:
            logger.exception("Error in bus simulation loop")
            await asyncio.sleep(interval)


async def stop_simulation_task(task: asyncio.Task[None] | None) -> None:
    if task is not None and not task.done():
        task.cancel()
        with contextlib.suppress(asyncio.CancelledError):
            await task
