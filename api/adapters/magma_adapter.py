"""Isolated MAGMA Open API v2 adapter (mock + live with Neon token reuse)."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import json
import logging
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy.orm import Session

from api.core.config import settings
from api.models.db_models import MagmaToken
from api.models.schemas import (
    MAGMA_SOURCE,
    EarthquakeEvent,
    GroundMovementEvent,
    VolcanoStatus,
    VonaNotice,
)
from api.services.geo import is_in_coverage_area

logger = logging.getLogger("lorek.magma_adapter")

FIXTURE_PATH = Path(__file__).resolve().parent / "fixtures" / "mock_events.json"
MERAPI_SECTORAL_NOTE = (
    "Rekomendasi Merapi bersifat sektoral per alur sungai, bukan satu lingkaran."
)
MIN_LOGIN_INTERVAL = timedelta(hours=1)
HTTP_TIMEOUT = 15.0


class MagmaAdapterError(RuntimeError):
    """Raised when MAGMA API cannot be reached or returns an unrecoverable error."""


def _to_float(val: Any) -> float | None:
    if val is None or val == "":
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def _to_int(val: Any, default: int = 1) -> int:
    try:
        return int(val)
    except (TypeError, ValueError):
        return default


def _parse_expired_at(raw: str | None) -> datetime:
    """Parse MAGMA expired_at ('YYYY-MM-DD HH:MM:SS' or ISO) as UTC."""
    now = datetime.now(timezone.utc)
    if not raw:
        return now + timedelta(days=1)
    cleaned = raw.strip().replace("Z", "+00:00")
    for candidate in (cleaned, cleaned.replace(" ", "T")):
        try:
            dt = datetime.fromisoformat(candidate)
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return now + timedelta(days=1)


def _load_mock_bundle() -> dict[str, list[dict[str, Any]]]:
    data = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
    return {
        "earthquakes": [EarthquakeEvent(**item).model_dump() for item in data.get("earthquakes", [])],
        "volcanoes": [VolcanoStatus(**item).model_dump() for item in data.get("volcanoes", [])],
        "ground_movements": [
            GroundMovementEvent(**item).model_dump() for item in data.get("ground_movements", [])
        ],
        "vonas": [VonaNotice(**item).model_dump() for item in data.get("vonas", [])],
    }


def _get_or_refresh_token(db: Session, client: httpx.Client, force_refresh: bool = False) -> str:
    """Reuse MAGMA Bearer token from Neon until expired_at or 401 (max 1 login/hour)."""
    now = datetime.now(timezone.utc)
    row = db.get(MagmaToken, 1)

    if row and not force_refresh and row.expired_at > now + timedelta(minutes=5):
        return row.token

    if row and (now - row.diperoleh_pada) < MIN_LOGIN_INTERVAL:
        if not force_refresh:
            return row.token
        raise MagmaAdapterError("Batas login MAGMA (1x/jam) belum terpenuhi untuk refresh token.")

    if not settings.MAGMA_APP_ID or not settings.MAGMA_SECRET_KEY:
        raise MagmaAdapterError("MAGMA_APP_ID atau MAGMA_SECRET_KEY belum dikonfigurasi.")

    # Never log URL or query params (KTK §2.5 / ARCHITECTURE §5).
    login_url = f"{settings.MAGMA_BASE_URL.rstrip('/')}/api/login/stakeholder"
    try:
        resp = client.post(
            login_url,
            params={
                "app_id": settings.MAGMA_APP_ID.strip(),
                "secret_key": settings.MAGMA_SECRET_KEY.strip(),
            },
        )
    except httpx.HTTPError as exc:
        logger.warning("Gagal menghubungi endpoint login MAGMA (%s).", type(exc).__name__)
        raise MagmaAdapterError("Gagal menghubungi endpoint login MAGMA.") from None

    if resp.status_code == 429:
        retry_after = resp.headers.get("Retry-After", "unknown")
        raise MagmaAdapterError(f"Login MAGMA dibatasi (429), Retry-After={retry_after}s.")
    if resp.status_code != 200:
        raise MagmaAdapterError(f"Login MAGMA gagal dengan status HTTP {resp.status_code}.")

    try:
        body = resp.json()
    except ValueError:
        raise MagmaAdapterError("Respons login MAGMA bukan JSON valid (kemungkinan ditolak WAF).") from None
    token = body.get("token")
    if not token:
        raise MagmaAdapterError("Respons login MAGMA tidak memuat field token.")

    expired_at = _parse_expired_at(body.get("expired_at"))
    if row is None:
        row = MagmaToken(id=1, token=token, diperoleh_pada=now, expired_at=expired_at)
        db.add(row)
    else:
        row.token = token
        row.diperoleh_pada = now
        row.expired_at = expired_at
    db.commit()
    return token


def _magma_get(
    db: Session,
    client: httpx.Client,
    path: str,
    token_state: dict[str, str],
) -> Any:
    url = f"{settings.MAGMA_BASE_URL.rstrip('/')}{path}"
    for attempt in range(2):
        headers = {"Authorization": f"Bearer {token_state['token']}"}
        try:
            resp = client.get(url, headers=headers)
        except httpx.HTTPError as exc:
            raise MagmaAdapterError(f"Error jaringan saat memanggil {path}: {type(exc).__name__}") from None

        if resp.status_code == 401 and attempt == 0:
            token_state["token"] = _get_or_refresh_token(db, client, force_refresh=True)
            continue
        if resp.status_code == 429:
            retry_after = resp.headers.get("Retry-After", "unknown")
            raise MagmaAdapterError(f"Rate limit MAGMA (429) pada {path}, Retry-After={retry_after}s.")
        if resp.status_code != 200:
            raise MagmaAdapterError(f"MAGMA {path} mengembalikan HTTP {resp.status_code}.")
        try:
            return resp.json()
        except ValueError:
            raise MagmaAdapterError(
                f"MAGMA {path} mengembalikan respons non-JSON (kemungkinan ditolak WAF)."
            ) from None

    raise MagmaAdapterError(f"MAGMA {path} gagal autentikasi setelah refresh token.")


def _extract_list(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return [x for x in payload if isinstance(x, dict)]
    if isinstance(payload, dict) and isinstance(payload.get("data"), list):
        return [x for x in payload["data"] if isinstance(x, dict)]
    return []


def _map_earthquakes(raw: Any) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for item in _extract_list(raw):
        lat = _to_float(item.get("latitude"))
        lon = _to_float(item.get("longitude"))
        if lat is None or lon is None:
            continue
        ev = EarthquakeEvent(
            id=str(item.get("id") or ""),
            terjadi_pada=str(item.get("local_datetime") or item.get("date") or ""),
            lintang=lat,
            bujur=lon,
            magnitudo=_to_float(item.get("magnitude")),
            kedalaman_km=_to_float(item.get("kedalaman")),
            intensitas=item.get("intensitas") or None,
            berpotensi_tsunami=bool(item.get("berpotensi_tsunami", False)),
            wilayah_teks=item.get("lokasi") or item.get("kota_terdekat") or item.get("judul") or None,
            in_coverage_area=is_in_coverage_area(lat, lon),
            sumber=MAGMA_SOURCE,
            diterbitkan_pada=item.get("updated_at") or item.get("date") or None,
        )
        results.append(ev.model_dump())
    return results


def _map_volcanoes(
    raw_list: Any,
    raw_status_date: Any,
    raw_var: Any,
    raw_ven: Any,
) -> list[dict[str, Any]]:
    level_labels: dict[int, str] = {}
    if isinstance(raw_status_date, dict):
        for entry in raw_status_date.get("latest", []):
            if isinstance(entry, dict) and entry.get("level") is not None and entry.get("status"):
                level_labels[_to_int(entry["level"])] = str(entry["status"])

    var_by_code: dict[str, dict[str, Any]] = {}
    for item in _extract_list(raw_var):
        ga = item.get("gunung_api") or {}
        code = str(ga.get("code") or "").upper()
        if code:
            var_by_code[code] = item

    ven_by_code: dict[str, dict[str, Any]] = {}
    for item in _extract_list(raw_ven):
        code = str(item.get("code_ga") or "").upper()
        if code and code not in ven_by_code:
            ven_by_code[code] = item

    results: list[dict[str, Any]] = []
    for item in _extract_list(raw_list):
        code = str(item.get("ga_code") or "").upper()
        lat = _to_float(item.get("ga_lat_gapi"))
        lon = _to_float(item.get("ga_lon_gapi"))
        if not code or lat is None or lon is None:
            continue

        ga_status = _to_int(item.get("ga_status"), default=1)
        status_resmi = level_labels.get(ga_status, f"Level {ga_status}")

        var_item = var_by_code.get(code, {})
        laporan = var_item.get("laporan_terakhir") or {}
        ven_item = ven_by_code.get(code, {})

        rekomendasi = laporan.get("rekomendasi") or ven_item.get("rekomendasi") or None
        tanggal_laporan = laporan.get("tanggal") or ven_item.get("local_date") or None

        since = item.get("since") or {}
        diperbarui = (
            ven_item.get("iso_datetime")
            or ven_item.get("local_datetime")
            or tanggal_laporan
            or (since.get("date") if isinstance(since, dict) else None)
        )

        vol = VolcanoStatus(
            id=code,
            code=code,
            nama_gunung=str(item.get("ga_nama_gapi") or code),
            lintang=lat,
            bujur=lon,
            ga_status=ga_status,
            status_resmi=status_resmi,
            rekomendasi_resmi=rekomendasi,
            tanggal_laporan=str(tanggal_laporan) if tanggal_laporan else None,
            catatan_sektoral=MERAPI_SECTORAL_NOTE if code == "MER" else None,
            in_coverage_area=is_in_coverage_area(lat, lon, item.get("ga_prov_gapi")),
            diperbarui_pada=str(diperbarui) if diperbarui else None,
            sumber=MAGMA_SOURCE,
        )
        results.append(vol.model_dump())
    return results


def _map_ground_movements(raw: Any) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for item in _extract_list(raw):
        lat = _to_float(item.get("latitude"))
        lon = _to_float(item.get("longitude"))
        provinsi = item.get("provinsi") or None
        gm = GroundMovementEvent(
            id=str(item.get("id") or ""),
            judul=str(item.get("judul") or "Tanggapan Gerakan Tanah"),
            terjadi_pada=str(item.get("local_datetime") or item.get("iso_datetime") or ""),
            lintang=lat,
            bujur=lon,
            provinsi=provinsi,
            kabupaten_kota=item.get("kabupaten_kota") or None,
            kecamatan=item.get("kecamatan") or None,
            kelurahan=item.get("kelurahan") or None,
            deskripsi=item.get("deskripsi") or None,
            rekomendasi=item.get("rekomendasi") or None,
            in_coverage_area=is_in_coverage_area(lat, lon, provinsi),
            sumber=MAGMA_SOURCE,
        )
        results.append(gm.model_dump())
    return results


def _map_vonas(raw: Any) -> list[dict[str, Any]]:
    results: list[dict[str, Any]] = []
    for item in _extract_list(raw):
        vinfo = item.get("volcano_information") or {}
        vona = VonaNotice(
            uuid=str(item.get("uuid") or ""),
            noticenumber=str(item.get("noticenumber") or ""),
            volcano_code=str(vinfo.get("code") or item.get("code_id") or "").upper(),
            volcano_name=str(vinfo.get("name") or item.get("volcano") or ""),
            lintang=_to_float(vinfo.get("latitude")),
            bujur=_to_float(vinfo.get("longitude")),
            cu_code=str(item.get("cu_code") or ""),
            issued_utc=str(item.get("issued_utc") or item.get("issued") or ""),
            description=item.get("description") or None,
            sumber=MAGMA_SOURCE,
        )
        results.append(vona.model_dump())
    return results


def fetch_all_events(db: Session) -> dict[str, list[dict[str, Any]]]:
    """Return normalized internal event bundle from mock fixtures or live MAGMA v2."""
    if settings.USE_MOCK_MAGMA:
        return _load_mock_bundle()

    endpoints = {
        "volcano_list": "/api/v2/volcano/list",
        "status_date": "/api/v2/volcano/list/status-date",
        "var": "/api/v2/volcano/var",
        "ven": "/api/v2/volcano/ven",
        "vona": "/api/v2/volcano/vona",
        "eq": "/api/v2/earthquake-tsunami",
        "gm": "/api/v2/ground-movement",
    }

    with httpx.Client(timeout=HTTP_TIMEOUT) as client:
        token_state = {"token": _get_or_refresh_token(db, client)}

        # Fetch all 7 official MAGMA endpoints concurrently (~5x faster on cache miss).
        with ThreadPoolExecutor(max_workers=len(endpoints)) as pool:
            futures = {
                key: pool.submit(_magma_get, db, client, path, token_state)
                for key, path in endpoints.items()
            }
            raw = {key: fut.result() for key, fut in futures.items()}

    return {
        "earthquakes": _map_earthquakes(raw["eq"]),
        "volcanoes": _map_volcanoes(raw["volcano_list"], raw["status_date"], raw["var"], raw["ven"]),
        "ground_movements": _map_ground_movements(raw["gm"]),
        "vonas": _map_vonas(raw["vona"]),
    }
