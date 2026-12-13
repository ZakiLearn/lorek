# LOREK — Lokasi & Rekomendasi Evakuasi Kebencanaan

Dashboard web pendukung pengambilan keputusan untuk BPBD dan relawan dalam mitigasi bencana gempa bumi, gerakan tanah, dan aktivitas gunung api, dibangun untuk **MAGMA API Hackathon 2026 (PVMBG)**.

- **Demo Daring (HTTPS):** [https://lorek.solve.my.id](https://lorek.solve.my.id)
- **Tim:** Ridwan Yoga Suryantara (Backend, Data GIS & Keamanan) & Abyan (Frontend, Peta & UI/UX)

> **Disclaimer:** Aplikasi ini **bukan kanal peringatan resmi PVMBG**. Seluruh data kejadian gempa bumi, gerakan tanah, dan status aktivitas gunung api ditampilkan apa adanya dari **MAGMA Indonesia, PVMBG** tanpa penafsiran ulang atau perintah evakuasi.

---

## Dokumen Proyek

- [docs/PRD.md](docs/PRD.md) — Kebutuhan produk, ruang lingkup, riset data GIS, dan checklist hasil karya.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arsitektur sistem, skema Neon PostgreSQL, kontrak API internal (`/api/v1/*`), dan desain Adapter MAGMA.
- [docs/api-magma.md](docs/api-magma.md) — Ringkasan spesifikasi resmi MAGMA Open API v2 & daftar layer WMS `pmbgi:*`.
- [docs/PLANNING.md](docs/PLANNING.md) — Alur kerja tim dan status eksekusi Hari 1–3.
- [CONTRIBUTING.md](CONTRIBUTING.md) — Aturan branch, Conventional Commits, dan checklist keamanan tim.

---

## Fitur Utama

- **Peta Interaktif Se-Indonesia:** Menampilkan lokasi kejadian gempa bumi (termasuk flag `berpotensi_tsunami`), status & laporan gunung api (status, VAR, VEN, VONA), serta gerakan tanah (item berkoordinat `null` tampil di daftar) menggunakan **Leaflet langsung** + OpenStreetMap, dilengkapi **toggle overlay WMS resmi PVMBG** (`pmbgi:KRB_GA_2023_KSP` & `pmbgi:ga_rek`, *default OFF*).
- **Daftar Desa Sekitar Kejadian, Level KRB & Ekspor CSV:** Menyusun daftar desa **Jawa Tengah & DIY** dalam radius analisis pilihan pengguna (`5`, `10`, `15`, `20` km — berlabel *"Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG"*), lengkap dengan teks rekomendasi resmi PVMBG apa adanya (+ catatan sektoral Merapi), label KRB netral (*"Berada di KRB 1/2/3 Gunung X"* / *"Di luar KRB gunung api"*), dan tombol **ekspor CSV**.
- **Titik Evakuasi Terdekat:** Menampilkan gedung pengungsian dan titik kumpul terdekat dari kejadian atau desa yang dipilih beserta jenis, label KRB netral, dan sumber data per titik.
- **Panel Admin (CRUD):** Pengelolaan data titik evakuasi dengan autentikasi email & kata sandi (`fastapi-users` JWT Bearer + rate limit login) dan validasi Pydantic.

---

## Struktur Monorepo

```text
lorek/
├── frontend/       # Aplikasi web React + Vite + Leaflet (langsung, tanpa react-leaflet)
├── api/            # Backend FastAPI + Adapter MAGMA + layanan spasial (Vercel Serverless)
├── data/           # Hasil preprocessing (GeoJSON desa Jateng + DIY, CSV titik evakuasi)
├── scripts/        # Skrip sekali jalan (pyosmium, Nominatim, fetch KRB, seed DB, create admin)
├── tests/          # Pengujian unit & kontrak API (pytest)
├── vercel.json     # Konfigurasi build frontend, routing /api/*, & excludeFiles
└── .env.example    # Template environment variable tanpa nilai rahasia
```

---

## Cara Menjalankan (Lokal)

1. **Salin konfigurasi environment:**
   Salin `.env.example` menjadi `.env` dan isi `DATABASE_URL` (Neon PostgreSQL) serta `JWT_SECRET`.
   - Setel `USE_MOCK_MAGMA=true` untuk pengembangan offline tanpa kredensial MAGMA, atau `USE_MOCK_MAGMA=false` dengan `MAGMA_APP_ID` & `MAGMA_SECRET_KEY`.
2. **Inisialisasi & Seed Database (sekali jalan):**
   ```bash
   python -m venv .venv
   .venv/Scripts/pip install -r scripts/requirements.txt
   .venv/Scripts/python scripts/init_db.py
   .venv/Scripts/python scripts/seed_db.py
   .venv/Scripts/python scripts/create_admin.py --email admin@lorek.id
   ```
3. **Jalankan Backend (`/api`):**
   ```bash
   .venv/Scripts/uvicorn api.index:app --reload --port 8000
   ```
4. **Jalankan Frontend (`/frontend`):**
   ```bash
   cd frontend
   npm ci
   npm run dev
   ```

---

## Audit Keamanan & Pengujian (KTK Bagian 7.2)

| Pemeriksaan | Perintah | Hasil (13 Desember 2026) |
|---|---|---|
| **Dependensi Backend** | `pip-audit -r requirements.txt` | **0 vulnerabilities** (`No known vulnerabilities found`) |
| **Dependensi Frontend** | `npm audit --package-lock-only --omit=dev` | **0 vulnerabilities** (`found 0 vulnerabilities`) |
| **Pemindaian Secret Git** | GitHub Actions `gitleaks detect --source . --redact` | **0 secrets leaked** (lolos otomatis di setiap push/PR `main`) |
| **Pengujian Otomatis API** | `python -m pytest tests/ -v` | **13/13 passed** |
| **Endpoint Live HTTPS** | `GET https://lorek.solve.my.id/api/v1/health` | `200 OK` (`{"status":"ok","magma_mode":"live","db_connected":true}`) |

---

## Daftar Komponen, Versi, Sumber, & Lisensi (P&K Bagian 6.5, KTK Bagian 10.7)

### Backend & Preprocessing (Python 3.12)
| Komponen | Versi | Peran | Sumber | Lisensi |
|---|---|---|---|---|
| FastAPI | `0.167.0` | Framework REST API | PyPI | MIT |
| Uvicorn | `0.56.0` | Server ASGI | PyPI | BSD-3-Clause |
| SQLAlchemy | `2.0.59` | ORM PostgreSQL (sync & async) | PyPI | MIT |
| psycopg (`psycopg[binary]`) | `3.3.10` | Driver PostgreSQL | PyPI | LGPL-3.0 |
| httpx | `0.29.0` | Klien HTTP server-side ke MAGMA | PyPI | BSD-3-Clause |
| Pydantic / pydantic-settings | `2.14.4` / `2.16.4` | Validasi skema & config `.env` | PyPI | MIT |
| fastapi-users | `15.0.5` | Auth admin JWT + Argon2 | PyPI | MIT |
| pyosmium (`osmium`) | `4.4.0` | Preprocessing `java-latest.osm.pbf` (offline) | PyPI | BSD-2-Clause |
| openpyxl | `3.1.5` | Parse XLSX TEA Magelang (offline) | PyPI | MIT |
| pypdf | `5.9.0` | Ekstrak fakta teks PDF BPBD (offline) | PyPI | BSD-3-Clause |
| pip-audit | `2.10.1` | Audit kerentanan dependensi Python | PyPI | Apache-2.0 |

### Frontend (Node.js 22)
| Komponen | Versi | Peran | Sumber | Lisensi |
|---|---|---|---|---|
| React & React DOM | `^19.3.1` | Pustaka UI | npm | MIT |
| React Router DOM | `^7.18.7` | Routing SPA (`/`, `/admin`, `/admin/login`) | npm | MIT |
| Vite | `^8.4.0` | Build tool frontend | npm | MIT |
| TypeScript | `~7.0.2` | Type checking | npm | Apache-2.0 |
| Leaflet | `^1.9.4` | Peta interaktif (langsung, tanpa `react-leaflet`) | npm | BSD-2-Clause |
| Lucide React | `^1.89.0` | Ikon UI | npm | ISC |
| @fontsource/inter | `^5.3.1` | Font UI lokal | npm | SIL OFL 1.1 |

### Dataset & Layanan Sumber Data
| Dataset / Layanan | Tanggal Ambil / Versi | Sumber | Lisensi / Ketentuan |
|---|---|---|---|
| Data Kejadian & Gunung Api (`/api/v2/*`), Level KRB (`my-location`), & Overlay WMS (`pmbgi:KRB_GA_2023_KSP`, `pmbgi:ga_rek`) | Live / 10–13 Des 2026 | MAGMA Indonesia, PVMBG (`https://vsi.esdm.go.id/data`) | Ketentuan Panitia MAGMA API Hackathon 2026 |
| Batas & Centroid Desa Jateng + DIY (`1.306` desa) & Titik Kumpul OSM (`32` titik) | 10 Des 2026 (Geofabrik `java-latest.osm.pbf`) | OpenStreetMap (`openstreetmap.org`) | ODbL 1.0 |
| Tile Peta Dasar & Geocoding Titik BPBD | 10–11 Des 2026 | OpenStreetMap & Nominatim (`nominatim.openstreetmap.org`) | ODbL 1.0 / GPL-2.0+ |
| Tempat Evakuasi Akhir (TEA) Kab. Magelang 2012 & 2017 (`27` titik) | 10 Des 2026 | Pemkab Magelang – Portal Data Jawa Tengah (`data.jatengprov.go.id`) | CC BY 4.0 |
| Fakta Lokasi Pengungsian BPBD Jateng & DIY (`39` titik ter-geocode) | 11 Des 2026 | Pergub DIY No. 62/2020, Perbup Klaten No. 34/2019, Renkon Merapi 2021, Renkon Slamet 2021 | UU No. 28 Tahun 2014 Pasal 42 / Dokumen Resmi BPBD |
| PostgreSQL (Neon) & Vercel | Platform hosting | `neon.tech` & `vercel.com` | Platform hosting (kode dijaga portabel: FastAPI + PostgreSQL standar) |

---

## Atribusi & Kepatuhan (KTK Bagian 8 & Bagian 9)

- **Data kebencanaan:** MAGMA Indonesia, PVMBG
- **Data KRB:** Sumber KRB: Badan Geologi/PVMBG via API MAGMA
- **Data peta & batas desa:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0)
- **Geocoding titik evakuasi BPBD:** Geocoding © OpenStreetMap contributors (ODbL), via Nominatim (`nominatim.openstreetmap.org`)
- **Asisten AI (KTK Bagian 9):**
  - **Antigravity (Google DeepMind)** — digunakan untuk perancangan arsitektur & rencana kerja, penulisan & refactoring kode backend FastAPI/adapter MAGMA/skrip preprocessing GIS, peninjauan kode frontend, pembuatan test otomatis, dan audit kepatuhan/dokumentasi dengan verifikasi dan pengujian penuh oleh tim.
