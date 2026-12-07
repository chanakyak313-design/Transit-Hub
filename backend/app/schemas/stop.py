import uuid
from datetime import datetime

from pydantic import BaseModel


class RouteBadge(BaseModel):
    id: uuid.UUID
    number: str
    name: str
    color: str


class StopSummary(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    lat: float
    lng: float
    address: str
    created_at: datetime


class ArrivalItem(BaseModel):
    bus_id: uuid.UUID
    plate_number: str
    route_id: uuid.UUID
    route_number: str
    route_name: str
    route_color: str
    destination: str
    eta_minutes: float
    estimated_arrival: datetime
    distance_m: float
    speed_kmh: float
    status: str


class NearbyStopItem(StopSummary):
    distance_m: float
    walking_minutes: int
    routes: list[RouteBadge] = []
    next_arrivals: list[ArrivalItem] = []


class StopDetail(StopSummary):
    routes: list[RouteBadge] = []


class PaginatedStopsResponse(BaseModel):
    items: list[StopSummary]
    total: int
    page: int
    page_size: int
