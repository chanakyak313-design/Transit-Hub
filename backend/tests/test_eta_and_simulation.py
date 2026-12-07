import uuid
from datetime import UTC, datetime

import pytest

from app.models.stop import Stop
from app.services.eta_service import MIN_SPEED_KMH, calculate_route_eta
from app.services.geo_utils import haversine_distance_m
from app.services.simulation import advance_bus_state, step_simulation_once


def _make_stop(name: str, code: str, lat: float, lng: float) -> Stop:
    return Stop(
        id=uuid.uuid4(),
        name=name,
        code=code,
        location=(lat, lng),
        address=f"{name} Road",
        created_at=datetime.now(UTC),
    )


def test_eta_for_upcoming_stop_uses_min_speed_floor() -> None:
    s1 = _make_stop("Stop 1", "S1", 17.4344, 78.5013)
    s2 = _make_stop("Stop 2", "S2", 17.4375, 78.4483)
    s3 = _make_stop("Stop 3", "S3", 17.4849, 78.4138)
    stops = [s1, s2, s3]

    # Bus is at Stop 1 with very low speed (2 km/h) -> floored to 10 km/h
    eta = calculate_route_eta(
        bus_lat=17.4344,
        bus_lng=78.5013,
        speed_kmh=2.0,
        current_segment_idx=0,
        segment_progress=0.1,
        ordered_stops=stops,
        target_stop_id=s3.id,
    )
    assert eta is not None
    assert eta.effective_speed_kmh == MIN_SPEED_KMH
    expected_dist = haversine_distance_m(17.4344, 78.5013, 17.4375, 78.4483) + haversine_distance_m(
        17.4375, 78.4483, 17.4849, 78.4138
    )
    assert abs(eta.distance_m - expected_dist) < 5.0
    assert eta.eta_minutes > 0


def test_eta_excludes_passed_stop() -> None:
    s1 = _make_stop("Stop 1", "S1", 17.4344, 78.5013)
    s2 = _make_stop("Stop 2", "S2", 17.4375, 78.4483)
    s3 = _make_stop("Stop 3", "S3", 17.4849, 78.4138)
    stops = [s1, s2, s3]

    # Bus is on segment 1 (between Stop 2 and Stop 3), so Stop 1 & Stop 2 are passed
    assert (
        calculate_route_eta(
            bus_lat=17.45,
            bus_lng=78.43,
            speed_kmh=30.0,
            current_segment_idx=1,
            segment_progress=0.2,
            ordered_stops=stops,
            target_stop_id=s1.id,
        )
        is None
    )
    assert (
        calculate_route_eta(
            bus_lat=17.45,
            bus_lng=78.43,
            speed_kmh=30.0,
            current_segment_idx=1,
            segment_progress=0.2,
            ordered_stops=stops,
            target_stop_id=s2.id,
        )
        is None
    )
    # Stop 3 is ahead
    assert (
        calculate_route_eta(
            bus_lat=17.45,
            bus_lng=78.43,
            speed_kmh=30.0,
            current_segment_idx=1,
            segment_progress=0.2,
            ordered_stops=stops,
            target_stop_id=s3.id,
        )
        is not None
    )


def test_eta_returns_none_for_stop_not_on_route() -> None:
    s1 = _make_stop("Stop 1", "S1", 17.4344, 78.5013)
    s2 = _make_stop("Stop 2", "S2", 17.4375, 78.4483)
    other = _make_stop("Other", "OT", 17.3616, 78.4747)

    assert (
        calculate_route_eta(
            bus_lat=17.4344,
            bus_lng=78.5013,
            speed_kmh=25.0,
            current_segment_idx=0,
            segment_progress=0.0,
            ordered_stops=[s1, s2],
            target_stop_id=other.id,
        )
        is None
    )


def test_advance_bus_state_loops_at_route_end() -> None:
    s1 = _make_stop("Stop 1", "S1", 17.4344, 78.5013)
    s2 = _make_stop("Stop 2", "S2", 17.4350, 78.5015)
    s3 = _make_stop("Stop 3", "S3", 17.4360, 78.5020)
    stops = [s1, s2, s3]

    seg_idx, progress, lat, lng, heading, speed = advance_bus_state(
        ordered_stops=stops,
        current_segment_idx=1,
        segment_progress=0.99,
        speed_kmh=30.0,
        interval_seconds=3.0,
    )
    assert seg_idx == 0
    assert 0.0 <= progress <= 1.0
    assert 20.0 <= speed <= 40.0
    assert 0.0 <= heading < 360.0
    assert 17.43 <= lat <= 17.44


@pytest.mark.asyncio
async def test_step_simulation_once_updates_buses(db_session) -> None:
    snapshots = await step_simulation_once(db_session, interval_seconds=3.0)
    assert len(snapshots) == 14
    for snap in snapshots:
        assert 20.0 <= snap["speed_kmh"] <= 40.0
        assert snap["status"] == "active"


@pytest.mark.asyncio
async def test_ws_manager_broadcast_and_disconnect() -> None:
    from app.services.simulation import ConnectionManager

    class DummyWS:
        def __init__(self, fail: bool = False) -> None:
            self.accepted = False
            self.sent: list[str] = []
            self.fail = fail

        async def accept(self) -> None:
            self.accepted = True

        async def send_text(self, text: str) -> None:
            if self.fail:
                raise RuntimeError("socket closed")
            self.sent.append(text)

    mgr = ConnectionManager()
    good = DummyWS()
    bad = DummyWS(fail=True)
    await mgr.connect(good)  # type: ignore[arg-type]
    await mgr.connect(bad)  # type: ignore[arg-type]
    assert good.accepted and bad.accepted

    await mgr.broadcast({"type": "bus_positions", "buses": []})
    assert len(good.sent) == 1
    mgr.disconnect(good)  # type: ignore[arg-type]
    await mgr.broadcast({"type": "bus_positions", "buses": []})
    assert len(good.sent) == 1


@pytest.mark.asyncio
async def test_get_arrivals_for_stop_integration(db_session) -> None:
    from sqlalchemy import select

    from app.models.stop import Stop
    from app.services.eta_service import get_arrivals_for_stop

    gachibowli = await db_session.scalar(select(Stop).where(Stop.code == "GCB-04"))
    assert gachibowli is not None
    arrivals = await get_arrivals_for_stop(db_session, gachibowli.id)
    assert len(arrivals) >= 1
    assert all(a.eta_minutes >= 0 for a in arrivals)
