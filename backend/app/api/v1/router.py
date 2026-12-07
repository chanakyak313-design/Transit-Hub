from fastapi import APIRouter

from app.api.v1 import auth, buses, favorites, routes, stops

api_router = APIRouter(prefix="/api/v1")
api_router.include_router(auth.router)
api_router.include_router(stops.router)
api_router.include_router(routes.router)
api_router.include_router(buses.router)
api_router.include_router(favorites.router)
