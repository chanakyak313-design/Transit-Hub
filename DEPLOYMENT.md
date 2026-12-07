# TransitHub Deployment Guide

## Production Environment Hardening

1. **Secrets**: Generate a cryptographically random 256-bit `JWT_SECRET_KEY` (`openssl rand -hex 32`) and never commit `.env` to version control.
2. **CORS**: Set `CORS_ORIGINS` strictly to your production domain(s) (e.g., `https://transithub.example.com`).
3. **Database**: Use managed PostgreSQL 15+ with PostGIS enabled (`CREATE EXTENSION IF NOT EXISTS postgis;`) and SSL/TLS enforced (`?ssl=require`).
4. **Rate Limiting**: For multi-worker deployments, back `SlidingWindowRateLimiter` with Redis so auth rate limits are shared across all Uvicorn/Gunicorn workers.

## Reverse Proxy & HTTPS (Nginx / Caddy)

Terminate TLS at your reverse proxy and forward both HTTP and WebSocket upgrade headers to the backend:

```nginx
location /api/ {
    proxy_pass http://backend:8000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}

location /ws/ {
    proxy_pass http://backend:8000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

## Scaling Considerations

- **WebSocket Fan-out**: If scaling the backend beyond 1 worker/replica, move simulation publishing to a dedicated worker and fan out via Redis Pub/Sub to all FastAPI WebSocket instances.
- **Geospatial Queries**: GiST indexes (`idx_stops_location_gist`, `idx_buses_location_gist`) ensure `ST_DWithin` scales sub-linearly as stop counts grow.
