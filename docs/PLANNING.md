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
3. Branch `main` dilindungi (**dilarang push langsung ke `main`**) dan harus selalu bisa di-build; ikuti alur PR + preview Vercel di [CONTRIBUTING.md](CONTRIBUTING.md). Jangan pernah commit `.env`, `data-riset/`, atau `*.osm.pbf`.

---

## 2. Workflow A–Z (Hari 1 – Hari 3)

### HARI 1 — Kamis, 10 Desember 2026 (Fondasi, Peta Kejadian & Analisis Spasial)

#### Phase A — Briefing (Selesai), Setup Monorepo & Skema Database
- **Bersama:**
<<<<<<< HEAD
<<<<<<< HEAD
  - [x] Ikuti *technical briefing* MAGMA API, catat endpoint resmi, batas rate limit, TTL cache, serta konfirmasi panitia soal hosting (Vercel + Neon) dan dokumen resmi BPBD.
=======
  - [x] *Technical briefing* MAGMA API selesai (10 Des 2026); spesifikasi endpoint resmi dirangkum di [docs/api-magma.md](api-magma.md).
>>>>>>> b828e9f117a23f27cb88289e27b1b454a0f391eb
=======
  - [x] *Technical briefing* MAGMA API selesai (10 Des 2026); spesifikasi endpoint resmi dirangkum di [docs/api-magma.md](api-magma.md).
>>>>>>> zakiWork
- **Backend (Ridwan):**
  - [x] Buat kerangka `/api` (FastAPI), `vercel.json` (dengan `excludeFiles` untuk `data/**`, `scripts/**`, `docs/**`), dan pastikan [.env.example](../.env.example) lengkap.
  - [x] Setup database **Neon PostgreSQL** (hanya DB) dan buat 5 tabel: `villages` (termasuk `krb_level`, `krb_gunung`), `evacuation_points` (termasuk `krb_level`, `krb_gunung`), `users`, `magma_cache`, `magma_token`.
  - [x] Implementasi `GET /api/v1/health`.
- **Frontend (Abyan):**
  - [ ] Buat kerangka `/frontend` (React + Vite + Leaflet langsung, tanpa `react-leaflet`).
  - [ ] Siapkan layout responsif (posko desktop & ponsel relawan) lengkap dengan footer/banner wajib: *"MAGMA Indonesia, PVMBG"*, *"© OpenStreetMap contributors"*, dan *"Aplikasi ini bukan kanal peringatan resmi PVMBG"*.
- *Target Phase A:* `/api/v1/health` mengembalikan `db_connected: true` dan halaman awal `/frontend` jalan di lokal.

#### Phase B — Data OSM Jateng+DIY, Adapter Mock & Peta Kejadian
- **Backend (Ridwan):**
  - [x] Jalankan `scripts/preprocess_osm.py` (`pyosmium` pada `java-latest.osm.pbf`) → hasilkan `data/desa_jateng_diy.geojson` (centroid) dan `data/titik_evakuasi_osm.csv`.
  - [x] Seed awal `villages`, `titik_evakuasi_osm.csv`, dan TEA Magelang 2012/2017 (27 titik berkoordinat) ke Neon.
  - [x] Implementasi `magma_adapter.py` mode `USE_MOCK_MAGMA=true` (fixture JSON realistis) + `GET /api/v1/events` dan `GET /api/v1/evacuation-points`.
  - [x] Implementasi `GET /api/v1/analysis/nearby` (bounding-box + Haversine Python `math`, tanpa `Shapely`).
- **Frontend (Abyan):**
  - [ ] Tampilkan peta Leaflet se-Indonesia dengan marker gempa bumi (`berpotensi_tsunami`), gunung api (status, VAR, VEN, VONA), serta gerakan tanah berkoordinat (gerakan tanah dengan koordinat `null` ditampilkan di daftar saja), tanpa logo PVMBG/ESDM.
  - [ ] Implementasi klik kejadian → tampilkan lingkaran radius bantu (`5`, `10`, `15`, `20` km berlabel *"Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG"*), tampilkan teks rekomendasi resmi PVMBG apa adanya + tanggal laporan (beserta catatan sektoral Merapi), dan panggil `/api/v1/analysis/nearby`.
  - [ ] Tampilkan catatan *"Data desa belum tersedia untuk wilayah ini"* untuk kejadian di luar Jateng + DIY.
  - [ ] Pastikan frontend **tidak melakukan polling `< 3` detik** (pakai interval `≥ 60` detik atau muat ulang manual).
- *Target Phase B:* Klik kejadian di peta mock langsung menampilkan daftar desa dan titik evakuasi terdekat `< 1 detik` di lokal.

#### Phase C — Adapter Live MAGMA, Panel Lengkap & Sync Hari 1
- **Backend (Ridwan):**
  - [x] Petakan endpoint & field API MAGMA asli ([docs/api-magma.md](api-magma.md)) ke `magma_adapter.py`: `/api/v2/volcano/list`, `/api/v2/volcano/list/status-date`, `/api/v2/volcano/var`, `/api/v2/volcano/ven`, `/api/v2/volcano/vona`, `/api/v2/earthquake-tsunami`, dan `/api/v2/ground-movement` (tanpa fallback daftar gunung manual).
  - [x] Simpan token di `magma_token` dan pakai sampai `expired_at` atau respons `401` (login ulang maksimal 1 kali per jam; **jangan** log URL login); aktifkan `magma_cache` (TTL 1–2 menit, aman di bawah batas `60/menit` & `5.000/hari`) serta flag `is_stale`.
