# TransitHub

**TransitHub** is a production-quality, real-time bus stop discovery and live transit tracking web application built for Hyderabad. It combines geospatial PostGIS queries, an asyncio-driven bus telemetry simulator with WebSocket broadcasting, and a map-first React + TypeScript interface with glassmorphism surfaces and full light/dark theme support.

## Features

- **Geolocation & Nearby Discovery**: Auto-detects user coordinates (with Hyderabad central fallback) and queries nearby stops sorted by distance using PostGIS `ST_DWithin` and `ST_Distance`.
- **Live Bus Tracking**: 3-second `asyncio` simulation moves 6 buses along 3 Hyderabad routes (`10H`, `49M`, `218D`), broadcasting positions over WebSocket `/ws/buses` with automatic reconnect and polling fallback.
- **Smooth Map Markers**: Custom SVG bus and stop pins on Leaflet OpenStreetMap tiles, with `requestAnimationFrame` interpolation between telemetry updates.
- **Route-Aware ETAs**: Computes remaining polyline distance along ordered route stops, excludes buses that have already passed the stop, and applies a 10 km/h minimum speed floor.
- **Search, Favorites & Auth**: Debounced stop search, JWT authentication (15-min access + 7-day refresh tokens with silent refresh), bcrypt password hashing, and swipe-to-remove favorite stops.
- **Responsive & Accessible UI**: Draggable 3-snap-point bottom sheet on mobile, glassmorphic side panel on desktop, 44px+ touch targets, WCAG AA contrast, and Light/Dark themes.

## Quick Start (Docker)

```bash
cp .env.example .env
docker compose up --build
```

- **Frontend**: http://localhost:3000
- **Backend API & OpenAPI Docs**: http://localhost:8000/docs

## Tech Stack

| Layer | Technology |
| --- | --- |
| Backend | Python 3.11, FastAPI, SQLAlchemy 2.x (async), Alembic, Pydantic v2 |
| Database | PostgreSQL 15 + PostGIS (with SQLite local dev fallback) |
| Frontend | React 18, TypeScript (strict), Vite, Tailwind CSS, React Query, React Router |
| Mapping & UI | Leaflet, Framer Motion, Lucide React, Headless UI, Sonner |
| Auth | JWT (`python-jose`), `bcrypt` |
| Testing | `pytest` + `httpx` (backend), `Vitest` + React Testing Library (frontend) |
