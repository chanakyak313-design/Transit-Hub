from typing import Any

from geoalchemy2 import Geography
from geoalchemy2.elements import WKBElement, WKTElement
from geoalchemy2.shape import to_shape
from shapely import wkb
from sqlalchemy import String
from sqlalchemy.engine import Dialect
from sqlalchemy.types import TypeDecorator


class GeoPointType(TypeDecorator[tuple[float, float]]):
    """Stores (lat, lng) as PostGIS GEOGRAPHY(POINT, 4326) on PostgreSQL and WKT on SQLite."""

    impl = String(64)
    cache_ok = True

    def load_dialect_impl(self, dialect: Dialect) -> Any:
        if dialect.name == "postgresql":
            return dialect.type_descriptor(
                Geography(geometry_type="POINT", srid=4326, spatial_index=True)
            )
        return dialect.type_descriptor(String(64))

    def process_bind_param(self, value: tuple[float, float] | None, dialect: Dialect) -> str | None:
        if value is None:
            return None
        lat, lng = value
        if dialect.name == "postgresql":
            return f"SRID=4326;POINT({lng} {lat})"
        return f"POINT({lng} {lat})"

    def process_result_value(self, value: Any, dialect: Dialect) -> tuple[float, float] | None:
        if value is None:
            return None
        if isinstance(value, WKBElement | WKTElement):
            pt = to_shape(value)
            return (float(pt.y), float(pt.x))
        if isinstance(value, str):
            text = value.strip()
            if text.startswith("POINT(") and text.endswith(")"):
                coords = text[6:-1].strip().split()
                return (float(coords[1]), float(coords[0]))
            pt = wkb.loads(bytes.fromhex(text))
            return (float(pt.y), float(pt.x))
        return None
