"""Day 2 unit & API contract tests: admin auth, rate limit, CRUD, and KRB parsing."""

from datetime import datetime, timezone
import uuid

from fastapi.testclient import TestClient

from api.core.auth import current_active_admin, reset_login_rate_limit
from api.core.db import get_db
from api.index import app
from api.models.db_models import EvacuationPoint, User
from scripts.fetch_krb import parse_krb_response

client = TestClient(app)


class _InMemoryEvacDB:
    def __init__(self) -> None:
        self.store: dict[uuid.UUID, EvacuationPoint] = {}

    def add(self, obj: EvacuationPoint) -> None:
        if obj.id is None:
            obj.id = uuid.uuid4()
        now = datetime.now(timezone.utc)
        obj.created_at = now
        obj.updated_at = now
        self.store[obj.id] = obj

    def get(self, model, pk: uuid.UUID):
        return self.store.get(pk)

    def delete(self, obj: EvacuationPoint) -> None:
        self.store.pop(obj.id, None)

    def commit(self) -> None:
        pass

    def refresh(self, obj: EvacuationPoint) -> None:
        pass


def _fake_admin() -> User:
    return User(
        id=uuid.uuid4(),
        email="admin@lorek.local",
        hashed_password="x",
        is_active=True,
        is_superuser=True,
        is_verified=True,
    )


def test_admin_endpoints_require_auth() -> None:
    resp = client.post(
        "/api/v1/admin/evacuation-points",
        json={
            "nama": "Barak Uji",
            "jenis": "gedung_pengungsian",
            "lintang": -7.65,
            "bujur": 110.45,
            "sumber": "Uji",
        },
    )
    assert resp.status_code == 401


def test_admin_crud_lifecycle_and_validation() -> None:
    fake_db = _InMemoryEvacDB()
    app.dependency_overrides[current_active_admin] = _fake_admin
    app.dependency_overrides[get_db] = lambda: fake_db
    try:
        # Validation errors (KTK §7.1)
        bad_lat = client.post(
            "/api/v1/admin/evacuation-points",
            json={
                "nama": "Titik Invalid",
                "jenis": "titik_kumpul",
                "lintang": 120.0,
                "bujur": 110.45,
                "sumber": "Uji",
            },
        )
        assert bad_lat.status_code == 422

        bad_name = client.post(
            "/api/v1/admin/evacuation-points",
            json={
                "nama": "x" * 201,
                "jenis": "titik_kumpul",
                "lintang": -7.65,
                "bujur": 110.45,
                "sumber": "Uji",
            },
        )
        assert bad_name.status_code == 422

        # Create
        created = client.post(
            "/api/v1/admin/evacuation-points",
            json={
                "nama": "Barak Pengungsian Uji",
                "jenis": "gedung_pengungsian",
                "lintang": -7.65,
                "bujur": 110.45,
                "desa_kode": "osm-rel-3815057",
                "kapasitas": 300,
                "sumber": "Input admin uji",
            },
        )
        assert created.status_code == 201
        point_id = created.json()["id"]
        assert created.json()["krb_label"] == "Di luar KRB gunung api"
        assert created.json()["desa_kode"] == "osm-rel-3815057"
        assert created.json()["updated_at"] is not None

        # Patch
        updated = client.patch(
            f"/api/v1/admin/evacuation-points/{point_id}",
            json={"nama": "Barak Pengungsian Uji Revisi", "kapasitas": 450},
        )
        assert updated.status_code == 200
        assert updated.json()["nama"] == "Barak Pengungsian Uji Revisi"
        assert updated.json()["kapasitas"] == 450

        # Delete
        deleted = client.delete(f"/api/v1/admin/evacuation-points/{point_id}")
        assert deleted.status_code == 204

        # 404 after delete
        missing = client.delete(f"/api/v1/admin/evacuation-points/{point_id}")
        assert missing.status_code == 404
    finally:
        app.dependency_overrides.clear()


def test_login_rate_limiter_blocks_after_5_attempts() -> None:
    reset_login_rate_limit()

    from api.core.auth import get_user_manager

    class _RejectingUserManager:
        async def authenticate(self, credentials):
            return None

    app.dependency_overrides[get_user_manager] = lambda: _RejectingUserManager()
    try:
        for _ in range(5):
            r = client.post(
                "/api/v1/auth/jwt/login",
                data={"username": "admin@lorek.local", "password": "wrongpassword"},
                headers={"X-Forwarded-For": "203.0.113.10"},
            )
            assert r.status_code == 400

        blocked = client.post(
            "/api/v1/auth/jwt/login",
            data={"username": "admin@lorek.local", "password": "wrongpassword"},
            headers={"X-Forwarded-For": "203.0.113.10"},
        )
        assert blocked.status_code == 429
        assert "retry-after" in blocked.headers
    finally:
        app.dependency_overrides.clear()
        reset_login_rate_limit()


def test_parse_krb_response_ignores_advisory() -> None:
    assert parse_krb_response(
        {
            "data": {
                "volcano": {"namobj": "MERAPI", "indga": 3},
                "volcano_advisory": {"namobj": "MERAPI", "indga": 2},
            }
        }
    ) == (3, "MERAPI")
    assert parse_krb_response(
        {"data": {"volcano": None, "volcano_advisory": {"namobj": "MERAPI", "indga": 2}}}
    ) == (None, None)


def test_list_villages_endpoint() -> None:
    from api.models.db_models import Village

    class _FakeVillageScalars:
        def all(self):
            return [
                Village(
                    kode="osm-rel-3815057",
                    nama="Tlogolele",
                    kecamatan="Selo",
                    kabupaten="Boyolali",
                    provinsi="Jawa Tengah",
                    centroid_lat=-7.518,
                    centroid_lon=110.416,
                )
            ]

    class _FakeVillageDB:
        def scalars(self, stmt):
            return _FakeVillageScalars()

    app.dependency_overrides[get_db] = lambda: _FakeVillageDB()
    try:
        resp = client.get("/api/v1/villages", params={"q": "Tlogolele", "limit": 10})
        assert resp.status_code == 200
        body = resp.json()
        assert len(body) == 1
        assert body[0]["kode"] == "osm-rel-3815057"
        assert body[0]["nama"] == "Tlogolele"
    finally:
        app.dependency_overrides.clear()
