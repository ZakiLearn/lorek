from collections.abc import Generator

from sqlalchemy import create_engine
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


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
