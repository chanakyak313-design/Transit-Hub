import uuid
from datetime import datetime

from pydantic import BaseModel

from app.schemas.stop import ArrivalItem


class FavoriteItem(BaseModel):
    id: uuid.UUID
    stop_id: uuid.UUID
    stop_name: str
    stop_code: str
    stop_address: str
    lat: float
    lng: float
    created_at: datetime
    next_arrival: ArrivalItem | None = None
