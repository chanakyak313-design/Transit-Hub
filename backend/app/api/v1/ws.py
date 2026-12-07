from datetime import UTC, datetime

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.db.session import AsyncSessionLocal
from app.models.bus import Bus
from app.schemas.bus import BusResponse
from app.services.simulation import ws_manager

router = APIRouter(tags=["WebSocket"])


@router.websocket("/ws/buses")
async def websocket_buses(websocket: WebSocket) -> None:
    """Stream live bus positions every 3 seconds."""
    await ws_manager.connect(websocket)
    try:
        # Send initial snapshot immediately upon connect
        async with AsyncSessionLocal() as session:
            buses = (
                await session.scalars(
                    select(Bus).where(Bus.status == "active").options(selectinload(Bus.route))
                )
            ).all()
            snapshot = []
            for bus in buses:
                lat, lng = bus.current_location
                snapshot.append(
                    BusResponse(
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
                    ).model_dump(mode="json")
                )
        await websocket.send_json(
            {
                "type": "bus_positions",
                "timestamp": datetime.now(UTC).isoformat(),
                "buses": snapshot,
            }
        )

        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
    except Exception:
        ws_manager.disconnect(websocket)
