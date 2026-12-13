# Arsitektur Teknis: LOREK

Dokumen ini adalah acuan teknis (*System Spine*) untuk **LOREK (Lokasi & Rekomendasi Evakuasi Kebencanaan)**, diturunkan dari [PRD.md](PRD.md) v0.2 untuk menjaga konsistensi pengerjaan paralel antara `/api` (backend & data) dan `/frontend` (peta & UI).

---

## 1. Keputusan Arsitektur Utama

| Keputusan | Pilihan | Alasan & Konsekuensi |
|---|---|---|
| **Monorepo** | `/frontend` + `/api` + `/data` + `/scripts` di satu repo `lorek` | Satu deploy Vercel (`vercel.json`), tidak ada masalah sinkronisasi versi lintas repo. |
| **Database** | **Neon PostgreSQL** (hanya database, standar PostgreSQL) | Cold start cepat dengan connection pooling bawaan; tidak memakai auth/storage Neon; portabel (SQLAlchemy standar tanpa fitur proprietary). |
| **Spasial / Radius** | **Centroid Haversine** di Python (`math`) | Nol dependensi `Shapely` di bundle serverless `/api`; target respons `< 1 detik` untuk ribuan desa Jateng + DIY. Layer peta desa di frontend memakai GeoJSON statis ringan atau marker centroid. |
| **Adapter MAGMA** | Modul terisolasi `magma_adapter.py` (`https://vsi.esdm.go.id/data`) | Memetakan respons `/api/v2/*` (`volcano/list`, `status-date`, `var`, `ven`, `vona`, `earthquake-tsunami`, `ground-movement`) ke model internal; mendukung `USE_MOCK_MAGMA=true` untuk dev offline. |
| **State Serverless** | Cache & token MAGMA disimpan di **Neon PostgreSQL** | Function Vercel bersifat *stateless*. Menyimpan `magma_token` (berlaku hingga `expired_at`, login ulang maks 1x/jam per KTK Bagian 3.2) dan `magma_cache` (TTL 1–2 menit, tanpa cron) di DB mencegah panggilan API berulang; data KRB statis disimpan langsung di `villages` & `evacuation_points`. |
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
├── data/                       # Hasil preprocessing (di-commit sesuai KTK Bagian 10.2)
│   ├── desa_jateng_diy.geojson # Centroid & atribut desa Jateng + DIY (OSM ODbL)
│   ├── titik_evakuasi_osm.csv
│   ├── titik_evakuasi_magelang.csv
│   └── titik_evakuasi_bpbd.csv # Ekstrak fakta dokumen resmi BPBD (Bagian 9.1.3a)
├── scripts/                    # Skrip sekali jalan (tidak masuk runtime Vercel)
│   ├── preprocess_osm.py       # pyosmium: filter Geofabrik java-latest.osm.pbf
│   ├── geocode_bpbd.py         # Nominatim OSM (1 req/s, cache lokal, lokasi_perkiraan=true)
│   ├── fetch_krb.py            # Sekali jalan: /api/public/geohazard/my-location → krb_level & krb_gunung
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
   - `krb_level` (INTEGER, NULLABLE — level KRB `1..3` dari `volcano.indga`, diisi sekali oleh `scripts/fetch_krb.py`)
   - `krb_gunung` (TEXT, NULLABLE — nama gunung api dari `volcano.namobj`, `NULL` jika di luar KRB)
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
   - `krb_level` (INTEGER, NULLABLE — level KRB `1..3` dari `volcano.indga`, diisi sekali oleh `scripts/fetch_krb.py`)
   - `krb_gunung` (TEXT, NULLABLE — nama gunung api dari `volcano.namobj`, `NULL` jika di luar KRB)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

3. **`users`** (dikelola `fastapi-users`)
   - `id` (UUID, PK), `email` (UNIQUE), `hashed_password`, `is_active`, `is_superuser`, `is_verified`, `created_at`.

4. **`magma_cache`**
   - `kunci` (TEXT, PK — mis. `"earthquakes"`, `"volcanoes"`, `"ground_movements"`, `"vonas"`)
   - `payload` (JSONB, NOT NULL — array model internal)
   - `diambil_pada` (TIMESTAMPTZ, NOT NULL)
   - `kedaluwarsa_pada` (TIMESTAMPTZ, NOT NULL — TTL 1–2 menit; batas `/api/v2` = 60/menit & 5.000/hari per `app_id`)

