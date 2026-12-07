import uuid
from datetime import datetime

from pydantic import BaseModel


class BusResponse(BaseModel):
    id: uuid.UUID
    plate_number: str
    route_id: uuid.UUID
    route_number: str
    route_name: str
    route_color: str
    lat: float
    lng: float
    heading: float
    speed_kmh: float
    status: str
    current_segment_idx: int
    segment_progress: float
    updated_at: datetime


class BusEtaResponse(BaseModel):
    bus_id: uuid.UUID
    plate_number: str
    stop_id: uuid.UUID
    stop_name: str
    route_id: uuid.UUID
    route_number: str
    eta_minutes: float
    estimated_arrival: datetime
    distance_m: float
    speed_kmh: float
