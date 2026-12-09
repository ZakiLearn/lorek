# Rencana Kerja & Workflow A–Z: LOREK

Dokumen ini adalah panduan eksekusi harian untuk **Ridwan** (Backend & Data) dan **Abyan** (Frontend & Peta) dengan target **build selesai dalam 2 hari (10–11 Desember 2026)**, sehingga **12–13 Desember** fokus untuk audit keamanan, dokumentasi, dan **video demo** sebelum batas pengumpulan (sebelum 14 Desember 2026).

---

## 1. Pembagian Peran & Aturan Kerja

| Peran | Penanggung Jawab | Branch Git | Ruang Lingkup |
|---|---|---|---|
| **Backend, Data GIS & Keamanan** | **Ridwan** | `feat/api-*` | `/api` (FastAPI), Neon PostgreSQL, `/scripts` (`pyosmium`, Nominatim OSM, seed), `magma_adapter.py`, layanan Haversine, `fastapi-users`, deploy Vercel, `pip-audit`, `gitleaks`. |
| **Frontend, Peta & Video Demo** | **Abyan** | `feat/ui-*` | `/frontend` (React + Vite + **Leaflet langsung**), peta se-Indonesia, panel desa + **ekspor CSV**, titik evakuasi terdekat, halaman Admin CRUD, kepatuhan label/disclaimer, `npm audit`, **video demo**. |

**Aturan Kerja Paralel:**
1. Kontrak JSON antara `/frontend` dan `/api` mengacu penuh ke [ARCHITECTURE.md](ARCHITECTURE.md) §4.
2. Sebelum docs API MAGMA keluar (atau saat dev), backend berjalan dengan `USE_MOCK_MAGMA=true` agar frontend tidak perlu menunggu.
3. Branch `main` harus selalu bisa di-build; merge ke `main` setiap selesai 1 Phase. Jangan pernah commit `.env`, `data-riset/`, atau `*.osm.pbf`.

---

## 2. Workflow A–Z (Hari 1 – Hari 3)

### HARI 1 — Kamis, 10 Desember 2026 (Fondasi, Peta Kejadian & Analisis Spasial)

#### Phase A — Briefing, Setup Monorepo & Skema Database
- **Bersama:**
  - [ ] Ikuti *technical briefing* MAGMA API, catat endpoint resmi, batas rate limit, TTL cache, serta konfirmasi panitia soal hosting (Vercel + Neon) dan dokumen resmi BPBD.
- **Backend (Ridwan):**
  - [ ] Buat kerangka `/api` (FastAPI), `vercel.json` (dengan `excludeFiles` untuk `data/**`, `scripts/**`, `docs/**`), dan `.env.example`.
  - [ ] Setup database **Neon PostgreSQL** (hanya DB) dan buat 5 tabel: `villages`, `evacuation_points`, `users`, `magma_cache`, `magma_token`.
  - [ ] Implementasi `GET /api/v1/health`.
- **Frontend (Abyan):**
  - [ ] Buat kerangka `/frontend` (React + Vite + Leaflet langsung, tanpa `react-leaflet`).
  - [ ] Siapkan layout responsif (posko desktop & ponsel relawan) lengkap dengan footer/banner wajib: *"MAGMA Indonesia, PVMBG"*, *"© OpenStreetMap contributors"*, dan *"Aplikasi ini bukan kanal peringatan resmi PVMBG"*.
- *Target Phase A:* `/api/v1/health` mengembalikan `db_connected: true` dan halaman awal `/frontend` jalan di lokal.

#### Phase B — Data OSM Jateng+DIY, Adapter Mock & Peta Kejadian
- **Backend (Ridwan):**
  - [ ] Jalankan `scripts/preprocess_osm.py` (`pyosmium` pada `java-latest.osm.pbf`) → hasilkan `data/desa_jateng_diy.geojson` (centroid) dan `data/titik_evakuasi_osm.csv`.
  - [ ] Seed awal `villages`, `titik_evakuasi_osm.csv`, dan TEA Magelang 2012/2017 (27 titik berkoordinat) ke Neon.
  - [ ] Implementasi `magma_adapter.py` mode `USE_MOCK_MAGMA=true` (fixture JSON realistis) + `GET /api/v1/events` dan `GET /api/v1/evacuation-points`.
  - [ ] Implementasi `GET /api/v1/analysis/nearby` (bounding-box + Haversine Python `math`, tanpa `Shapely`).
- **Frontend (Abyan):**
  - [ ] Tampilkan peta Leaflet se-Indonesia dengan marker gempa bumi & gunung api dari `/api/v1/events` (status resmi verbatim, tanpa logo PVMBG/ESDM).
  - [ ] Implementasi klik kejadian → tampilkan lingkaran radius (`5`, `10`, `15`, `20` km berlabel *"Radius analisis pengguna, bukan rekomendasi resmi"* + radius resmi PVMBG jika ada) dan panggil `/api/v1/analysis/nearby`.
  - [ ] Tampilkan catatan *"Data desa belum tersedia untuk wilayah ini"* untuk kejadian di luar Jateng + DIY.
- *Target Phase B:* Klik kejadian di peta mock langsung menampilkan daftar desa dan titik evakuasi terdekat `< 1 detik` di lokal.

#### Phase C — Adapter Live MAGMA, Panel Lengkap & Sync Hari 1
- **Backend (Ridwan):**
  - [ ] Petakan endpoint & field API MAGMA asli ke `magma_adapter.py` (pasca-briefing), aktifkan `magma_token` (reuse ±1 jam) & `magma_cache` (TTL 1–2 menit) di Neon, serta flag `is_stale`.
