# Arsitektur Teknis: LOREK

Dokumen ini adalah acuan teknis (*System Spine*) untuk **LOREK (Lokasi & Rekomendasi Evakuasi Kebencanaan)**, diturunkan dari [PRD.md](PRD.md) v0.2 untuk menjaga konsistensi pengerjaan paralel antara `/api` (backend & data) dan `/frontend` (peta & UI).

---

## 1. Keputusan Arsitektur Utama

| Keputusan | Pilihan | Alasan & Konsekuensi |
|---|---|---|
| **Monorepo** | `/frontend` + `/api` + `/data` + `/scripts` di satu repo `lorek` | Satu deploy Vercel (`vercel.json`), tidak ada masalah sinkronisasi versi lintas repo. |
| **Database** | **Neon PostgreSQL** (hanya database, standar PostgreSQL) | Cold start cepat dengan connection pooling bawaan; tidak memakai auth/storage Neon; portabel (SQLAlchemy standar tanpa fitur proprietary). |
| **Spasial / Radius** | **Centroid Haversine** di Python (`math`) | Nol dependensi `Shapely` di bundle serverless `/api`; target respons `< 1 detik` untuk ribuan desa Jateng + DIY. Layer peta desa di frontend memakai GeoJSON statis ringan atau marker centroid. |
| **Adapter MAGMA** | Modul terisolasi `magma_adapter.py` + `USE_MOCK_MAGMA=true` | Dokumentasi endpoint resmi MAGMA baru dibuka saat *technical briefing*. Frontend & layanan spasial dikunci ke model internal (`EarthquakeEvent`, `VolcanoStatus`) dan bisa langsung jalan dengan fixture realistis. |
| **State Serverless** | Cache & token MAGMA disimpan di **Neon PostgreSQL** | Function Vercel bersifat *stateless*. Menyimpan `magma_token` (pakai ulang ±1 jam, maks 1 login/jam per KTK §3.2) dan `magma_cache` (TTL 1–2 menit, tanpa cron) di DB mencegah login berulang. |
| **Auth Admin** | `fastapi-users` (JWT bearer + email/password) | Open source (MIT), hashing kata sandi bawaan, validasi sesi standar untuk CRUD titik evakuasi. |

---

## 2. Topologi Sistem & Struktur Repo

```text
lorek/
├── frontend/                   # React + Vite + Leaflet (langsung, tanpa react-leaflet)
│   ├── public/data/            # Opsional: GeoJSON batas desa ringan (statis)
│   └── src/
│       ├── api/                # Klien fetch ke /api/v1/* (hanya API internal)
│       ├── components/         # Peta Leaflet, panel kejadian, daftar desa, titik evakuasi, disclaimer
│       └── pages/              # Dashboard utama & halaman Admin CRUD
├── api/                        # FastAPI (Vercel Python Serverless Function)
│   ├── index.py                # Entrypoint ASGI untuk Vercel
│   ├── core/                   # Config (.env), security headers, DB session (Neon)
│   ├── adapters/
│   │   ├── magma_adapter.py    # Satu-satunya modul yang memanggil API MAGMA
│   │   └── fixtures/           # Data contoh model internal saat USE_MOCK_MAGMA=true
│   ├── models/                 # Model SQLAlchemy & skema Pydantic
│   ├── services/               # Haversine, cache manager, token manager, admin CRUD
│   └── routers/                # Endpoint /api/v1/*
├── data/                       # Hasil preprocessing (di-commit sesuai KTK §10.2)
│   ├── desa_jateng_diy.geojson # Centroid & atribut desa Jateng + DIY (OSM ODbL)
│   ├── titik_evakuasi_osm.csv
│   ├── titik_evakuasi_magelang.csv
│   ├── titik_evakuasi_bpbd.csv # Ekstrak fakta dokumen resmi BPBD (§9.1.3a)
│   └── gunung_api_jateng.csv   # Fallback koordinat puncak gunung api Jateng
├── scripts/                    # Skrip sekali jalan (tidak masuk runtime Vercel)
│   ├── preprocess_osm.py       # pyosmium: filter Geofabrik java-latest.osm.pbf
│   ├── geocode_bpbd.py         # Nominatim OSM (1 req/s, cache lokal, lokasi_perkiraan=true)
│   └── seed_db.py              # Seed villages & evacuation_points ke Neon
├── vercel.json                 # Routing /api/* → FastAPI, /* → frontend; excludeFiles untuk data/ & scripts/
└── .env.example                # Template environment variable tanpa nilai rahasia
```

