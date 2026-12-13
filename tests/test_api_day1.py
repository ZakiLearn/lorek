"""Day 1 unit & API contract tests for LOREK backend."""

from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.adapters.magma_adapter import (
    MagmaAdapterError,
    _map_earthquakes,
    _map_ground_movements,
    _map_volcanoes,
    _map_vonas,
)
from api.core.config import settings
from api.index import app
from api.models.db_models import MagmaCache
from api.services.geo import bounding_box, format_krb_label, haversine_km, is_in_coverage_area

client = TestClient(app)


def test_geo_haversine_and_coverage() -> None:
    # Merapi (-7.542, 110.442) to Glagaharjo (-7.6012, 110.4589) ~ 6.8 km
    dist = haversine_km(-7.542, 110.442, -7.6012, 110.4589)
    assert 6.0 <= dist <= 7.5

    min_lat, max_lat, min_lon, max_lon = bounding_box(-7.542, 110.442, 10.0)
    assert min_lat < -7.542 < max_lat
    assert min_lon < 110.442 < max_lon

    assert is_in_coverage_area(-7.542, 110.442) is True
    assert is_in_coverage_area(-7.08, 130.07) is False
    assert is_in_coverage_area(None, None, "Jawa Tengah") is True
    assert is_in_coverage_area(None, None, "Maluku") is False


def test_krb_label_f16_compliance() -> None:
    label_in = format_krb_label(3, "MERAPI")
    label_out = format_krb_label(None, None)
    assert label_in == "Berada di KRB 3 Gunung MERAPI"
    assert label_out == "Di luar KRB gunung api"
    for forbidden in ("aman", "tidak aman", "berbahaya", "terdampak"):
        assert forbidden not in label_in.lower()
        assert forbidden not in label_out.lower()


