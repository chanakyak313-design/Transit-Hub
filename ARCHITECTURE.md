# TransitHub Architecture

## System Diagram

```mermaid
flowchart LR
    U[Browser / Mobile PWA] -->|HTTP REST /api/v1| FE[Nginx / Vite React 18]
    U -->|WebSocket /ws/buses| BE[FastAPI + Uvicorn]
    FE -->|API Requests| BE
    BE -->|Async SQLAlchemy 2.x| DB[(PostgreSQL 15 + PostGIS)]
    SIM[Asyncio 3s Bus Simulator] -->|Update Bus Coords| DB
    SIM -->|Broadcast Telemetry| WS[WebSocket ConnectionManager]
    WS -->|Push Positions| U
```

## Database Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ FAVORITES : saves
    STOPS ||--o{ FAVORITES : bookmarked_in
    STOPS ||--o{ ROUTE_STOPS : included_in
    ROUTES ||--o{ ROUTE_STOPS : contains
    ROUTES ||--o{ BUSES : operates

    USERS {
        uuid id PK
        string email UK
        string password_hash
        string name
        timestamptz created_at
    }
    STOPS {
        uuid id PK
        string name
        string code UK
        geography location
        string address
        timestamptz created_at
    }
    ROUTES {
        uuid id PK
        string number UK
        string name
        uuid start_stop_id FK
        uuid end_stop_id FK
        string color
    }
    ROUTE_STOPS {
        uuid id PK
        uuid route_id FK
        uuid stop_id FK
        int sequence
    }
    BUSES {
        uuid id PK
        string plate_number UK
        uuid route_id FK
        geography current_location
        float heading
        float speed_kmh
        string status
        int current_segment_idx
        float segment_progress
        timestamptz updated_at
    }
    FAVORITES {
        uuid id PK
        uuid user_id FK
        uuid stop_id FK
        timestamptz created_at
    }
```

## Real-Time Simulation & WebSocket Design

1. **Startup**: FastAPI lifespan initializes the schema, idempotently seeds 8 Hyderabad stops, 3 routes, and 6 active buses, and launches `simulation_loop()` as a background `asyncio.Task`.
2. **3-Second Tick**: Every 3 seconds, `step_simulation_once()` advances each active bus along its ordered `route_stops` polyline at 20–40 km/h, computes compass bearing, loops back to segment 0 at the route terminus, and commits updated positions.
3. **Broadcast & Fallback**: `ConnectionManager.broadcast()` pushes the full bus snapshot to all connected `/ws/buses` clients. On the frontend, `useBusWebSocket()` automatically reconnects on drop and falls back to 3-second React Query polling while disconnected.

## Key Design Decisions

- **PostGIS `GEOGRAPHY(POINT, 4326)` + GiST Indexes**: Accurately models earth-surface distances in meters via `ST_DWithin` and `ST_Distance` without manual projection math.
- **Dual-Dialect `GeoPointType`**: Custom SQLAlchemy `TypeDecorator` stores `GEOGRAPHY(POINT, 4326)` on PostgreSQL and WKT `POINT(lng lat)` on SQLite, enabling fast zero-dependency unit/integration testing without sacrificing production PostGIS fidelity.
- **Smooth Marker Interpolation**: Instead of snapping Leaflet markers every 3 seconds, `TransitMap.tsx` interpolates coordinates over 1200ms via `requestAnimationFrame` with cubic ease-out.