> **Catatan Bundle Vercel:** `vercel.json` wajib menyertakan `excludeFiles` untuk `data/**`, `scripts/**`, dan `docs/**` agar ukuran Python function tetap jauh di bawah batas 250 MB / 500 MB.

---

## 3. Skema Basis Data (Neon PostgreSQL)

1. **`villages`** (diisi sekali oleh `seed_db.py`, ±8.500+ desa Jateng & DIY)
   - `kode` (TEXT, PK — kode relasi OSM / wilayah)
   - `nama` (TEXT, NOT NULL)
   - `kecamatan` (TEXT, NOT NULL)
   - `kabupaten` (TEXT, NOT NULL)
   - `provinsi` (TEXT, NOT NULL — `"Jawa Tengah"` atau `"DIY"`)
   - `centroid_lat` (DOUBLE PRECISION, NOT NULL)
   - `centroid_lon` (DOUBLE PRECISION, NOT NULL)
   - *Indeks:* `(provinsi)`, `(centroid_lat, centroid_lon)` untuk *bounding-box pre-filter* sebelum Haversine.

2. **`evacuation_points`** (diisi oleh `seed_db.py` + CRUD admin)
   - `id` (UUID, PK)
   - `nama` (VARCHAR(200), NOT NULL)
   - `jenis` (ENUM: `gedung_pengungsian`, `titik_kumpul`, `lainnya`)
   - `lintang` (DOUBLE PRECISION, NOT NULL, CHECK `-90..90`)
   - `bujur` (DOUBLE PRECISION, NOT NULL, CHECK `-180..180`)
   - `lokasi_perkiraan` (BOOLEAN, DEFAULT `false`)
   - `desa_kode` (TEXT, NULLABLE, FK → `villages.kode`)
   - `alamat` (TEXT, NULLABLE)
   - `kapasitas` (INTEGER, NULLABLE)
   - `sumber` (TEXT, NOT NULL — wajib mencantumkan sumber per titik)
   - `sumber_url` (TEXT, NULLABLE)
   - `lisensi` (TEXT, NOT NULL — mis. `"ODbL 1.0"`, `"CC BY 4.0"`, `"UU 28/2014 Pasal 42"`, `"Input admin"`)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

3. **`users`** (dikelola `fastapi-users`)
   - `id` (UUID, PK), `email` (UNIQUE), `hashed_password`, `is_active`, `is_superuser`, `is_verified`, `created_at`.

4. **`magma_cache`**
   - `kunci` (TEXT, PK — mis. `"earthquakes"`, `"volcanoes"`)
   - `payload` (JSONB, NOT NULL — array model internal `EarthquakeEvent` / `VolcanoStatus`)
   - `diambil_pada` (TIMESTAMPTZ, NOT NULL)
   - `kedaluwarsa_pada` (TIMESTAMPTZ, NOT NULL — TTL default 90 detik, disesuaikan setelah briefing)

5. **`magma_token`**
   - `id` (INTEGER, PK, DEFAULT `1`)
   - `token` (TEXT, NOT NULL — hanya dibaca server, tidak pernah keluar ke API/frontend)
   - `diperoleh_pada` (TIMESTAMPTZ, NOT NULL)
   - `kedaluwarsa_pada` (TIMESTAMPTZ, NOT NULL — ±55–60 menit; batas login maks 1x/jam)

---

## 4. Kontrak API Internal (`/api/v1/*`)

Semua endpoint di bawah ini adalah **kontrak internal** antara `/frontend` dan `/api`. Frontend **tidak boleh** memanggil API MAGMA secara langsung.

