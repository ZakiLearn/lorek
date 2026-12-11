"""Idempotent seed script for villages and evacuation_points into Neon PostgreSQL."""

from __future__ import annotations

import csv
import json
from pathlib import Path
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from sqlalchemy import create_engine, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from api.core.config import settings
from api.models.db_models import EvacuationPoint, Village
from api.services.geo import haversine_km

DATA_DIR = ROOT / "data"
VILLAGES_GEOJSON = DATA_DIR / "desa_jateng_diy.geojson"
EVAC_CSVS = [
    DATA_DIR / "titik_evakuasi_osm.csv",
    DATA_DIR / "titik_evakuasi_magelang.csv",
    DATA_DIR / "titik_evakuasi_bpbd.csv",
]
UUID_NAMESPACE = uuid.UUID("7f3b5f40-4d3d-4c8b-9f91-12e52b63f001")


def _seed_villages(db: Session) -> int:
    if not VILLAGES_GEOJSON.exists():
        print(f"Skip villages: {VILLAGES_GEOJSON} belum ada.")
        return 0

    data = json.loads(VILLAGES_GEOJSON.read_text(encoding="utf-8"))
    features = data.get("features", [])
    rows = []
    for feat in features:
        props = feat.get("properties") or {}
        if not props.get("kode") or not props.get("nama"):
            continue
        rows.append(
            {
                "kode": str(props["kode"]),
                "nama": str(props["nama"]),
                "kecamatan": str(props.get("kecamatan") or "Tidak tercatat"),
                "kabupaten": str(props.get("kabupaten") or "Tidak tercatat"),
                "provinsi": str(props.get("provinsi") or "Jawa Tengah"),
                "centroid_lat": float(props["centroid_lat"]),
                "centroid_lon": float(props["centroid_lon"]),
            }
        )

    batch_size = 500
    for i in range(0, len(rows), batch_size):
        batch = rows[i : i + batch_size]
        stmt = pg_insert(Village).values(batch)
        stmt = stmt.on_conflict_do_update(
            index_elements=[Village.kode],
            set_={
                "nama": stmt.excluded.nama,
                "kecamatan": stmt.excluded.kecamatan,
                "kabupaten": stmt.excluded.kabupaten,
                "provinsi": stmt.excluded.provinsi,
                "centroid_lat": stmt.excluded.centroid_lat,
                "centroid_lon": stmt.excluded.centroid_lon,
            },
        )
        db.execute(stmt)
    db.commit()
    return len(rows)


def _nearest_desa_kode(
    lat: float, lon: float, villages: list[tuple[str, float, float]]
) -> str | None:
    best_kode: str | None = None
    best_dist = 15.0  # km threshold
    for kode, vlat, vlon in villages:
        d = haversine_km(lat, lon, vlat, vlon)
        if d < best_dist:
            best_dist = d
            best_kode = kode
    return best_kode


def _seed_evacuation_csv(
    db: Session, csv_path: Path, villages: list[tuple[str, float, float]]
) -> int:
    if not csv_path.exists():
        return 0

    rows = []
    with csv_path.open("r", encoding="utf-8") as f:
        for rec in csv.DictReader(f):
            if (rec.get("status") or "").strip().lower() == "tidak ketemu":
                continue
            nama = (rec.get("nama") or "").strip()[:200]
            if not nama or not rec.get("lintang") or not rec.get("bujur"):
                continue
            lat = float(rec["lintang"])
            lon = float(rec["bujur"])
            sumber = (rec.get("sumber") or "").strip()
            # Deterministic UUID so re-running seed_db.py is strictly idempotent.
            point_id = uuid.uuid5(UUID_NAMESPACE, f"{sumber}|{nama}|{lat:.6f}|{lon:.6f}")
            kap_raw = (rec.get("kapasitas") or "").strip()
            desa_kode = (rec.get("desa_kode") or "").strip() or _nearest_desa_kode(lat, lon, villages)
            rows.append(
                {
                    "id": point_id,
                    "nama": nama,
                    "jenis": (rec.get("jenis") or "lainnya").strip(),
                    "lintang": lat,
                    "bujur": lon,
                    "lokasi_perkiraan": (rec.get("lokasi_perkiraan") or "false").strip().lower() == "true",
                    "desa_kode": desa_kode,
                    "alamat": (rec.get("alamat") or "").strip() or None,
                    "kapasitas": int(kap_raw) if kap_raw.isdigit() else None,
                    "sumber": sumber,
                    "sumber_url": (rec.get("sumber_url") or "").strip() or None,
                    "lisensi": (rec.get("lisensi") or "ODbL 1.0").strip(),
                }
            )

    if not rows:
        return 0

    stmt = pg_insert(EvacuationPoint).values(rows)
    stmt = stmt.on_conflict_do_update(
        index_elements=[EvacuationPoint.id],
        set_={
            "nama": stmt.excluded.nama,
            "jenis": stmt.excluded.jenis,
            "lintang": stmt.excluded.lintang,
            "bujur": stmt.excluded.bujur,
            "lokasi_perkiraan": stmt.excluded.lokasi_perkiraan,
            "desa_kode": stmt.excluded.desa_kode,
            "alamat": stmt.excluded.alamat,
            "kapasitas": stmt.excluded.kapasitas,
            "sumber": stmt.excluded.sumber,
            "sumber_url": stmt.excluded.sumber_url,
            "lisensi": stmt.excluded.lisensi,
        },
    )
    db.execute(stmt)
    db.commit()
    return len(rows)


def main() -> None:
    engine = create_engine(settings.sqlalchemy_direct_url, pool_pre_ping=True)
    with Session(engine) as db:
        n_villages = _seed_villages(db)
        print(f"Seeded villages: {n_villages}")

        villages = [
            (v.kode, v.centroid_lat, v.centroid_lon)
            for v in db.scalars(select(Village)).all()
        ]

        total_evac = 0
        for path in EVAC_CSVS:
            count = _seed_evacuation_csv(db, path, villages)
            if count:
                print(f"Seeded {path.name}: {count}")
                total_evac += count

        v_total = db.scalar(select(func.count()).select_from(Village))
        e_total = db.scalar(select(func.count()).select_from(EvacuationPoint))
        print(f"Total di Neon sekarang -> villages: {v_total}, evacuation_points: {e_total}")


if __name__ == "__main__":
    main()
