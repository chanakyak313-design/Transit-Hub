import asyncio
import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_router
from app.api.v1.ws import router as ws_router
from app.core.config import get_settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import setup_logging
from app.db.base import Base
from app.db.seed import seed_database
from app.db.session import AsyncSessionLocal, engine
from app.services.simulation import simulation_loop, stop_simulation_task

settings = get_settings()
setup_logging(settings.LOG_LEVEL)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Initialize DB schema (for SQLite dev), seed Hyderabad data, and run bus simulation."""
    if settings.DATABASE_URL.startswith("sqlite"):
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        await seed_database(session)

    sim_task: asyncio.Task[None] | None = None
    if settings.SIMULATION_ENABLED:
        sim_task = asyncio.create_task(simulation_loop())

    logger.info("TransitHub backend started (environment=%s)", settings.ENVIRONMENT)
    try:
        yield
    finally:
        await stop_simulation_task(sim_task)
        await engine.dispose()
        logger.info("TransitHub backend shut down.")


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Real-time bus stop discovery and live transit tracking API",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)
app.include_router(api_router)
app.include_router(ws_router)


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    """Liveness health check endpoint."""
    return {"status": "ok", "service": settings.APP_NAME}
