# LOREK — Lokasi & Rekomendasi Evakuasi Kebencanaan

Dashboard web pendukung pengambilan keputusan untuk BPBD dan relawan dalam mitigasi bencana gempa bumi dan aktivitas gunung api, dibangun untuk **MAGMA API Hackathon 2026 (PVMBG)**.

> **Disclaimer:** Aplikasi ini **bukan kanal peringatan resmi PVMBG**. Seluruh data kejadian gempa bumi dan status aktivitas gunung api ditampilkan apa adanya dari **MAGMA Indonesia, PVMBG** tanpa penafsiran ulang atau perintah evakuasi.

---

## Dokumen Proyek

- [docs/PRD.md](docs/PRD.md) — Kebutuhan produk, ruang lingkup, riset data GIS, dan checklist hasil karya.
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Arsitektur sistem, skema Neon PostgreSQL, kontrak API internal (`/api/v1/*`), dan desain Adapter MAGMA.
- [docs/PLANNING.md](docs/PLANNING.md) — Alur kerja tim, pembagian tugas, dan jadwal build 2 hari + video demo.
- [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md) — Aturan branch, alur PR, Conventional Commits, dan checklist keamanan tim.

---

## Fitur Utama

- **Peta Interaktif Se-Indonesia:** Menampilkan lokasi kejadian gempa bumi, status gunung api, serta layer desa dan titik evakuasi **Jawa Tengah & DIY** menggunakan Leaflet + OpenStreetMap.
- **Daftar Desa Sekitar Kejadian & Ekspor CSV:** Menyusun daftar desa dalam radius analisis pengguna (`5`, `10`, `15`, `20` km) atau radius rekomendasi resmi PVMBG (jika tersedia di API), lengkap dengan opsi ekspor CSV.
- **Titik Evakuasi Terdekat:** Menampilkan gedung pengungsian dan titik kumpul terdekat dari kejadian beserta jenis dan sumber datanya per titik.
- **Panel Admin (CRUD):** Pengelolaan data titik evakuasi dengan autentikasi email & kata sandi (`fastapi-users`).

---

## Tech Stack & Struktur Monorepo

- **Frontend (`/frontend`):** React, Vite, Leaflet (langsung, tanpa `react-leaflet`)
- **Backend (`/api`):** Python, FastAPI, SQLAlchemy, Pydantic, `fastapi-users`, `httpx` (Vercel Serverless)
- **Database:** PostgreSQL (Neon serverless)
- **Preprocessing GIS (`/scripts`, `/data`):** `pyosmium` (sekali jalan di lokal; hasil disimpan di `/data`)

```text
lorek/
├── frontend/       # Aplikasi web React + Vite + Leaflet
├── api/            # Backend FastAPI + Adapter MAGMA + layanan spasial
├── data/           # Hasil preprocessing (GeoJSON desa Jateng + DIY, CSV titik evakuasi)
├── scripts/        # Skrip preprocessing OSM & seed basis data
├── vercel.json     # Konfigurasi routing & excludeFiles Vercel
└── .env.example    # Template environment variable tanpa nilai rahasia
```

---

## Cara Menjalankan (Lokal)

1. **Salin konfigurasi environment:**
   Salin `.env.example` menjadi `.env` dan isi `DATABASE_URL` (Neon PostgreSQL) serta `JWT_SECRET`.
   - Untuk pengembangan tanpa kredensial MAGMA (atau sebelum *technical briefing*), setel `USE_MOCK_MAGMA=true`.
   - Untuk memakai API MAGMA asli, setel `USE_MOCK_MAGMA=false` lalu isi `MAGMA_APP_ID` dan `MAGMA_SECRET_KEY`.
2. **Preprocessing & Seed Database (sekali jalan):**
   Jalankan skrip di `/scripts` untuk mengisi tabel `villages` dan `evacuation_points` di PostgreSQL.
3. **Jalankan Backend (`/api`):**
   ```bash
   cd api
   uv run uvicorn index:app --reload --port 8000
   ```
4. **Jalankan Frontend (`/frontend`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## Lisensi, Atribusi, & Kepatuhan

- **Data kebencanaan:** MAGMA Indonesia, PVMBG
- **Data peta & batas desa:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL 1.0)
- **Geocoding titik evakuasi BPBD:** Geocoding © OpenStreetMap contributors (ODbL), via Nominatim (`nominatim.openstreetmap.org`)
- **Data titik evakuasi pelengkap:** Pemerintah Kabupaten Magelang – Portal Data Jawa Tengah (CC BY) dan fakta dokumen resmi BPBD Jateng/DIY (tercantum per titik)
- **Audit Keamanan Dependensi (KTK §7.2):** Output `pip-audit` dan `npm audit` akan dilampirkan sebelum pengumpulan.
- **Asisten AI (KTK §9):** Dibantu oleh Antigravity / AI coding assistant untuk perancangan arsitektur, struktur proyek, dan penulisan kode dengan peninjauan penuh oleh tim.