### 4.1 `GET /api/v1/health`
Memeriksa status layanan dan mode adapter (`mock` vs `live`).
```json
{
  "status": "ok",
  "magma_mode": "mock",
  "db_connected": true
}
```

### 4.2 `GET /api/v1/events`
Mengembalikan daftar kejadian gempa bumi dan status gunung api se-Indonesia (dari cache Neon atau fetch MAGMA jika cache kedaluwarsa).
```json
{
  "source": "MAGMA Indonesia, PVMBG",
  "disclaimer": "Aplikasi ini bukan kanal peringatan resmi PVMBG.",
  "fetched_at": "2026-12-10T01:00:00+07:00",
  "is_stale": false,
  "earthquakes": [
    {
      "id": "eq-001",
      "terjadi_pada": "2026-12-10T00:15:00+07:00",
      "lintang": -7.85,
      "bujur": 110.35,
      "magnitudo": 4.2,
      "kedalaman_km": 12.0,
      "wilayah_teks": "15 km Tenggara Bantul, DIY",
      "in_coverage_area": true,
      "sumber": "MAGMA Indonesia, PVMBG",
      "diterbitkan_pada": "2026-12-10T00:18:00+07:00"
    }
  ],
  "volcanoes": [
    {
      "id": "vol-merapi",
      "nama_gunung": "Merapi",
      "lintang": -7.5407,
      "bujur": 110.4457,
      "status_resmi": "Level III (Siaga)",
      "rekomendasi_resmi": "Potensi bahaya saat ini berupa guguran lava dan awanpanas...",
      "radius_rekomendasi_km": 7.0,
      "in_coverage_area": true,
      "diperbarui_pada": "2026-12-10T00:00:00+07:00",
      "sumber": "MAGMA Indonesia, PVMBG"
    }
  ]
}
```
> **Aturan `in_coverage_area`:** Bernilai `true` jika berada di bounding box/wilayah Jateng + DIY. Jika `false`, frontend tetap menampilkan pin di peta tetapi menampilkan catatan: *"Data desa belum tersedia untuk wilayah ini"*.
> **Aturan `is_stale`:** Jika panggilan ke MAGMA gagal saat cache kedaluwarsa, backend boleh mengembalikan data cache terakhir dengan `"is_stale": true` agar frontend menampilkan label *"Data tersimpan per [waktu], bukan data terkini"* (KTK §8.4).

### 4.3 `GET /api/v1/analysis/nearby`
Menghitung daftar desa di sekitar koordinat kejadian + titik evakuasi terdekat.
- **Query Params:**
  - `lat` (float, wajib, `-90..90`)
  - `lon` (float, wajib, `-180..180`)
  - `radius_km` (float, pilihan `5`, `10`, `15`, `20`, atau nilai `radius_rekomendasi_km` resmi; maks `50`)
  - `radius_type` (`"user"` | `"official_pvmbg"`, default `"user"`)
  - `evac_limit` (int, default `15`, maks `50`)
- **Response (`200 OK`):**
```json
{
  "query": {
    "lat": -7.5407,
    "lon": 110.4457,
    "radius_km": 7.0,
    "radius_type": "official_pvmbg",
    "radius_label": "Radius rekomendasi resmi PVMBG"
  },
  "in_coverage_area": true,
  "villages": [
    {
      "kode": "osm-123456",
      "nama": "Glagaharjo",
      "kecamatan": "Cangkringan",
      "kabupaten": "Sleman",
      "provinsi": "DIY",
      "centroid_lat": -7.6012,
      "centroid_lon": 110.4589,
      "distance_km": 6.88
    }
  ],
  "evacuation_points": [
    {
      "id": "uuid-...",
      "nama": "Barak Pengungsian Gayamharjo",
      "jenis": "gedung_pengungsian",
      "lintang": -7.6321,
      "bujur": 110.4612,
      "lokasi_perkiraan": false,
      "alamat": "Desa Gayamharjo, Cangkringan",
      "kapasitas": 250,
      "sumber": "Pergub DIY No. 62 Tahun 2020, Tabel 5.6",
      "sumber_url": "https://peraturan.bpk.go.id/...",
      "lisensi": "UU 28/2014 Pasal 42",
      "distance_km": 10.31
    }
  ]
}
```