5. **`magma_token`**
   - `id` (INTEGER, PK, DEFAULT `1`)
   - `token` (TEXT, NOT NULL — hanya dibaca server, tidak pernah keluar ke API/frontend)
   - `diperoleh_pada` (TIMESTAMPTZ, NOT NULL)
   - `expired_at` (TIMESTAMPTZ, NOT NULL — masa langganan `app_id`; dipakai ulang hingga `expired_at` atau `401`, login ulang paling cepat 1x/jam)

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
Mengembalikan daftar kejadian gempa bumi, gunung api (status, VAR, VEN, VONA), dan gerakan tanah se-Indonesia (dari cache Neon atau fetch MAGMA jika cache kedaluwarsa).
```json
{
  "source": "MAGMA Indonesia, PVMBG",
  "disclaimer": "Aplikasi ini bukan kanal peringatan resmi PVMBG.",
  "fetched_at": "2026-12-10T20:00:00+07:00",
  "is_stale": false,
  "earthquakes": [
    {
      "id": "eq-001",
      "terjadi_pada": "2026-12-10T19:15:00+07:00",
      "lintang": -7.85,
      "bujur": 110.35,
      "magnitudo": 4.2,
      "kedalaman_km": 12.0,
      "intensitas": "III MMI",
      "berpotensi_tsunami": false,
      "wilayah_teks": "15 km Tenggara Bantul, DIY",
      "in_coverage_area": true,
      "sumber": "MAGMA Indonesia, PVMBG",
      "diterbitkan_pada": "2026-12-10T19:18:00+07:00"
    }
  ],
  "volcanoes": [
    {
      "id": "MER",
      "code": "MER",
      "nama_gunung": "Merapi",
      "lintang": -7.542,
      "bujur": 110.442,
      "ga_status": 3,
      "status_resmi": "Level III (Siaga)",
      "rekomendasi_resmi": "Potensi bahaya saat ini berupa guguran lava dan awanpanas pada sektor selatan-barat daya meliputi Sungai Boyong sejauh maksimal 5 km...",
      "tanggal_laporan": "2026-12-10",
      "catatan_sektoral": "Rekomendasi Merapi bersifat sektoral per alur sungai, bukan satu lingkaran.",
      "in_coverage_area": true,
      "diperbarui_pada": "2026-12-10T18:00:00+07:00",
      "sumber": "MAGMA Indonesia, PVMBG"
    }
  ],
  "ground_movements": [
    {
      "id": "gm-001",
      "judul": "Tanggapan Gerakan Tanah Kab. Magelang",
      "terjadi_pada": "2026-12-10T10:00:00+07:00",
      "lintang": null,
      "bujur": null,
      "provinsi": "Jawa Tengah",
      "kabupaten_kota": "Magelang",
      "kecamatan": "Salaman",
      "kelurahan": null,
      "rekomendasi": "Waspada saat hujan lebat...",
      "in_coverage_area": true,
      "sumber": "MAGMA Indonesia, PVMBG"
    }
  ],
  "vonas": [
    {
      "uuid": "vona-001",
      "noticenumber": "2026MER001",
      "volcano_code": "MER",
      "volcano_name": "Merapi",
      "lintang": -7.542,
      "bujur": 110.442,
      "cu_code": "ORANGE",
      "issued_utc": "2026-12-10T11:00:00Z",
      "sumber": "MAGMA Indonesia, PVMBG"
    }
  ]
}
```
> **Aturan `in_coverage_area`:** Bernilai `true` jika berada di wilayah Jateng + DIY. Jika `false`, frontend tetap menampilkan pin di peta tetapi menampilkan catatan: *"Data desa belum tersedia untuk wilayah ini"*.
> **Aturan `ground_movements`:** Item dengan `lintang`/`bujur` `null` **hanya** ditampilkan di daftar kejadian, tidak diberi pin di peta.
> **Aturan `is_stale`:** Jika panggilan ke MAGMA gagal saat cache kedaluwarsa, backend mengembalikan data cache terakhir dengan `"is_stale": true` agar frontend menampilkan label *"Data tersimpan per [waktu], bukan data terkini"* (KTK Bagian 8.4).

