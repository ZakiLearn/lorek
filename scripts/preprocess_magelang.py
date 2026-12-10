"""Fetch & parse TEA Kab. Magelang 2012 & 2017 XLSX from Portal Data Jawa Tengah (CC BY).

Produces:
  - data/titik_evakuasi_magelang.csv
"""

from __future__ import annotations

import csv
from pathlib import Path
import re
from typing import Any

import httpx
import openpyxl

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data-riset"
OUT_CSV = ROOT / "data" / "titik_evakuasi_magelang.csv"

DATASETS = [
    (
        "2012",
        "data-tempat-evakuasi-akhir-tahun-2012",
        "https://data.jatengprov.go.id/dataset/data-tempat-evakuasi-akhir-tahun-2012",
    ),
    (
        "2017",
        "data-tempat-evakuasi-akhir-tahun-2017",
        "https://data.jatengprov.go.id/dataset/data-tempat-evakuasi-akhir-tahun-2017",
    ),
]


def _parse_float(val: Any) -> float | None:
    if val is None:
        return None
    if isinstance(val, (int, float)):
        return float(val)
    text = str(val).strip().replace(",", ".")
    match = re.search(r"-?\d+\.\d+", text)
    if not match:
        return None
    try:
        return float(match.group(0))
    except ValueError:
        return None


def _parse_int(val: Any) -> int | None:
    if val is None:
        return None
    if isinstance(val, int):
        return val
    if isinstance(val, float):
        return int(val)
    digits = re.sub(r"[^\d]", "", str(val))
    return int(digits) if digits else None


def _download_xlsx(client: httpx.Client, year: str, slug: str) -> Path | None:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    target = RAW_DIR / f"tea_magelang_{year}.xlsx"
    if target.exists() and target.stat().st_size > 1000:
        return target

    api_url = f"https://data.jatengprov.go.id/api/3/action/package_show?id={slug}"
    resp = client.get(api_url)
    resp.raise_for_status()
    resources = resp.json().get("result", {}).get("resources", [])
    xlsx_res = next(
        (
            r
            for r in resources
            if "xlsx" in (r.get("format") or "").lower()
            or (r.get("url") or "").lower().endswith(".xlsx")
        ),
        None,
    )
    if not xlsx_res or not xlsx_res.get("url"):
        print(f"PERINGATAN: resource XLSX tidak ditemukan untuk {slug}")
        return None

    dl = client.get(xlsx_res["url"])
    dl.raise_for_status()
    target.write_bytes(dl.content)
    print(f"Unduh {target.name} ({len(dl.content)} bytes)")
    return target


def _parse_coord_pair(val: Any) -> tuple[float | None, float | None]:
    if val is None:
        return None, None
    nums = re.findall(r"-?\d+\.\d+", str(val).replace(",", " ").replace(";", " "))
    if len(nums) >= 2:
        return float(nums[0]), float(nums[1])
    return None, None


def _parse_xlsx(path: Path, year: str, dataset_url: str) -> list[dict[str, Any]]:
    wb = openpyxl.load_workbook(path, data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))

    header_idx = None
    headers: list[str] = []
    for idx, row in enumerate(rows[:15]):
        norm = [str(c).strip().lower() if c is not None else "" for c in row]
        joined = " ".join(norm)
        if "koordinat" in joined or any(k in joined for k in ("lintang", "bujur", "latitude")):
            header_idx = idx
            headers = norm
            break

    if header_idx is None:
        print(f"PERINGATAN: header tidak dikenali di {path.name}")
        return []

    def find_col(*keywords: str) -> int | None:
        for i, h in enumerate(headers):
            if any(k in h for k in keywords):
                return i
        return None

    col_nama = find_col("lokasi tea", "nama", "lokasi", "tea")
    col_coord = find_col("koordinat")
    col_lat = find_col("lintang", "lat")
    col_lon = find_col("bujur", "long", "lon")
    col_kap = find_col("kapasitas", "daya tampung", "tampung")

    items: list[dict[str, Any]] = []
    for row in rows[header_idx + 1 :]:
        if not row or all(c is None or str(c).strip() == "" for c in row):
            continue
        nama_raw = row[col_nama] if col_nama is not None and col_nama < len(row) else None
        nama = str(nama_raw).strip() if nama_raw is not None else ""
        if not nama:
            continue

        lat, lon = None, None
        if col_coord is not None and col_coord < len(row):
            lat, lon = _parse_coord_pair(row[col_coord])
        if (lat is None or lon is None) and col_lat is not None and col_lon is not None:
            lat = _parse_float(row[col_lat])
            lon = _parse_float(row[col_lon])

        if lat is not None and lon is not None and lat > 0 and lon < 0:
            lat, lon = lon, lat
        if lat is not None and lat > 0 and 6.0 <= lat <= 9.0:
            lat = -lat

        if lat is None or lon is None:
            continue
        if not (-9.0 <= lat <= -5.0 and 108.0 <= lon <= 112.5):
            continue

        kap = _parse_int(row[col_kap]) if col_kap is not None and col_kap < len(row) else None
        display_name = nama if nama.lower().startswith("tea ") else f"TEA {nama}"
        items.append(
            {
                "nama": display_name[:200],
                "jenis": "gedung_pengungsian",
                "lintang": round(lat, 6),
                "bujur": round(lon, 6),
                "lokasi_perkiraan": "false",
                "alamat": f"{nama}, Kab. Magelang, Jawa Tengah",
                "kapasitas": "" if kap is None else str(kap),
                "sumber": f"Pemkab Magelang – Portal Data Jateng (TEA {year})",
                "sumber_url": dataset_url,
                "lisensi": "CC BY 4.0",
            }
        )
    return items


def main() -> None:
    all_items: list[dict[str, Any]] = []
    seen_names: set[str] = set()
    with httpx.Client(timeout=30.0, follow_redirects=True) as client:
        for year, slug, dataset_url in DATASETS:
            path = _download_xlsx(client, year, slug)
            if not path:
                continue
            parsed = _parse_xlsx(path, year, dataset_url)
            print(f"  TEA {year}: {len(parsed)} titik valid")
            for item in parsed:
                key = item["nama"].lower()
                if key not in seen_names:
                    seen_names.add(key)
                    all_items.append(item)

    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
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
    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(all_items)
    print(f"OK — menulis {len(all_items)} titik TEA Magelang ke {OUT_CSV}")


if __name__ == "__main__":
    main()