def test_health_endpoint_and_security_headers() -> None:
    if not settings.DATABASE_URL:
        from api.core.db import get_db

        class DummyDB:
            def execute(self, stmt):
                return 1

        app.dependency_overrides[get_db] = lambda: DummyDB()
    try:
        resp = client.get("/api/v1/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["db_connected"] is True
        assert body["status"] == "ok"
        assert resp.headers["x-content-type-options"] == "nosniff"
        assert resp.headers["x-frame-options"] == "DENY"
    finally:
        app.dependency_overrides.clear()


def test_events_mock_contract() -> None:
    with patch.object(settings, "USE_MOCK_MAGMA", True):
        resp = client.get("/api/v1/events")
    assert resp.status_code == 200
    body = resp.json()
    assert body["source"] == "MAGMA Indonesia, PVMBG"
    assert "bukan kanal peringatan resmi" in body["disclaimer"].lower()
    assert body["is_stale"] is False
    assert len(body["earthquakes"]) >= 1
    assert len(body["volcanoes"]) >= 1
    assert any(v["code"] == "MER" and v["catatan_sektoral"] for v in body["volcanoes"])
    assert any(gm["lintang"] is None for gm in body["ground_movements"])
    assert len(body["vonas"]) >= 1


def test_events_stale_fallback_when_magma_fails() -> None:
    stale_row = MagmaCache(
        kunci="events_bundle",
        payload={"earthquakes": [], "volcanoes": [], "ground_movements": [], "vonas": []},
        diambil_pada=datetime.now(timezone.utc) - timedelta(minutes=10),
        kedaluwarsa_pada=datetime.now(timezone.utc) - timedelta(minutes=5),
    )

    class FakeDB:
        def get(self, model, pk):
            return stale_row

    from api.core.db import get_db

    app.dependency_overrides[get_db] = lambda: FakeDB()
    try:
        with (
            patch.object(settings, "USE_MOCK_MAGMA", False),
            patch("api.services.cache_service.fetch_all_events", side_effect=MagmaAdapterError("down")),
        ):
            resp = client.get("/api/v1/events")
        assert resp.status_code == 200
        assert resp.json()["is_stale"] is True
    finally:
        app.dependency_overrides.clear()


def test_nearby_analysis_validation_and_outside_coverage() -> None:
    bad = client.get("/api/v1/analysis/nearby", params={"lat": 999, "lon": 110, "radius_km": 10})
    assert bad.status_code == 422

    outside = client.get("/api/v1/analysis/nearby", params={"lat": -7.08, "lon": 130.07, "radius_km": 10})
    assert outside.status_code == 200
    body = outside.json()
    assert body["in_coverage_area"] is False
    assert body["villages"] == []
    assert body["evacuation_points"] == []
    assert "bukan radius rekomendasi resmi" in body["query"]["radius_label"].lower()


def test_magma_live_mappers_match_api_magma_docs() -> None:
    raw_eq = {
        "data": [
            {
                "id": "eq-uuid-1",
                "local_datetime": "2026-12-10 19:15:00",
                "latitude": -7.85,
                "longitude": 110.35,
                "magnitude": 4.2,
                "kedalaman": 12.0,
                "intensitas": "III MMI",
                "berpotensi_tsunami": True,
                "lokasi": "Bantul, DIY",
            }
        ]
    }
    eqs = _map_earthquakes(raw_eq)
    assert len(eqs) == 1
    assert eqs[0]["berpotensi_tsunami"] is True
    assert eqs[0]["in_coverage_area"] is True

    raw_list = [
        {
            "ga_code": "MER",
            "ga_nama_gapi": "Merapi",
            "ga_lat_gapi": -7.542,
            "ga_lon_gapi": 110.442,
            "ga_status": 3,
            "ga_prov_gapi": "Daerah Istimewa Yogyakarta dan Jawa Tengah",
            "since": {"date": "2026-07-15"},
        }
    ]
    raw_status = {"latest": [{"level": 3, "status": "Level III (Siaga)", "daftar_gunungapi": []}]}
    raw_var = [
        {
            "gunung_api": {"code": "MER"},
            "laporan_terakhir": {
                "tanggal": "2026-12-10",
                "rekomendasi": "Sungai Boyong maksimal 5 km.",
            },
        }
    ]
    vols = _map_volcanoes(raw_list, raw_status, raw_var, {"data": []})
    assert len(vols) == 1
    assert vols[0]["status_resmi"] == "Level III (Siaga)"
    assert vols[0]["rekomendasi_resmi"] == "Sungai Boyong maksimal 5 km."
    assert vols[0]["catatan_sektoral"] is not None

    raw_gm = {
        "data": [
            {
                "id": "gm-1",
                "judul": "Longsor Magelang",
                "local_datetime": "2026-12-10 10:00:00",
                "latitude": None,
                "longitude": None,
                "provinsi": "Jawa Tengah",
                "kabupaten_kota": "Magelang",
            }
        ]
    }
    gms = _map_ground_movements(raw_gm)
    assert len(gms) == 1
    assert gms[0]["lintang"] is None
    assert gms[0]["in_coverage_area"] is True

    raw_vona = {
        "data": [
            {
                "uuid": "v-1",
                "noticenumber": "2026SMR001",
                "cu_code": "ORANGE",
                "issued_utc": "2026-12-10T11:00:00Z",
                "volcano_information": {
                    "code": "SMR",
                    "name": "Semeru",
                    "latitude": -8.108,
                    "longitude": 112.922,
                },
            }
        ]
    }
    vonas = _map_vonas(raw_vona)
    assert len(vonas) == 1
    assert vonas[0]["volcano_code"] == "SMR"


def test_magma_waf_html_response_triggers_adapter_error() -> None:
    import httpx
    import pytest

    from api.adapters.magma_adapter import _magma_get

    class _FakeWafClient:
        def get(self, url, headers=None):
            return httpx.Response(
                200,
                text="<html><head><title>Request Rejected</title></head><body>WAF</body></html>",
            )

    with pytest.raises(MagmaAdapterError, match="non-JSON"):
        _magma_get(None, _FakeWafClient(), "/api/v2/volcano/list", {"token": "tok"})

