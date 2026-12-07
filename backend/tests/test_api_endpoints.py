import uuid

import pytest
from httpx import AsyncClient

from app.core.config import get_settings
from app.core.security import auth_rate_limiter


@pytest.mark.asyncio
async def test_health(client: AsyncClient) -> None:
    res = await client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


@pytest.mark.asyncio
async def test_auth_flow_and_failures(client: AsyncClient) -> None:
    # Short password rejected
    bad_reg = await client.post(
        "/api/v1/auth/register",
        json={"email": "short@example.com", "password": "123", "name": "Short"},
    )
    assert bad_reg.status_code == 422
    assert bad_reg.json()["error"]["code"] == "VALIDATION_ERROR"

    # Register valid user
    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": "rider@hyderabad.in", "password": "StrongPassword123", "name": "Aarav"},
    )
    assert reg.status_code == 201
    data = reg.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["email"] == "rider@hyderabad.in"

    # Duplicate email returns 409
    dup = await client.post(
        "/api/v1/auth/register",
        json={"email": "rider@hyderabad.in", "password": "StrongPassword123", "name": "Aarav"},
    )
    assert dup.status_code == 409
    assert dup.json()["error"]["code"] == "EMAIL_ALREADY_EXISTS"

    # Wrong password returns 401
    bad_login = await client.post(
        "/api/v1/auth/login",
        json={"email": "rider@hyderabad.in", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401
    assert bad_login.json()["error"]["code"] == "INVALID_CREDENTIALS"

    # Valid login
    login = await client.post(
        "/api/v1/auth/login",
        json={"email": "rider@hyderabad.in", "password": "StrongPassword123"},
    )
    assert login.status_code == 200
    tokens = login.json()

    # /auth/me without token -> 401
    unauth = await client.get("/api/v1/auth/me")
    assert unauth.status_code == 401

    # /auth/me with access token -> 200
    me = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {tokens['access_token']}"},
    )
    assert me.status_code == 200
    assert me.json()["name"] == "Aarav"

    # /auth/refresh with valid refresh token -> 200
    refreshed = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["refresh_token"]},
    )
    assert refreshed.status_code == 200
    assert "access_token" in refreshed.json()

    # /auth/refresh with access token (wrong type) -> 401
    bad_refresh = await client.post(
        "/api/v1/auth/refresh",
        json={"refresh_token": tokens["access_token"]},
    )
    assert bad_refresh.status_code == 401


@pytest.mark.asyncio
async def test_stops_routes_buses_and_geospatial_queries(client: AsyncClient) -> None:
    # 1. Paginated stops
    stops_res = await client.get("/api/v1/stops?page=1&page_size=5")
    assert stops_res.status_code == 200
    stops_data = stops_res.json()
    assert stops_data["total"] == 26
    assert len(stops_data["items"]) == 5

    # 2. Search stops (case-insensitive)
    search_res = await client.get("/api/v1/stops/search?q=ameer")
    assert search_res.status_code == 200
    search_items = search_res.json()
    assert len(search_items) == 1
    ameerpet = search_items[0]
    assert ameerpet["code"] == "AMP-02"

    # 3. Nearby stops sorted by distance from Ameerpet
    nearby_res = await client.get(
        f"/api/v1/stops/nearby?lat={ameerpet['lat']}&lng={ameerpet['lng']}&radius_m=8000"
    )
    assert nearby_res.status_code == 200
    nearby = nearby_res.json()
    assert len(nearby) >= 2
    assert nearby[0]["code"] == "AMP-02"
    assert nearby[0]["distance_m"] < 50.0
    distances = [s["distance_m"] for s in nearby]
    assert distances == sorted(distances)

    # 4. Stop detail & 404
    detail_res = await client.get(f"/api/v1/stops/{ameerpet['id']}")
    assert detail_res.status_code == 200
    assert len(detail_res.json()["routes"]) >= 1

    not_found_stop = await client.get(f"/api/v1/stops/{uuid.uuid4()}")
    assert not_found_stop.status_code == 404

    # 5. Stop arrivals
    arrivals_res = await client.get(f"/api/v1/stops/{ameerpet['id']}/arrivals")
    assert arrivals_res.status_code == 200
    arrivals = arrivals_res.json()
    assert isinstance(arrivals, list)
    if len(arrivals) > 1:
        etas = [a["eta_minutes"] for a in arrivals]
        assert etas == sorted(etas)

    # 6. Routes list & detail
    routes_res = await client.get("/api/v1/routes")
    assert routes_res.status_code == 200
    routes = routes_res.json()
    assert len(routes) == 7

    route_id = routes[0]["id"]
    route_detail = await client.get(f"/api/v1/routes/{route_id}")
    assert route_detail.status_code == 200
    stops_on_route = route_detail.json()["stops"]
    assert len(stops_on_route) >= 5
    assert [s["sequence"] for s in stops_on_route] == list(range(len(stops_on_route)))

    # 7. Buses list, filter, detail, ETA
    buses_res = await client.get(f"/api/v1/buses?route_id={route_id}")
    assert buses_res.status_code == 200
    buses = buses_res.json()
    assert len(buses) == 2

    bus_id = buses[0]["id"]
    bus_detail = await client.get(f"/api/v1/buses/{bus_id}")
    assert bus_detail.status_code == 200

    last_stop_id = stops_on_route[-1]["stop_id"]
    bus_eta = await client.get(f"/api/v1/buses/{bus_id}/eta?stop_id={last_stop_id}")
    assert bus_eta.status_code == 200
    assert bus_eta.json()["eta_minutes"] >= 0


@pytest.mark.asyncio
async def test_favorites_crud(client: AsyncClient) -> None:
    # Unauthenticated -> 401
    unauth = await client.get("/api/v1/favorites")
    assert unauth.status_code == 401

    reg = await client.post(
        "/api/v1/auth/register",
        json={"email": "favuser@hyderabad.in", "password": "Password1234", "name": "Diya"},
    )
    token = reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    stops_res = await client.get("/api/v1/stops")
    stop_id = stops_res.json()["items"][0]["id"]

    # Add favorite
    add_res = await client.post(f"/api/v1/favorites/{stop_id}", headers=headers)
    assert add_res.status_code == 201
    assert add_res.json()["stop_id"] == stop_id

    # List favorites
    list_res = await client.get("/api/v1/favorites", headers=headers)
    assert list_res.status_code == 200
    assert len(list_res.json()) == 1

    # Delete favorite
    del_res = await client.delete(f"/api/v1/favorites/{stop_id}", headers=headers)
    assert del_res.status_code == 204

    # Delete again -> 404
    del_missing = await client.delete(f"/api/v1/favorites/{stop_id}", headers=headers)
    assert del_missing.status_code == 404


@pytest.mark.asyncio
async def test_auth_rate_limiting(client: AsyncClient) -> None:
    auth_rate_limiter.reset()
    limit = get_settings().AUTH_RATE_LIMIT_MAX_REQUESTS
    for _ in range(limit):
        await client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "wrong"},
        )
    limited = await client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "wrong"},
    )
    assert limited.status_code == 429
    assert limited.json()["error"]["code"] == "RATE_LIMITED"
    auth_rate_limiter.reset()
