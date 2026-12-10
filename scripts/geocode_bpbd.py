"""One-shot Nominatim OSM geocoder for official BPBD evacuation points (PRD §9.1.3a).

Policy compliance:
  - Max 1 request / second (1.1s interval)
  - Clear User-Agent: lorek-hackathon/1.0
  - Local cache at data-riset/nominatim_cache.json (zero duplicate requests)
  - Output status: ketemu | meleset ke desa | tidak ketemu, lokasi_perkiraan=true
  - Includes osm_review_url for manual verification on OpenStreetMap before final seed.
"""

from __future__ import annotations

import csv
import json
from pathlib import Path
import time
from typing import Any

import httpx

ROOT = Path(__file__).resolve().parents[1]
INPUT_CSV = ROOT / "data-riset" / "bpbd_input.csv"
CACHE_PATH = ROOT / "data-riset" / "nominatim_cache.json"
OUTPUT_CSV = ROOT / "data" / "titik_evakuasi_bpbd.csv"

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "lorek-hackathon/1.0 (https://github.com/ZakiLearn/lorek)"
MIN_DELAY_SECONDS = 1.15

# Strict bounding box for Jateng + DIY to reject out-of-region Nominatim matches
JATENG_DIY_VIEWBOX = "108.50,-6.35,111.75,-8.30"


def _load_cache() -> dict[str, Any]:
    if CACHE_PATH.exists():
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    return {}


def _save_cache(cache: dict[str, Any]) -> None:
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")


def _query_nominatim(
    client: httpx.Client,
    query: str,
    cache: dict[str, Any],
    last_call: list[float],
) -> tuple[float, float] | None:
    key = query.strip().lower()
    if key in cache:
        val = cache[key]
        return (val["lat"], val["lon"]) if val else None

    elapsed = time.monotonic() - last_call[0]
    if elapsed < MIN_DELAY_SECONDS:
        time.sleep(MIN_DELAY_SECONDS - elapsed)

    try:
        resp = client.get(
            NOMINATIM_URL,
            params={
                "q": query,
                "format": "json",
                "limit": 1,
                "countrycodes": "id",
                "viewbox": JATENG_DIY_VIEWBOX,
                "bounded": 1,
            },
            headers={"User-Agent": USER_AGENT},
        )
        last_call[0] = time.monotonic()
        resp.raise_for_status()
        results = resp.json()
    except httpx.HTTPError:
        last_call[0] = time.monotonic()
        return None

    if results:
        lat = round(float(results[0]["lat"]), 6)
        lon = round(float(results[0]["lon"]), 6)
        cache[key] = {"lat": lat, "lon": lon}
        return (lat, lon)

    cache[key] = None
    return None


def main() -> None:
    if not INPUT_CSV.exists():
        raise SystemExit(f"File input belum ada: {INPUT_CSV}. Jalankan scripts/extract_bpbd.py dulu.")

    cache = _load_cache()
    last_call = [0.0]
    out_rows: list[dict[str, Any]] = []
    counts = {"ketemu": 0, "meleset ke desa": 0, "tidak ketemu": 0}

    with INPUT_CSV.open("r", encoding="utf-8") as f:
        records = list(csv.DictReader(f))

    print(f"Geocoding {len(records)} titik BPBD via Nominatim OSM (1 req/s, cached)...", flush=True)
    with httpx.Client(timeout=20.0) as client:
        for idx, rec in enumerate(records, start=1):
            nama = (rec.get("nama") or "").strip()[:200]
            desa = (rec.get("desa") or "").strip()
            kec = (rec.get("kecamatan") or "").strip()
            kab = (rec.get("kabupaten") or "").strip()
            prov = (rec.get("provinsi") or "Jawa Tengah").strip()
            alamat = (rec.get("alamat") or "").strip()

            full_parts = [p for p in (nama, desa, kec, kab, prov) if p]
            fallback_parts = [p for p in (desa, kec, kab, prov) if p]

            coords = _query_nominatim(client, ", ".join(full_parts), cache, last_call)
            status = "ketemu"
            if coords is None and fallback_parts:
                coords = _query_nominatim(client, ", ".join(fallback_parts), cache, last_call)
                status = "meleset ke desa" if coords else "tidak ketemu"
            elif coords is None:
                status = "tidak ketemu"

            counts[status] += 1
            lat_str = f"{coords[0]:.6f}" if coords else ""
            lon_str = f"{coords[1]:.6f}" if coords else ""
            osm_url = (
                f"https://www.openstreetmap.org/?mlat={lat_str}&mlon={lon_str}#map=16/{lat_str}/{lon_str}"
                if coords
                else ""
            )

            full_alamat = alamat or ", ".join(p for p in (desa, kec, kab, prov) if p)
            out_rows.append(
                {
                    "nama": nama,
                    "jenis": (rec.get("jenis") or "gedung_pengungsian").strip(),
                    "lintang": lat_str,
                    "bujur": lon_str,
                    "lokasi_perkiraan": "true",
                    "alamat": full_alamat,
                    "kapasitas": (rec.get("kapasitas") or "").strip(),
                    "sumber": (rec.get("sumber") or "").strip(),
                    "sumber_url": (rec.get("sumber_url") or "").strip(),
                    "lisensi": (rec.get("lisensi") or "UU 28/2014 Pasal 42").strip(),
                    "status": status,
                    "osm_review_url": osm_url,
                }
            )
            if idx % 10 == 0 or idx == len(records):
                _save_cache(cache)
                print(f"  Progress: {idx}/{len(records)} ({counts})", flush=True)

    OUTPUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "nama",
        "jenis",
        "lintang",
        "bujur",
        "lokasi_perkiraan",
        "alamat",
        "kapasitas",
        "sumber",
        "sumber_url",
        "lisensi",
        "status",
        "osm_review_url",
    ]
    with OUTPUT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(out_rows)

    print(f"OK — menulis {len(out_rows)} baris ke {OUTPUT_CSV} | ringkasan: {counts}", flush=True)


if __name__ == "__main__":
    main()
