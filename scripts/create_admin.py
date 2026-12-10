"""Idempotent CLI to create or update the initial LOREK admin account in Neon."""

from __future__ import annotations

import argparse
from getpass import getpass
import os
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi_users.password import PasswordHelper
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from api.core.config import settings
from api.models.db_models import User


def main() -> None:
    parser = argparse.ArgumentParser(description="Buat/perbarui akun admin awal LOREK di Neon.")
    parser.add_argument("--email", required=True, help="Email admin (mis. admin@lorek.local)")
    args = parser.parse_args()

    password = os.environ.get("ADMIN_INITIAL_PASSWORD") or getpass("Password admin (min 8 char): ")
    if len(password) < 8:
        raise SystemExit("Password admin minimal 8 karakter.")

    hashed = PasswordHelper().hash(password)
    engine = create_engine(settings.sqlalchemy_direct_url, pool_pre_ping=True)
    with Session(engine) as db:
        existing = db.scalar(select(User).where(User.email == args.email.strip().lower()))
        if existing:
            existing.hashed_password = hashed
            existing.is_active = True
            existing.is_superuser = True
            existing.is_verified = True
            action = "diperbarui"
        else:
            db.add(
                User(
                    email=args.email.strip().lower(),
                    hashed_password=hashed,
                    is_active=True,
                    is_superuser=True,
                    is_verified=True,
                )
            )
            action = "dibuat"
        db.commit()
    print(f"OK — akun admin {args.email.strip().lower()} berhasil {action} di Neon.")


if __name__ == "__main__":
    main()