### 4.4 `GET /api/v1/evacuation-points`
Mengembalikan seluruh titik evakuasi Jateng + DIY (untuk layer peta Leaflet & tabel admin), mendukung filter opsional `?jenis=...&q=...`.

### 4.5 Autentikasi & Admin CRUD (`/api/v1/auth/*` & `/api/v1/admin/*`)
- `POST /api/v1/auth/jwt/login` — Login admin (email + password, form-urlencoded standar `fastapi-users`), mengembalikan `access_token`.
- `POST /api/v1/admin/evacuation-points` — Tambah titik evakuasi (wajib Bearer token). Validasi Pydantic: `nama` ≤ 200 char, `lintang` `-90..90`, `bujur` `-180..180`, `sumber` wajib.
- `PATCH /api/v1/admin/evacuation-points/{id}` — Ubah titik evakuasi (wajib Bearer token).
- `DELETE /api/v1/admin/evacuation-points/{id}` — Hapus titik evakuasi (wajib Bearer token).

---

## 5. Strategi Adapter MAGMA (Pra-Briefing vs Pasca-Briefing)

```text
[Router /api/v1/events]
         │
         ▼
[Cache Manager (Neon magma_cache)]
         │ (jika kedaluwarsa)
         ▼
[magma_adapter.py]
   ├── jika USE_MOCK_MAGMA=true  ──► Baca api/adapters/fixtures/*.json
   └── jika USE_MOCK_MAGMA=false ──► Ambil/refresh magma_token (maks 1x/jam)
                                     ──► Panggil endpoint resmi MAGMA (httpx)
                                     ──► Petakan JSON MAGMA → EarthquakeEvent & VolcanoStatus
```

Saat dokumentasi resmi API MAGMA dibagikan di *technical briefing*, tim **hanya perlu mengubah isi `magma_adapter.py`** (dan menyetel `USE_MOCK_MAGMA=false` + `MAGMA_APP_ID` / `MAGMA_SECRET_KEY` di `.env` / Vercel Env Vars) tanpa mengubah frontend maupun layanan spasial.

---

## 6. Guardrail Keamanan & Kepatuhan Lomba (KTK §7, §8, §10)

1. **Kredensial:** `MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, `DATABASE_URL`, dan `JWT_SECRET` hanya di environment variable server. Wajib cek `gitleaks` / secret scan sebelum commit.
2. **Polling & Rate Limit:** Frontend dilarang polling `< 3 detik` (default `≥ 60 detik` atau muat ulang manual). Backend memakai cache PostgreSQL TTL 1–2 menit dan tidak memakai cron.
3. **Header & Validasi:** CORS dibatasi ke origin frontend, tambahkan `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, dan rate limit pada `/api/v1/auth/jwt/login`.
4. **Kepatuhan Istilah & UI (F-15, F-16):**
   - Tidak ada logo PVMBG/Badan Geologi/ESDM.
   - Tidak ada label buatan seperti `"desa berbahaya"` / `"desa terdampak"` dan tidak ada kalimat perintah evakuasi.
   - Radius pilihan user diberi label *"Radius analisis pengguna, bukan rekomendasi resmi"*.
   - Setiap tampilan menampilkan *"MAGMA Indonesia, PVMBG"*, waktu pembaruan, *"Aplikasi ini bukan kanal peringatan resmi PVMBG"*, dan *"© OpenStreetMap contributors"* (serta *"Geocoding © OpenStreetMap contributors (ODbL), via Nominatim"* untuk titik hasil geocoding Nominatim).
5. **Audit Dependensi:** Sebelum submit, jalankan `pip-audit` (backend) dan `npm audit` (frontend) dan lampirkan hasilnya di dokumentasi.
