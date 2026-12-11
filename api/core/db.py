from collections.abc import AsyncGenerator, Generator

from sqlalchemy import create_engine
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from api.core.config import settings


class Base(DeclarativeBase):
    pass


_db_url = settings.sqlalchemy_database_url or "sqlite:///:memory:"
_engine_kwargs = {"pool_pre_ping": True}
if not _db_url.startswith("sqlite"):
    _engine_kwargs.update({"pool_size": 5, "max_overflow": 5})

engine = create_engine(_db_url, **_engine_kwargs)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

# Async engine (reuses psycopg v3 driver natively for fastapi-users; no extra driver needed)
_async_url = settings.sqlalchemy_database_url or "postgresql+psycopg://localhost/unused"
async_engine = create_async_engine(_async_url, pool_pre_ping=True, pool_size=5, max_overflow=5)
AsyncSessionLocal = async_sessionmaker(bind=async_engine, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


async def get_async_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session
