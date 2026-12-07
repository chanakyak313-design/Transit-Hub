# TransitHub Project Summary

## Feature Checklist
- Auto-detected browser geolocation with Hyderabad fallback (`17.4239, 78.4483`)
- PostGIS `ST_DWithin` nearby stops discovery sorted by distance + walking time
- Real-time 3-second bus simulation along 3 Hyderabad routes (`10H`, `49M`, `218D`)
- WebSocket `/ws/buses` live telemetry with auto-reconnect and polling fallback
- Route-aware ETA calculation with 10 km/h speed floor and passed-stop exclusion
- Debounced stop search, stop detail countdowns, route timeline, and swipeable favorites
- JWT auth (15m access + 7d refresh) with silent refresh and rate limiting
- Light & Dark themes with glassmorphism surfaces and responsive mobile/tablet/desktop layouts

## API Endpoints (17 + Health + WebSocket)

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Liveness health check |
| `POST` | `/api/v1/auth/register` | No | Register user & issue JWT pair |
| `POST` | `/api/v1/auth/login` | No | Authenticate user & issue JWT pair |
| `POST` | `/api/v1/auth/refresh` | No | Refresh access & refresh tokens |
| `GET` | `/api/v1/auth/me` | Yes | Current user profile |
| `GET` | `/api/v1/stops` | No | Paginated list of stops |
| `GET` | `/api/v1/stops/{id}` | No | Stop details & serving routes |
| `GET` | `/api/v1/stops/nearby` | No | Nearby stops (`lat`, `lng`, `radius_m`) |
| `GET` | `/api/v1/stops/search` | No | Case-insensitive stop search (`q`) |
| `GET` | `/api/v1/stops/{id}/arrivals` | No | Live upcoming bus ETAs for stop |
| `GET` | `/api/v1/routes` | No | List all transit routes |
| `GET` | `/api/v1/routes/{id}` | No | Route details with ordered stops |
| `GET` | `/api/v1/buses` | No | List buses (optional `route_id`) |
| `GET` | `/api/v1/buses/{id}` | No | Single bus telemetry |
| `GET` | `/api/v1/buses/{id}/eta` | No | ETA for bus to reach `stop_id` |
| `GET` | `/api/v1/favorites` | Yes | List user's favorite stops |
| `POST` | `/api/v1/favorites/{stop_id}` | Yes | Bookmark a stop |
| `DELETE` | `/api/v1/favorites/{stop_id}` | Yes | Remove stop bookmark |
| `WS` | `/ws/buses` | No | Real-time 3-second bus position stream |

## Interview Talking Points

- **Geospatial Optimization**: Using `GEOGRAPHY(POINT, 4326)` with GiST indexes and `ST_DWithin` avoids full-table Haversine scans and computes spheroidal meter distances natively in PostgreSQL.
- **Real-Time Architecture**: Separating the 3-second `asyncio` simulation loop from request handlers and broadcasting via WebSockets keeps map markers smooth while degrading gracefully to HTTP polling.
- **Route-Aware ETA**: Summing remaining polyline segment distances rather than straight-line distance prevents misleading ETAs on curving urban routes, while a 10 km/h speed floor avoids infinity ETAs at traffic stops.