### 4.3 `GET /api/v1/analysis/nearby`
Menghitung daftar desa di sekitar koordinat kejadian + titik evakuasi terdekat beserta status KRB netral (`krb_level`, `krb_gunung`) dari tabel `villages` dan `evacuation_points`.
- **Query Params:**
  - `lat` (float, wajib, `-90..90`)
  - `lon` (float, wajib, `-180..180`)
  - `radius_km` (float, pilihan `5`, `10`, `15`, `20`, maks `50`)
  - `evac_limit` (int, default `15`, maks `50`)
- **Response (`200 OK`):**
```json
{
  "query": {
    "lat": -7.542,
    "lon": 110.442,
    "radius_km": 10.0,
    "radius_label": "Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG"
  },
  "krb_source": "Sumber KRB: Badan Geologi/PVMBG via API MAGMA",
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
      "distance_km": 6.88,
      "krb_level": 3,
      "krb_gunung": "MERAPI",
      "krb_label": "Berada di KRB 3 Gunung MERAPI"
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
      "krb_level": null,
      "krb_gunung": null,
      "krb_label": "Di luar KRB gunung api",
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

## 5. Strategi Adapter MAGMA (`https://vsi.esdm.go.id/data`)

```text
[Router /api/v1/events]
         │
         ▼
[Cache Manager (Neon magma_cache, TTL 1-2 menit)]
         │ (jika kedaluwarsa)
         ▼
[magma_adapter.py]
   ├── jika USE_MOCK_MAGMA=true  ──► Baca api/adapters/fixtures/*.json
   └── jika USE_MOCK_MAGMA=false ──► Cek magma_token (reuse hingga expired_at atau 401;
                                     POST /api/login/stakeholder?app_id=...&secret_key=...
                                     maks 1x/jam, JANGAN log URL login!)
                                 ──► Panggil /api/v2/* (60 req/menit, 5.000/hari)
                                 ──► Petakan ke EarthquakeEvent, VolcanoStatus,
                                     GroundMovementEvent, VonaNotice
```

**Catatan Penting:**
1. Jangan pernah mencatat URL login lengkap (karena `app_id` & `secret_key` ada di query string) ke log server.
2. Endpoint `/api/public/geohazard/my-location?lat=&lng=` hanya dipanggil oleh `scripts/fetch_krb.py` secara offline ke kolom `krb_level` & `krb_gunung` di tabel `villages` dan `evacuation_points`, **bukan** saat halaman dibuka.

---

## 6. Guardrail Keamanan & Kepatuhan Lomba (KTK Bagian 7, Bagian 8, Bagian 10)

1. **Kredensial:** `MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, `DATABASE_URL`, dan `JWT_SECRET` hanya di environment variable server, dan URL login MAGMA tidak boleh masuk log. Wajib cek `gitleaks` / secret scan sebelum commit.
2. **Polling & Rate Limit:** Frontend dilarang polling `< 3 detik` (default `≥ 60 detik` atau muat ulang manual). Backend memakai cache PostgreSQL TTL 1–2 menit (batas `/api/v2`: 60/menit & 5.000/hari) dan tidak memakai cron.
3. **Header & Validasi:** CORS dibatasi ke origin frontend, tambahkan `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, dan rate limit pada `/api/v1/auth/jwt/login`.
4. **Kepatuhan Istilah & UI (F-15, F-16):**
   - Tidak ada logo PVMBG/Badan Geologi/ESDM.
   - Tidak ada label buatan seperti `"desa berbahaya"`, `"desa terdampak"`, `"aman"`, atau `"tidak aman"`, dan tidak ada kalimat perintah evakuasi.
   - Label KRB memakai format netral: *"Berada di KRB 1/2/3 Gunung X"* atau *"Di luar KRB gunung api"*.
   - Radius pilihan user diberi label *"Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG"*; teks rekomendasi resmi ditampilkan apa adanya (dengan catatan sektoral Merapi).
   - Setiap tampilan menampilkan *"MAGMA Indonesia, PVMBG"*, waktu pembaruan, *"Aplikasi ini bukan kanal peringatan resmi PVMBG"*, *"© OpenStreetMap contributors"*, *"Geocoding © OpenStreetMap contributors (ODbL), via Nominatim"*, dan *"Sumber KRB: Badan Geologi/PVMBG via API MAGMA"*.
5. **Audit Dependensi:** Sebelum submit, jalankan `pip-audit` (backend) dan `npm audit` (frontend) dan lampirkan hasilnya di dokumentasi.
