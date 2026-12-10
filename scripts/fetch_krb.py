"""One-shot static KRB fetcher using MAGMA public my-location endpoint (PRD F-17).

Calls GET https://vsi.esdm.go.id/data/api/public/geohazard/my-location?lat=&lng=
with safe pacing (~10 req/s, well below 60 req/s IP limit) and local cache,
then updates krb_level (volcano.indga 1..3) and krb_gunung (volcano.namobj)
on Neon PostgreSQL tables `villages` and `evacuation_points`.

Strictly ignores `volcano_advisory` per docs/api-magma.md §6.3.
"""

from __future__ import annotations

import json
from pathlib import Path
import sys
import time
from typing import Any

import httpx
from sqlalchemy import create_engine, select, update
from sqlalchemy.orm import Session

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from api.core.config import settings
from api.models.db_models import EvacuationPoint, Village

CACHE_PATH = ROOT / "data-riset" / "krb_cache.json"
MY_LOCATION_PATH = "/api/public/geohazard/my-location"
DELAY_SECONDS = 0.08  # ~12 req/s, safe margin under 60 req/s limit


def parse_krb_response(payload: dict[str, Any]) -> tuple[int | None, str | None]:
    """Extract only volcano.indga (1..3) and volcano.namobj; ignore volcano_advisory."""
    data = payload.get("data") if isinstance(payload, dict) else None
    if not isinstance(data, dict):
        return None, None
    volcano = data.get("volcano")
    if not isinstance(volcano, dict):
        return None, None
    indga = volcano.get("indga")
    namobj = volcano.get("namobj")
    if indga is None or not namobj:
        return None, None
    try:
        level = int(indga)
    except (TypeError, ValueError):
        return None, None
    if level not in (1, 2, 3):
        return None, None
    return level, str(namobj).strip()


def _load_cache() -> dict[str, dict[str, Any]]:
    if CACHE_PATH.exists():
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    return {}


def _save_cache(cache: dict[str, dict[str, Any]]) -> None:
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")


def _fetch_point_krb(
    client: httpx.Client,
    base_url: str,
    lat: float,
    lon: float,
    cache: dict[str, dict[str, Any]],
) -> tuple[int | None, str | None]:
    key = f"{lat:.5f},{lon:.5f}"
    if key in cache:
        cached = cache[key]
        return cached.get("krb_level"), cached.get("krb_gunung")

    time.sleep(DELAY_SECONDS)
    try:
        resp = client.get(f"{base_url}{MY_LOCATION_PATH}", params={"lat": lat, "lng": lon})
        if resp.status_code != 200:
            return None, None
        level, gunung = parse_krb_response(resp.json())
        cache[key] = {"krb_level": level, "krb_gunung": gunung}
        return level, gunung
    except httpx.HTTPError:
        return None, None


def main() -> None:
    base_url = settings.MAGMA_BASE_URL.rstrip("/")
    cache = _load_cache()
    engine = create_engine(settings.sqlalchemy_direct_url, pool_pre_ping=True)

    with Session(engine) as db, httpx.Client(timeout=15.0) as client:
        villages = db.scalars(select(Village)).all()
        evacs = db.scalars(select(EvacuationPoint)).all()
        print(
            f"Fetch KRB untuk {len(villages)} desa + {len(evacs)} titik evakuasi "
            f"(cache awal: {len(cache)} titik)...",
            flush=True,
        )

        v_in_krb = 0
        for idx, v in enumerate(villages, start=1):
            level, gunung = _fetch_point_krb(client, base_url, v.centroid_lat, v.centroid_lon, cache)
            if level is not None:
                v_in_krb += 1
            if v.krb_level != level or v.krb_gunung != gunung:
                db.execute(
                    update(Village)
                    .where(Village.kode == v.kode)
                    .values(krb_level=level, krb_gunung=gunung)
                )
            if idx % 100 == 0 or idx == len(villages):
                db.commit()
                _save_cache(cache)
                print(f"  Villages: {idx}/{len(villages)} (dalam KRB: {v_in_krb})", flush=True)

        e_in_krb = 0
        for idx, ep in enumerate(evacs, start=1):
            level, gunung = _fetch_point_krb(client, base_url, ep.lintang, ep.bujur, cache)
            if level is not None:
                e_in_krb += 1
            if ep.krb_level != level or ep.krb_gunung != gunung:
                db.execute(
                    update(EvacuationPoint)
                    .where(EvacuationPoint.id == ep.id)
                    .values(krb_level=level, krb_gunung=gunung)
                )
            if idx % 25 == 0 or idx == len(evacs):
                db.commit()
                _save_cache(cache)
                print(f"  Evacuation points: {idx}/{len(evacs)} (dalam KRB: {e_in_krb})", flush=True)

    print(
        f"OK — KRB selesai. Desa dalam KRB: {v_in_krb}/{len(villages)} | "
        f"Titik evakuasi dalam KRB: {e_in_krb}/{len(evacs)}",
        flush=True,
    )


if __name__ == "__main__":
    main()
