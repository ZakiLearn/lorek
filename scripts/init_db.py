"""Create all 5 LOREK tables and indexes in Neon PostgreSQL (idempotent)."""

from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import create_engine, inspect

from api.core.config import settings
from api.core.db import Base
import api.models.db_models  # noqa: F401  # ensure models are registered on Base.metadata


def main() -> None:
    url = settings.sqlalchemy_direct_url
    if not url:
        raise SystemExit("DATABASE_URL / DIRECT_URL belum diisi di .env")

    engine = create_engine(url, pool_pre_ping=True)
    Base.metadata.create_all(bind=engine)
    tables = sorted(inspect(engine).get_table_names())
    print(f"OK — tabel tersedia di Neon: {', '.join(tables)}")


if __name__ == "__main__":
    main()