- **Frontend (Abyan):**
  - [ ] Rapikan panel daftar desa (nama, kecamatan, kabupaten, provinsi, jarak) dan panel titik evakuasi terdekat (lengkap dengan jenis & sumber per titik).
- **Sync Check 1 (Malam Hari 1):**
  - [ ] Merge `feat/api-*` dan `feat/ui-*` ke `main`, lalu uji integrasi lokal ujung-ke-ujung (`/frontend` ↔ `/api` ↔ Neon).

---

### HARI 2 — Jumat, 11 Desember 2026 (Data BPBD Nominatim, CSV, Admin CRUD & Deploy)

#### Phase D — Geocoding BPBD (Nominatim OSM) & Ekspor CSV
- **Backend (Ridwan):**
  - [ ] Ekstrak fakta dokumen resmi BPBD Jateng & DIY ([PRD.md](PRD.md) §9.1.3a) ke CSV input (`nama, alamat, desa, kecamatan, kabupaten, sumber`).
  - [ ] Jalankan `scripts/geocode_bpbd.py` via **Nominatim OSM** (maks `1 req/detik`, `User-Agent: lorek-hackathon`, cache lokal, output `lat, lon, status` [`ketemu`/`meleset ke desa`/`tidak ketemu`], `lokasi_perkiraan=true`).
  - [ ] Cek manual hasil geocoding di peta OSM (**dilarang** ambil koordinat dari Google Maps atau AI tanpa verifikasi), lalu simpan `data/titik_evakuasi_bpbd.csv` dan jalankan `seed_db.py` ke Neon.
- **Frontend (Abyan):**
  - [ ] Tambahkan tombol **ekspor daftar desa sebagai CSV** di panel daftar desa.
  - [ ] Tambahkan indikator kesegaran data (`is_stale`: *"Data tersimpan per [waktu], bukan data terkini"*), toggle layer peta, dan atribusi `"Geocoding © OpenStreetMap contributors (ODbL), via Nominatim"`.
- *Target Phase D:* Data BPBD terverifikasi sudah masuk Neon dan fitur publik (peta, radius, desa, ekspor CSV, titik evakuasi) selesai 100%.

#### Phase E — Autentikasi Admin & CRUD Titik Evakuasi
- **Backend (Ridwan):**
  - [ ] Implementasi login admin `fastapi-users` (`POST /api/v1/auth/jwt/login` + rate limit) dan buat akun admin awal.
  - [ ] Implementasi `POST/PATCH/DELETE /api/v1/admin/evacuation-points` dengan validasi Pydantic (`nama` ≤ 200 char, rentang lat/lon, `sumber` wajib) serta header keamanan (CORS, `X-Content-Type-Options`, `X-Frame-Options`).
- **Frontend (Abyan):**
  - [ ] Bangun halaman **Admin Login** dan **Admin CRUD Titik Evakuasi** (daftar, tambah, ubah, hapus, termasuk klik peta/input koordinat untuk mengisi titik BPBD berstatus `tidak ketemu` + opsional tombol *"cari alamat"* Nominatim).
- *Target Phase E:* Admin bisa login dan CRUD titik evakuasi, dan perubahan langsung tampil di peta utama.

#### Phase F — Deploy Vercel HTTPS & Feature Freeze
- **Backend (Ridwan):**
  - [ ] Deploy monorepo ke **Vercel** (HTTPS), set environment variables (`DATABASE_URL`, `JWT_SECRET`, `MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, `USE_MOCK_MAGMA=false`).
  - [ ] Verifikasi ukuran bundle serverless (`excludeFiles`), cold start, dan koneksi Neon + MAGMA live.
- **Frontend (Abyan):**
  - [ ] Uji seluruh skenario di URL Vercel HTTPS (desktop & mobile).
- **Sync Check 2 (Malam Hari 2 — Feature Freeze):**
  - [ ] Semua fitur MVP selesai dan berjalan stabil di URL Vercel HTTPS.

---

### HARI 3 — Sabtu, 12 Desember 2026 (Audit Keamanan, Video Demo & Submit)

#### Phase G — Audit Keamanan & Kepatuhan Lomba
- **Backend (Ridwan):**
  - [ ] Jalankan `pip-audit`, simpan hasilnya untuk dokumentasi.
  - [ ] Cek riwayat Git dengan `gitleaks` (pastikan 0 kredensial/token bocor).
  - [ ] Lengkapi daftar komponen + versi + lisensi backend & dataset ([PRD.md](PRD.md) §12).
- **Frontend (Abyan):**
  - [ ] Jalankan `npm audit`, simpan hasilnya untuk dokumentasi.
  - [ ] Review seluruh teks UI: pastikan tidak ada kata *"desa terdampak"*, tidak ada label bahaya buatan, tidak ada perintah evakuasi, dan tidak ada logo PVMBG/ESDM.

#### Phase H — Video Demo, Dokumentasi Akhir & Pengumpulan
- **Frontend (Abyan):**
  - [ ] Rekam **video demo singkat** dengan alur: buka peta se-Indonesia → pilih kejadian gempa/gunung api → lihat daftar desa & ekspor CSV → lihat titik evakuasi terdekat & sumbernya → login admin tambah/ubah titik evakuasi.
- **Bersama:**
  - [ ] Lengkapi [README.md](../README.md) (hasil `pip-audit` & `npm audit`, daftar komponen/versi/lisensi, serta daftar asisten AI + kegunaan sesuai KTK §9).
  - [ ] Periksa ulang Checklist Hasil Karya ([PRD.md](PRD.md) §14) dan **submit sebelum 14 Desember 2026** (target: 12 Des malam atau 13 Des sebagai cadangan).
