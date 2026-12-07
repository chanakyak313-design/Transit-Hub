import uuid

from pydantic import BaseModel


class RouteStopItem(BaseModel):
    stop_id: uuid.UUID
    name: str
    code: str
    address: str
    lat: float
    lng: float
    sequence: int


class RouteSummary(BaseModel):
    id: uuid.UUID
    number: str
    name: str
    color: str
    start_stop_id: uuid.UUID
    end_stop_id: uuid.UUID
    stop_count: int = 0


class RouteDetail(RouteSummary):
    stops: list[RouteStopItem] = []
