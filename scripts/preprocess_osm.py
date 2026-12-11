"""Extract Jateng + DIY villages (admin_level=7 centroids) and OSM assembly points from java-latest.osm.pbf.

Uses osmium 4.x FileProcessor + C++ TagFilter to skip millions of unrelated buildings/roads.

Produces:
  - data/desa_jateng_diy.geojson
  - data/titik_evakuasi_osm.csv

Run locally once; NOT included in Vercel serverless runtime.
"""

from __future__ import annotations

import csv
import json
from pathlib import Path
import time
from typing import Any

import osmium

ROOT = Path(__file__).resolve().parents[1]
PBF_PATH = ROOT / "data-riset" / "java-latest.osm.pbf"
OUT_GEOJSON = ROOT / "data" / "desa_jateng_diy.geojson"
OUT_OSM_CSV = ROOT / "data" / "titik_evakuasi_osm.csv"

COARSE_MIN_LAT, COARSE_MAX_LAT = -8.30, -6.35
COARSE_MIN_LON, COARSE_MAX_LON = 108.50, 111.75


def _ring_centroid(ring: list[tuple[float, float]]) -> tuple[float, float]:
    """Shoelace polygon centroid; falls back to mean if degenerate."""
    if len(ring) < 3:
        lon = sum(p[0] for p in ring) / max(len(ring), 1)
        lat = sum(p[1] for p in ring) / max(len(ring), 1)
        return (lon, lat)

    area2 = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(len(ring) - 1):
        x0, y0 = ring[i]
        x1, y1 = ring[i + 1]
        cross = x0 * y1 - x1 * y0
        area2 += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if abs(area2) < 1e-12:
        lon = sum(p[0] for p in ring) / len(ring)
        lat = sum(p[1] for p in ring) / len(ring)
        return (lon, lat)
    return (cx / (3.0 * area2), cy / (3.0 * area2))


