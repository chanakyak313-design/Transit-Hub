"""Initial PostGIS schema for TransitHub

Revision ID: 0001_initial_postgis
Revises:
Create Date: 2026-12-06 00:00:00.000000
"""

from typing import Sequence, Union

from alembic import op
import geoalchemy2
import sqlalchemy as sa

revision: str = "0001_initial_postgis"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.create_table(
        "stops",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("code", sa.String(length=32), nullable=False),
        sa.Column(
            "location",
            geoalchemy2.types.Geography(geometry_type="POINT", srid=4326, spatial_index=False),
            nullable=False,
        ),
        sa.Column("address", sa.String(length=255), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_stops_name", "stops", ["name"])
    op.create_index("ix_stops_code", "stops", ["code"], unique=True)
    op.execute("CREATE INDEX idx_stops_location_gist ON stops USING GIST (location)")

    op.create_table(
        "routes",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("number", sa.String(length=24), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("start_stop_id", sa.Uuid(), sa.ForeignKey("stops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("end_stop_id", sa.Uuid(), sa.ForeignKey("stops.id", ondelete="RESTRICT"), nullable=False),
        sa.Column("color", sa.String(length=16), nullable=False),
    )
    op.create_index("ix_routes_number", "routes", ["number"], unique=True)
    op.create_index("ix_routes_start_stop_id", "routes", ["start_stop_id"])
    op.create_index("ix_routes_end_stop_id", "routes", ["end_stop_id"])

    op.create_table(
        "route_stops",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("route_id", sa.Uuid(), sa.ForeignKey("routes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("stop_id", sa.Uuid(), sa.ForeignKey("stops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sequence", sa.Integer(), nullable=False),
        sa.UniqueConstraint("route_id", "sequence", name="uq_route_stops_route_seq"),
    )
    op.create_index("ix_route_stops_route_id", "route_stops", ["route_id"])
    op.create_index("ix_route_stops_stop_id", "route_stops", ["stop_id"])

    op.create_table(
        "buses",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("plate_number", sa.String(length=32), nullable=False),
        sa.Column("route_id", sa.Uuid(), sa.ForeignKey("routes.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "current_location",
            geoalchemy2.types.Geography(geometry_type="POINT", srid=4326, spatial_index=False),
            nullable=False,
        ),
        sa.Column("heading", sa.Float(), nullable=False),
        sa.Column("speed_kmh", sa.Float(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("current_segment_idx", sa.Integer(), nullable=False),
        sa.Column("segment_progress", sa.Float(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_buses_plate_number", "buses", ["plate_number"], unique=True)
    op.create_index("ix_buses_route_id", "buses", ["route_id"])
    op.create_index("ix_buses_status", "buses", ["status"])
    op.execute("CREATE INDEX idx_buses_location_gist ON buses USING GIST (current_location)")

    op.create_table(
        "favorites",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("stop_id", sa.Uuid(), sa.ForeignKey("stops.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "stop_id", name="uq_favorites_user_stop"),
    )
    op.create_index("ix_favorites_user_id", "favorites", ["user_id"])
    op.create_index("ix_favorites_stop_id", "favorites", ["stop_id"])


def downgrade() -> None:
    op.drop_table("favorites")
    op.drop_table("buses")
    op.drop_table("route_stops")
    op.drop_table("routes")
    op.drop_table("stops")
    op.drop_table("users")
