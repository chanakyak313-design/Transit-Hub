import os
from collections.abc import AsyncGenerator

# Force test-safe settings before importing app modules
os.environ["DATABASE_URL"] = "sqlite+aiosqlite:///./test_transithub.db"
os.environ["SIMULATION_ENABLED"] = "false"
os.environ["JWT_SECRET_KEY"] = "test-secret-key-for-pytest-only"
os.environ["AUTH_RATE_LIMIT_MAX_REQUESTS"] = "25"

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.security import auth_rate_limiter
from app.db.base import Base
from app.db.seed import seed_database
from app.db.session import get_db
from app.main import app

TEST_DB_URL = "sqlite+aiosqlite:///./test_transithub.db"


@pytest_asyncio.fixture(scope="session")
async def test_engine():
    engine = create_async_engine(TEST_DB_URL, connect_args={"check_same_thread": False})
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
        await conn.run_sync(Base.metadata.create_all)

    session_factory = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)
    async with session_factory() as session:
        await seed_database(session)
        # Verify idempotency
        await seed_database(session)

    yield engine

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()
    if os.path.exists("./test_transithub.db"):
        os.remove("./test_transithub.db")


@pytest_asyncio.fixture
async def db_session(test_engine) -> AsyncGenerator[AsyncSession, None]:
    session_factory = async_sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False
    )
    async with session_factory() as session:
        yield session


@pytest_asyncio.fixture
async def client(test_engine) -> AsyncGenerator[AsyncClient, None]:
    auth_rate_limiter.reset()
    session_factory = async_sessionmaker(
        bind=test_engine, class_=AsyncSession, expire_on_commit=False
    )

    async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
        async with session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()