def _point_in_ring(lon: float, lat: float, ring: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, yi = ring[i]
        xj, yj = ring[j]
        if ((yi > lat) != (yj > lat)) and (lon < (xj - xi) * (lat - yi) / (yj - yi + 1e-15) + xi):
            inside = not inside
        j = i
    return inside


def _point_in_poly(lon: float, lat: float, poly: dict[str, Any]) -> bool:
    min_x, min_y, max_x, max_y = poly["bbox"]
    if not (min_x <= lon <= max_x and min_y <= lat <= max_y):
        return False
    return any(_point_in_ring(lon, lat, ring) for ring in poly["rings"])


def _normalize_province(name: str) -> str | None:
    low = name.strip().lower()
    if "jawa tengah" in low or "central java" in low:
        return "Jawa Tengah"
    if "yogyakarta" in low or low == "diy":
        return "DIY"
    return None


def _extract_rings(area_obj: Any) -> list[list[tuple[float, float]]]:
    rings: list[list[tuple[float, float]]] = []
    try:
        for ring in area_obj.outer_rings():
            pts = [(n.lon, n.lat) for n in ring if n.location.valid()]
            if len(pts) >= 3:
                rings.append(pts)
    except Exception:
        return []
    return rings


def _find_containing(lon: float, lat: float, polys: list[dict[str, Any]]) -> str | None:
    for p in polys:
        if _point_in_poly(lon, lat, p):
            return p["name"]
    return None


def main() -> None:
    if not PBF_PATH.exists():
        raise SystemExit(
            f"File PBF belum ditemukan di {PBF_PATH}. Unduh dulu dari "
            "https://download.geofabrik.de/asia/indonesia/java-latest.osm.pbf"
        )

    t0 = time.perf_counter()
    print(f"Membaca {PBF_PATH.name} ({PBF_PATH.stat().st_size / (1024 * 1024):.1f} MB)...", flush=True)

    tag_filter = osmium.filter.TagFilter(
        ("boundary", "administrative"),
        ("emergency", "assembly_point"),
    )

    provinces: list[dict[str, Any]] = []
    kabupatens: list[dict[str, Any]] = []
    kecamatans: list[dict[str, Any]] = []
    villages: list[dict[str, Any]] = []
    assembly_points: list[dict[str, Any]] = []

    fp = (
        osmium.FileProcessor(str(PBF_PATH))
        .with_locations("flex_mem")
        .with_areas(tag_filter)
        .with_filter(tag_filter)
    )

    for obj in fp:
        tags = obj.tags
        if obj.is_node():
            if tags.get("emergency") != "assembly_point" or not obj.location.valid():
                continue
            lon, lat = obj.location.lon, obj.location.lat
            if COARSE_MIN_LAT <= lat <= COARSE_MAX_LAT and COARSE_MIN_LON <= lon <= COARSE_MAX_LON:
                assembly_points.append(
                    {
                        "osm_id": f"node/{obj.id}",
                        "nama": (tags.get("name") or "Titik Kumpul OSM").strip()[:200],
                        "lintang": round(lat, 6),
                        "bujur": round(lon, 6),
                        "alamat": (tags.get("addr:full") or tags.get("addr:street") or "").strip(),
                    }
                )
            continue

        if not obj.is_area():
            continue

        if tags.get("emergency") == "assembly_point":
            rings = _extract_rings(obj)
            if rings:
                lon, lat = _ring_centroid(max(rings, key=len))
                if COARSE_MIN_LAT <= lat <= COARSE_MAX_LAT and COARSE_MIN_LON <= lon <= COARSE_MAX_LON:
                    assembly_points.append(
                        {
                            "osm_id": f"area/{obj.id}",
                            "nama": (tags.get("name") or "Titik Kumpul OSM").strip()[:200],
                            "lintang": round(lat, 6),
                            "bujur": round(lon, 6),
                            "alamat": (tags.get("addr:full") or tags.get("addr:street") or "").strip(),
                        }
                    )

        if tags.get("boundary") != "administrative":
            continue
        level = tags.get("admin_level")
        if level not in ("4", "5", "6", "7"):
            continue
        name = (tags.get("name") or tags.get("official_name") or "").strip()
        if not name:
            continue

        rings = _extract_rings(obj)
        if not rings:
            continue
        lon, lat = _ring_centroid(max(rings, key=len))

        if level == "4":
            prov = _normalize_province(name)
            if prov:
                xs = [p[0] for r in rings for p in r]
                ys = [p[1] for r in rings for p in r]
                provinces.append(
                    {"name": prov, "rings": rings, "bbox": (min(xs), min(ys), max(xs), max(ys))}
                )
            continue

        if not (COARSE_MIN_LAT <= lat <= COARSE_MAX_LAT and COARSE_MIN_LON <= lon <= COARSE_MAX_LON):
            continue

        if level in ("5", "6"):
            xs = [p[0] for r in rings for p in r]
            ys = [p[1] for r in rings for p in r]
            entry = {"name": name, "rings": rings, "bbox": (min(xs), min(ys), max(xs), max(ys))}
            if level == "5":
                kabupatens.append(entry)
            else:
                kecamatans.append(entry)
        elif level == "7":
            orig_id = obj.orig_id()
            kode = f"osm-rel-{orig_id}" if not obj.from_way() else f"osm-way-{orig_id}"
            villages.append(
                {
                    "kode": kode,
                    "nama": name,
                    "centroid_lat": round(lat, 6),
                    "centroid_lon": round(lon, 6),
                    "fallback_kec": (tags.get("is_in:subdistrict") or "").strip(),
                    "fallback_kab": (tags.get("is_in:county") or tags.get("addr:city") or "").strip(),
                }
            )

    print(
        f"Selesai baca PBF ({time.perf_counter() - t0:.1f}s) -> prov={len(provinces)}, "
        f"kab={len(kabupatens)}, kec={len(kecamatans)}, desa={len(villages)}, "
        f"assembly={len(assembly_points)}",
        flush=True,
    )

    features: list[dict[str, Any]] = []
    seen_kode: set[str] = set()
    for v in villages:
        lon, lat = v["centroid_lon"], v["centroid_lat"]
        prov = _find_containing(lon, lat, provinces)
        if not prov or v["kode"] in seen_kode:
            continue
        seen_kode.add(v["kode"])

        kab = _find_containing(lon, lat, kabupatens) or v["fallback_kab"] or "Tidak tercatat"
        kec = _find_containing(lon, lat, kecamatans) or v["fallback_kec"] or "Tidak tercatat"
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [lon, lat]},
                "properties": {
                    "kode": v["kode"],
                    "nama": v["nama"],
                    "kecamatan": kec,
                    "kabupaten": kab,
                    "provinsi": prov,
                    "centroid_lat": lat,
                    "centroid_lon": lon,
                },
            }
        )

    OUT_GEOJSON.parent.mkdir(parents=True, exist_ok=True)
    geojson = {
        "type": "FeatureCollection",
        "metadata": {
            "source": "OpenStreetMap (Geofabrik java-latest.osm.pbf, admin_level=7)",
            "license": "ODbL 1.0",
            "coverage": "Jawa Tengah + DIY",
            "count": len(features),
        },
        "features": features,
    }
    OUT_GEOJSON.write_text(json.dumps(geojson, ensure_ascii=False), encoding="utf-8")
    print(f"OK — menulis {len(features)} desa ke {OUT_GEOJSON}", flush=True)

    osm_points = []
    seen_coords: set[tuple[str, float, float]] = set()
    for ap in assembly_points:
        prov = _find_containing(ap["bujur"], ap["lintang"], provinces)
        if not prov:
            continue
        key = (ap["nama"], ap["lintang"], ap["bujur"])
        if key in seen_coords:
            continue
        seen_coords.add(key)
        osm_points.append(
            {
                "nama": ap["nama"],
                "jenis": "titik_kumpul",
                "lintang": ap["lintang"],
                "bujur": ap["bujur"],
                "lokasi_perkiraan": "false",
                "alamat": ap["alamat"],
                "kapasitas": "",
                "sumber": "OpenStreetMap (emergency=assembly_point)",
                "sumber_url": f"https://www.openstreetmap.org/{ap['osm_id']}",
                "lisensi": "ODbL 1.0",
            }
        )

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
    ]
    with OUT_OSM_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(osm_points)
    print(f"OK — menulis {len(osm_points)} titik evakuasi OSM ke {OUT_OSM_CSV}", flush=True)


if __name__ == "__main__":
    main()