- **Frontend (Abyan):**
  - [ ] Rapikan panel daftar desa (nama, kecamatan, kabupaten, provinsi, jarak, label KRB netral) dan panel titik evakuasi terdekat (lengkap dengan jenis, label KRB netral, & sumber per titik).
- **Sync Check 1 (Malam Hari 1):**
  - [ ] Buka PR untuk `feat/api-*` dan `feat/ui-*` → review singkat rekan tim & uji preview deploy Vercel ([CONTRIBUTING.md](CONTRIBUTING.md)) → squash merge ke `main`, lalu uji integrasi lokal ujung-ke-ujung (`/frontend` ↔ `/api` ↔ Neon).

---

### HARI 2 — Jumat, 11 Desember 2026 (Data BPBD Nominatim, CSV, Admin CRUD & Deploy)

#### Phase D — Geocoding BPBD (Nominatim OSM) & Ekspor CSV
- **Backend (Ridwan):**
  - [x] Ekstrak fakta dokumen resmi BPBD Jateng & DIY ([PRD.md](PRD.md) §9.1.3a) ke CSV input (`nama, alamat, desa, kecamatan, kabupaten, sumber`).
  - [x] Jalankan `scripts/geocode_bpbd.py` via **Nominatim OSM** (maks `1 req/detik`, `User-Agent: lorek-hackathon`, cache lokal, output `lat, lon, status` [`ketemu`/`meleset ke desa`/`tidak ketemu`], `lokasi_perkiraan=true`).
  - [x] Cek manual hasil geocoding di peta OSM (**dilarang** ambil koordinat dari Google Maps atau AI tanpa verifikasi), simpan `data/titik_evakuasi_bpbd.csv`, jalankan `seed_db.py`, lalu jalankan `scripts/fetch_krb.py` (`/api/public/geohazard/my-location?lat=&lng=` sekali untuk setiap titik evakuasi dan centroid desa dengan jeda & cache) untuk mengisi kolom `krb_level` dan `krb_gunung` di tabel `villages` dan `evacuation_points`. *(Catatan: `data/titik_evakuasi_bpbd.csv` memuat `osm_review_url` untuk spot-check manual sebelum final.)*
- **Frontend (Abyan):**
  - [ ] Tambahkan tombol **ekspor daftar desa sebagai CSV** di panel daftar desa.
  - [ ] Tampilkan label KRB netral (*"Berada di KRB 1/2/3 Gunung X"* atau *"Di luar KRB gunung api"*) beserta atribusi *"Sumber KRB: Badan Geologi/PVMBG via API MAGMA"*.
  - [ ] Tambahkan indikator kesegaran data (`is_stale`: *"Data tersimpan per [waktu], bukan data terkini"*), toggle layer peta, serta atribusi `"Geocoding © OpenStreetMap contributors (ODbL), via Nominatim"`.
- *Target Phase D:* Data BPBD terverifikasi sudah masuk Neon dan fitur publik (peta, radius, desa, ekspor CSV, titik evakuasi) selesai 100%.

#### Phase E — Autentikasi Admin & CRUD Titik Evakuasi
- **Backend (Ridwan):**
  - [x] Implementasi login admin `fastapi-users` (`POST /api/v1/auth/jwt/login` + rate limit) dan buat akun admin awal (`scripts/create_admin.py`).
  - [x] Implementasi `POST/PATCH/DELETE /api/v1/admin/evacuation-points` dengan validasi Pydantic (`nama` ≤ 200 char, rentang lat/lon, `sumber` wajib) serta header keamanan (CORS, `X-Content-Type-Options`, `X-Frame-Options`).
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
  - [ ] Review PR & uji preview deploy Vercel untuk seluruh PR Phase D–F ([CONTRIBUTING.md](CONTRIBUTING.md)), squash merge ke `main`, dan pastikan seluruh MVP berjalan stabil di URL Vercel HTTPS.

---

### HARI 3 — Sabtu, 12 Desember 2026 (Audit Keamanan, Video Demo & Submit)

#### Phase G — Audit Keamanan & Kepatuhan Lomba
- **Backend (Ridwan):**
  - [ ] Jalankan `pip-audit`, simpan hasilnya untuk dokumentasi.
  - [ ] Cek riwayat Git dengan `gitleaks` (pastikan 0 kredensial/token bocor).
  - [ ] Lengkapi daftar komponen + versi + lisensi backend & dataset ([PRD.md](PRD.md) §12).
- **Frontend (Abyan):**
  - [ ] Jalankan `npm audit`, simpan hasilnya untuk dokumentasi.
  - [ ] Review seluruh teks UI: pastikan tidak ada kata *"desa terdampak"*, *"aman"*, *"tidak aman"*, tidak ada label bahaya buatan, tidak ada perintah evakuasi, dan tidak ada logo PVMBG/ESDM.

#### Phase H — Video Demo, Dokumentasi Akhir & Pengumpulan
- **Frontend (Abyan):**
  - [ ] Rekam **video demo singkat** **sebelum 14 Des 07.00 WIB** (batas masa berlaku kredensial MAGMA), dengan alur: buka peta se-Indonesia → pilih kejadian gempa/gunung api → lihat daftar desa & ekspor CSV → lihat titik evakuasi terdekat & sumbernya → login admin tambah/ubah titik evakuasi.
- **Bersama:**
  - [ ] Lengkapi [README.md](../README.md) (hasil `pip-audit` & `npm audit`, daftar komponen/versi/lisensi, serta daftar asisten AI + kegunaan sesuai KTK §9).
  - [ ] Periksa ulang Checklist Hasil Karya ([PRD.md](PRD.md) §14) dan **submit sebelum 14 Desember 2026** (target: 12 Des malam atau 13 Des sebagai cadangan).
