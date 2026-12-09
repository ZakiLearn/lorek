# PRD: Dashboard Pendukung Keputusan BPBD dan Relawan

**Kompetisi:** MAGMA API Hackathon 2026 (PVMBG)
**Tim:** 2 orang, Ridwan Yoga Suryantara dan 1 teman
**Versi dokumen:** 0.1 (9 Desember 2026)
**Nama aplikasi:** belum ditentukan, lihat Pertanyaan Terbuka

> **Rujukan aturan.** "P&K §x" = Peraturan dan Ketentuan MAGMA API Hackathon 2026, "KTK §x" = lampiran Ketentuan Teknis dan Keamanan di dokumen yang sama. Dokumentasi endpoint API MAGMA **belum tersedia** karena baru diberikan bersama App ID dan Secret Key (KTK §12.2, P&K §5.1). Karena itu PRD ini tidak menyebut path endpoint atau nama field API. Kebutuhan data ditulis secara abstrak dan dipetakan kemudian lewat adapter (lihat §10 dan §17).

---

## 1. Ringkasan

Dashboard web untuk BPBD dan relawan. Saat terjadi gempa bumi atau ada perubahan status gunung api, dashboard menampilkan kejadian tersebut di peta interaktif open source. Dashboard juga menampilkan daftar desa di sekitar kejadian atau di dalam radius rekomendasi resmi PVMBG, serta titik evakuasi terdekat seperti gedung pengungsian dan titik kumpul. Semua informasi ditampilkan apa adanya dari MAGMA, lengkap dengan sumber, waktu pembaruan, dan keterangan bahwa aplikasi ini bukan kanal peringatan resmi.

Produk ini termasuk ruang lingkup "sistem pendukung pengambilan keputusan dalam mitigasi bencana" dan "sistem informasi untuk pemerintah daerah, komunitas, relawan" (P&K §2.3).

## 2. Latar Belakang dan Masalah

- Informasi status gunung api dan gempa bumi sudah tersedia di MAGMA Indonesia, tapi masih berupa data kejadian. Petugas dan relawan masih harus mencocokkannya sendiri dengan peta wilayah administratif dan titik evakuasi.
- Saat ada kejadian, BPBD perlu cepat tahu dua hal: desa mana saja yang berada di sekitar kejadian, dan titik kumpul atau gedung pengungsian mana yang dekat dengan desa-desa itu. Kalau datanya tersebar, jawaban ini lambat disusun.
- Relawan di lapangan butuh tampilan ringkas dari sumber resmi tanpa harus membuka beberapa situs sekaligus.

## 3. Tujuan dan Non-Tujuan

**Tujuan (MVP)**
1. Menampilkan kejadian gempa bumi dan status gunung api dari API MAGMA di satu peta interaktif.
2. Menyusun daftar desa di sekitar kejadian, yaitu dalam radius yang dipilih pengguna atau dalam radius rekomendasi resmi PVMBG kalau tersedia.
3. Menampilkan titik evakuasi terdekat untuk kejadian atau desa yang dipilih.
4. Memenuhi semua ketentuan keamanan, atribusi, dan lisensi lomba.

**Non-Tujuan (tidak dikerjakan untuk lomba ini)**
- Memprakirakan, mengubah, atau menafsirkan ulang status atau tingkat aktivitas gunung api (KTK §8.3, P&K §10.6).
- Menetapkan tingkat bahaya sendiri untuk desa, misalnya "desa berbahaya" atau "desa terdampak". Daftar desa hanya disebut "desa di sekitar kejadian" atau "desa dalam radius rekomendasi resmi PVMBG".
- Menjadi kanal peringatan resmi atau mengirim peringatan atas nama PVMBG (KTK §8.1).

## 4. Pengguna dan Persona

| Persona | Kebutuhan | Cara pakai |
|---|---|---|
| **Operator BPBD** (posko kabupaten/provinsi) | Mengetahui cepat desa di sekitar kejadian dan titik evakuasi terdekat; menyimpan dan memperbarui data titik evakuasi daerah | Memilih kejadian di peta atau daftar, melihat daftar desa, mengekspor atau menyalin daftar untuk rapat koordinasi (opsional). Admin login untuk mengelola titik evakuasi |
| **Relawan** (komunitas/tagana) | Tampilan ringkas sumber resmi, lokasi kejadian, dan titik kumpul terdekat | Membuka dashboard tanpa login, memilih kejadian, melihat peta |
| **Admin data** (bisa operator BPBD yang sama) | Mengelola data titik evakuasi (tambah/ubah/hapus) | Login email + kata sandi |

## 5. Ruang Lingkup: MVP dan Pengembangan Lanjutan

| Area | MVP (10–13 Des) | Lanjutan (setelah lomba) |
|---|---|---|
| Data MAGMA | Gempa bumi; status/tingkat aktivitas gunung api | Gerakan tanah, tsunami |
| Wilayah desa & titik evakuasi | Jawa Tengah (opsi: tambah sisi DIY Merapi, lihat §19) | Jawa dan seluruh Indonesia |
| Peta kejadian | Kejadian Jateng; **opsi**: tampilkan kejadian MAGMA se-Indonesia agar demo tetap punya data langsung | – |
| Notifikasi | Tidak ada | Notifikasi perubahan status/kejadian baru (harus open source, KTK §10.5) |
| Admin | CRUD titik evakuasi dengan login | Peran pengguna, audit log, impor massal |
| Ekspor | Opsional: salin daftar desa sebagai CSV | Laporan PDF |

## 6. User Stories

1. Sebagai **operator BPBD**, saya ingin melihat daftar kejadian gempa terbaru dan status gunung api di peta, agar saya tahu kondisi terkini dari sumber resmi.
2. Sebagai **operator BPBD**, saya ingin memilih satu kejadian lalu melihat daftar desa di sekitarnya (dalam radius pilihan saya atau radius rekomendasi resmi PVMBG), agar koordinasi wilayah lebih cepat.
3. Sebagai **operator BPBD**, saya ingin melihat titik evakuasi terdekat dari kejadian atau dari desa yang saya pilih, agar saya tahu ke mana warga diarahkan.
4. Sebagai **relawan**, saya ingin melihat status gunung api persis seperti yang diterbitkan MAGMA beserta waktu pembaruannya, agar saya tidak salah menyampaikan informasi.
5. Sebagai **pengguna**, saya ingin tahu kalau data yang tampil berasal dari cache dan sudah kedaluwarsa, agar saya tidak menganggapnya data terkini.
6. Sebagai **admin**, saya ingin login dengan email dan kata sandi untuk menambah, mengubah, dan menghapus titik evakuasi.
7. Sebagai **pengguna**, saya ingin melihat sumber "MAGMA Indonesia, PVMBG" dan keterangan bahwa aplikasi ini bukan kanal peringatan resmi di setiap tampilan.

## 7. Kebutuhan Fungsional

| ID | Kebutuhan | Rujukan |
|---|---|---|
| F-01 | Backend mengambil data gempa bumi dan status gunung api dari API MAGMA melalui adapter server-side, lalu menyajikannya ke frontend lewat API internal tim | P&K §2.2; KTK §2.6 |
| F-02 | Peta interaktif (Leaflet + tile OpenStreetMap) menampilkan lokasi kejadian gempa, lokasi gunung api, batas desa, dan titik evakuasi dengan layer yang bisa dinyalakan/dimatikan | KTK §10.1, §10.5 |
| F-03 | Daftar kejadian: jenis, lokasi, waktu, dan atribut lain yang tersedia dari MAGMA (misalnya magnitudo dan kedalaman untuk gempa), ditampilkan apa adanya | KTK §8.2 |
| F-04 | Status/tingkat aktivitas gunung api ditampilkan persis dengan istilah resmi MAGMA, tanpa label tambahan | KTK §8.2, §8.3 |
| F-05 | Saat satu kejadian dipilih, sistem menghitung desa di sekitar kejadian. Sumber radius: (a) radius rekomendasi resmi PVMBG jika tersedia di API, ditandai "radius rekomendasi resmi PVMBG"; (b) radius analisis yang dipilih pengguna (mis. 5/10/20 km), ditandai jelas "radius analisis pengguna, bukan rekomendasi resmi" | KTK §8.3 |
| F-06 | Panel daftar desa: nama desa, kecamatan, kabupaten/kota, jarak ke kejadian. Tidak ada kolom tingkat bahaya/dampak | KTK §8.3 |
| F-07 | Titik evakuasi terdekat: diurutkan berdasarkan jarak dari kejadian atau dari desa yang dipilih, lengkap dengan jenis (gedung pengungsian/titik kumpul/lainnya) dan sumber datanya | – |
| F-08 | Setiap tampilan informasi kebencanaan memuat: "MAGMA Indonesia, PVMBG", waktu diterbitkan/terakhir diperbarui, dan keterangan "Aplikasi ini bukan kanal peringatan resmi PVMBG" | KTK §8.1 |
| F-09 | Indikator kesegaran data: waktu data diambil/diperbarui; jika cache kedaluwarsa, tampilkan label "Data tersimpan per [waktu], bukan data terkini" | KTK §8.4 |
| F-10 | Cache server-side untuk respons MAGMA dengan TTL yang dikonfigurasi; tidak ada polling < 3 detik | KTK §3.1, §3.4 |
| F-11 | Login admin email + kata sandi dengan library auth open source (misalnya fastapi-users) | KTK §7.1; KTK §10.5 |
| F-12 | Admin CRUD titik evakuasi (nama, jenis, koordinat, alamat/desa, kapasitas opsional, sumber) dengan validasi masukan | KTK §7.1 |
| F-13 | Tidak ada fitur unggah berkas di MVP. Jika ditambahkan: hanya dengan autentikasi serta batas jenis dan ukuran berkas | KTK §7.1 |
| F-14 | Atribusi data peta "© OpenStreetMap contributors" tampil di peta | KTK §10.2 |
| F-15 | Tidak memakai logo PVMBG/Badan Geologi/Kementerian ESDM | KTK §8.5 |

## 8. Kebutuhan Non-Fungsional

### 8.1 Keamanan
Keamanan bernilai 7 dari 20 pada aspek Fungsionalitas dan kualitas implementasi teknis (KTK §7.5).

- App ID, Secret Key, dan token akses hanya disimpan di environment variable server. Dilarang ada di kode sumber, riwayat git, atau kode sisi klien. Sediakan `.env.example` tanpa nilai rahasia (KTK §2.5, §7.1).
- Login API MAGMA maksimal 1 kali per jam, jadi backend meminta token sekali, menyimpan token di memori/penyimpanan server, dan memakainya ulang untuk setiap permintaan (KTK §2.2, §2.3, §3.2).
- Tidak membagikan kredensial ke luar tim; repo publik tidak boleh memuat kredensial (P&K §4.4, P&K §10.3).
- Hanya memakai endpoint yang tercantum di dokumentasi resmi. Tidak melakukan scanning, fuzzing, brute force, atau uji penetrasi terhadap API MAGMA/sistem PVMBG (KTK §5).
- Kalau tidak sengaja menemukan kerentanan pada API MAGMA/sistem PVMBG: laporkan tertutup ke panitia ≤ 24 jam (KTK §6).
- Demo daring wajib HTTPS (KTK §7.1).
- Validasi semua masukan (Pydantic di backend, validasi form di frontend); koordinat harus dalam rentang valid; batasi panjang teks (KTK §7.1).
- Kata sandi admin di-hash (bawaan library auth); sesi/token admin punya masa berlaku; endpoint admin dilindungi; batasi percobaan login (rate limit) pada login admin.
- Header keamanan dasar (CORS dibatasi ke origin frontend, X-Content-Type-Options, dll.).
- Jalankan `pip-audit` dan `npm audit`, lampirkan hasilnya di dokumentasi (KTK §7.2).
- Sebelum commit: cek riwayat git dengan pemindai secret (misalnya gitleaks) agar tidak ada kredensial yang ikut terkirim.

### 8.2 Akurasi dan Atribusi
- Status dan tingkat aktivitas sama persis dengan MAGMA (KTK §8.2). Panitia mencocokkan dengan data resmi; yang tidak sesuai dinyatakan tidak memenuhi syarat (KTK §8.6).
- Istilah yang dipakai: "desa di sekitar kejadian" / "desa dalam radius rekomendasi resmi PVMBG". Tidak memakai "desa terdampak".
- Radius yang dipilih pengguna selalu diberi label sebagai analisis pengguna.
- Jika data cache kedaluwarsa, jangan ditampilkan sebagai data terkini (KTK §8.4).

### 8.3 Performa dan Batas Penggunaan
- Cache wajib ada; polling dilarang dengan interval < 3 detik (KTK §3.4). Usulan: frontend mengambil dari backend internal setiap ≥ 60 detik, backend mengambil dari MAGMA hanya saat cache kedaluwarsa.
- Batas per menit dan per hari mengikuti dokumentasi API (KTK §3.1); nilainya belum diketahui.
- Hanya 1 pasang kredensial per tim (KTK §3.5).
- Data desa dan titik evakuasi Jateng disiapkan sekali sebagai file GeoJSON/seed database, sehingga tidak ada query berat ke layanan luar saat aplikasi berjalan.
- Target: daftar desa dan titik evakuasi untuk satu kejadian muncul < 1 detik di server demo.

### 8.4 Kemudahan Penggunaan
- Tampilan responsif (desktop untuk posko, ponsel untuk relawan).
- Legenda peta jelas; informasi atribusi tidak mengganggu tapi selalu terlihat.

## 9. Sumber Data dan Lisensi

| Data | Sumber | Lisensi | Catatan |
|---|---|---|---|
| Gempa bumi, status gunung api, (radius rekomendasi jika ada) | API MAGMA (PVMBG) | Ketentuan panitia; tidak memberi hak kepemilikan ke peserta (P&K §9.9) | Hanya lewat server tim |
| Batas desa/kelurahan Jateng | OpenStreetMap (admin_level 7, relation batas administratif) via Overpass API atau ekstrak Geofabrik | ODbL 1.0 | Atribusi "© OpenStreetMap contributors"; hasil turunan basis data mengikuti share-alike ODbL |
| Titik kumpul/evakuasi | OpenStreetMap (`emergency=assembly_point` dan tag serupa) | ODbL 1.0 | Cakupan belum lengkap, dilengkapi oleh admin |
| Batas administrasi resmi | Geoportal BIG (tanahair.indonesia.go.id) atau SIG BPS | **Perlu dicek** | Hanya dipakai jika lisensinya jelas (KTK §10.1) |
| Tile peta dasar | OpenStreetMap tile server | ODbL + kebijakan penggunaan tile OSM | Jika trafik tinggi, pertimbangkan penyedia tile open source lain; bukan layanan peta proprietary tanpa alternatif/izin (KTK §10.5) |

Semua dataset dicantumkan di daftar komponen dengan nama, versi/tanggal ambil, sumber, dan lisensi (P&K §6.5, KTK §10.7, P&K §9.6).

## 10. Arsitektur Tingkat Tinggi

```mermaid
flowchart LR
    subgraph Klien["Browser (React + Leaflet)"]
        UI["Dashboard peta, daftar kejadian,\ndaftar desa, titik evakuasi, admin"]
    end
    subgraph Server["Server tim (FastAPI)"]
        API["API internal tim"]
        CACHE["Cache + TTL\n(waktu pengambilan)"]
        ADAPTER["Adapter MAGMA\n(auth token, pemetaan data)"]
        GEO["Layanan spasial\n(radius, jarak)"]
        AUTH["Auth admin\n(email + kata sandi)"]
        DB[("SQLite/PostgreSQL\ntitik evakuasi, pengguna admin")]
        VILL["GeoJSON desa Jateng\n(OSM, ODbL)"]
    end
    MAGMA["API MAGMA (PVMBG)"]
    TILE["Tile OpenStreetMap"]

    UI -- HTTPS --> API
    UI -- tile --> TILE
    API --> CACHE --> ADAPTER -- "Bearer token, server-side" --> MAGMA
    API --> GEO
    GEO --> VILL
    GEO --> DB
    AUTH --> DB
```

**Prinsip:**
- Browser tidak pernah memanggil API MAGMA langsung dan tidak pernah menyimpan Secret Key/token (KTK §2.6).
- **Adapter MAGMA**: satu modul yang mengubah respons API MAGMA menjadi model internal tim (`EarthquakeEvent`, `VolcanoStatus`). Kalau format endpoint berubah atau baru diketahui setelah briefing, cukup ubah adapter, tanpa menyentuh logika spasial dan frontend. Selama dokumentasi belum ada, adapter memakai data contoh (fixture) buatan tim dengan struktur model internal, **bukan** tiruan endpoint resmi.
- Layanan spasial: perhitungan jarak memakai rumus haversine/geodesik; desa dianggap "di sekitar kejadian" jika titik representatifnya (centroid) atau poligonnya beririsan dengan lingkaran radius.

### Model Internal (bukan skema API MAGMA)

```text
EarthquakeEvent
  id, terjadi_pada (waktu + zona), lintang, bujur, magnitudo?, kedalaman_km?,
  wilayah_teks?, sumber = "MAGMA Indonesia, PVMBG", diterbitkan_pada?

VolcanoStatus
  id, nama_gunung, lintang, bujur, status_resmi (teks persis dari MAGMA),
  rekomendasi_resmi?, radius_rekomendasi_km?, diperbarui_pada, sumber
```
Tanda `?` = opsional, tergantung ketersediaan di API.

## 11. Model Data

**Tabel `evacuation_points`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | integer/UUID | PK |
| nama | text | wajib, maks. 200 karakter |
| jenis | enum | `gedung_pengungsian`, `titik_kumpul`, `lainnya` |
| lintang, bujur | float | wajib, rentang -90..90 / -180..180 |
| desa_kode | text | opsional, relasi ke desa |
| alamat | text | opsional |
| kapasitas | integer | opsional |
| sumber | text | mis. "OpenStreetMap", "Admin BPBD" |
| created_at, updated_at | datetime | |

**Tabel `villages`** (seed dari GeoJSON OSM)

| Kolom | Tipe | Keterangan |
|---|---|---|
| kode | text | PK (mis. kode OSM relation atau kode wilayah jika tersedia) |
| nama | text | |
| kecamatan, kabupaten | text | |
| centroid_lat, centroid_lon | float | untuk perhitungan cepat |
| geometry | GeoJSON/TEXT | poligon batas desa |

**Tabel `users`** (admin)

| Kolom | Tipe | Keterangan |
|---|---|---|
| id, email, hashed_password, is_active, created_at | | Dikelola library auth |

**Cache MAGMA** (memori atau tabel)

| Kolom | Keterangan |
|---|---|
| kunci, payload (model internal), diambil_pada, kedaluwarsa_pada | Dipakai untuk label kesegaran data (KTK §8.4) |

## 12. Stack dan Komponen (draf daftar komponen)

Versi diisi saat implementasi. Daftar akhir wajib memuat nama, versi, sumber, dan lisensi (P&K §6.5, KTK §10.7).

| Komponen | Peran | Sumber | Lisensi |
|---|---|---|---|
| FastAPI | Backend | PyPI | MIT |
| Uvicorn | Server ASGI | PyPI | BSD-3-Clause |
| Pydantic | Validasi | PyPI | MIT |
| httpx | Klien HTTP server-side ke MAGMA | PyPI | BSD-3-Clause |
| fastapi-users | Auth email + kata sandi | PyPI | MIT |
| SQLAlchemy | ORM | PyPI | MIT |
| SQLite (atau PostgreSQL) | Basis data | sqlite.org / postgresql.org | Public domain / PostgreSQL License |
| Shapely | Operasi geometri (opsional) | PyPI | BSD-3-Clause |
| React | Frontend | npm | MIT |
| Vite | Build frontend | npm | MIT |
| Leaflet | Peta | npm | BSD-2-Clause |
| react-leaflet | Integrasi Leaflet | npm | Hippocratic-2.1 (v5.0.0, dicek 9 Des 2026); bukan lisensi OSI → alternatif: pakai Leaflet langsung |
| Data OSM | Desa, titik kumpul | openstreetmap.org | ODbL 1.0 |
| pip-audit, npm audit | Pemindaian dependensi | PyPI / npm | Apache-2.0 / Artistic-2.0 |

Catatan: lisensi setiap komponen wajib diverifikasi saat penguncian versi (KTK §10.1, §10.2). Alat bantu pengembangan seperti Antigravity dan asisten AI tidak termasuk kewajiban open source (KTK §10.3), tetapi asisten AI wajib dicantumkan beserta kegunaannya di dokumentasi (KTK §9).

## 13. Rencana 4 Hari (10–13 Desember 2026)

**Pembagian peran:** Ridwan → backend, adapter MAGMA, data spasial, keamanan. Teman → frontend React + Leaflet, UI/UX, dokumentasi tampilan dan video.

| Hari | Ridwan (backend/data) | Teman (frontend/peta) | Bersama |
|---|---|---|---|
| **Rab 10 Des** | Ikut technical briefing; baca dokumentasi API; petakan endpoint → model internal di adapter; struktur proyek FastAPI, `.env.example`, cache | Ikut briefing; kerangka React + Leaflet; mock UI dashboard dengan data contoh model internal | Finalisasi nama aplikasi; sepakati kontrak API internal (bentuk JSON) |
| **Kam 11 Des** | Integrasi API MAGMA sungguhan (login token 1x, cache); siapkan GeoJSON desa & titik kumpul Jateng dari OSM; layanan radius/jarak | Peta layer kejadian, gunung api, desa, titik evakuasi; panel daftar kejadian; komponen atribusi + waktu + disclaimer | Tes ujung-ke-ujung pertama |
| **Jum 12 Des** | Auth admin (fastapi-users), CRUD titik evakuasi + validasi; indikator kesegaran cache | Halaman admin (login, form CRUD); panel daftar desa & titik evakuasi terdekat; responsif | Review istilah (tidak ada "desa terdampak"/label bahaya buatan) |
| **Sab 13 Des** | Deploy demo HTTPS; `pip-audit`; cek secret di riwayat git; daftar komponen backend | `npm audit`; rekam video demo; dokumentasi (README) bagian tampilan | Lengkapi dokumentasi & daftar komponen; submit **sebelum 14 Des** (target: malam 13 Des) |

**Target internal:** submit Sabtu 13 Desember malam, agar ada cadangan waktu sebelum batas "sebelum 14 Desember 2026" (P&K §5.4).

## 14. Checklist Hasil Karya (P&K §6)

| # | Kewajiban (P&K §6) | Isi untuk tim ini | Status |
|---|---|---|---|
| 1 | Kode sumber lengkap untuk menjalankan, membangun, mengembangkan | Repo: `backend/`, `frontend/`, `data/` (GeoJSON), `scripts/`, `.env.example`, lockfile dependensi | ☐ |
| 2 | Aplikasi yang bisa dijalankan/didemonstrasikan | URL demo HTTPS + cara menjalankan lokal | ☐ |
| 3a | Nama dan deskripsi aplikasi | Deskripsi ide 2 (versi aman) | ☐ |
| 3b | Permasalahan yang diselesaikan | §2 PRD ini | ☐ |
| 3c | Fitur utama dan cara kerja | §7 + diagram §10 | ☐ |
| 3d | Pemanfaatan API MAGMA | Data apa yang diambil, lewat adapter, cache, penanganan token | ☐ |
| 3e | Teknologi yang digunakan | §12 | ☐ |
| 3f | Petunjuk instalasi/penggunaan | Langkah backend & frontend, isi `.env.example` | ☐ |
| 3g | Tautan repository (jika daring) | – | ☐ |
| 3 | Daftar asisten AI + kegunaan | Antigravity dan asisten lain yang dipakai (KTK §9) | ☐ |
| 3 | Hasil pemindaian kerentanan dependensi | Output `pip-audit` dan `npm audit` (KTK §7.2) | ☐ |
| 4 | Video singkat demonstrasi | Skenario: pilih kejadian gempa → daftar desa di sekitar → titik evakuasi terdekat → status gunung api → login admin CRUD | ☐ |
| 5 | Daftar komponen & dependensi (nama, versi, sumber, lisensi) | §12 dilengkapi versi | ☐ |

Tambahan pemeriksaan sebelum submit: tidak ada kredensial di repo/riwayat (KTK §7.1); atribusi dan disclaimer di setiap tampilan (KTK §8.1); tidak ada logo PVMBG/Badan Geologi/Kementerian ESDM (KTK §8.5).

## 15. Pemetaan ke Kriteria Penilaian (P&K §7)

| Aspek | Bobot | Bagaimana produk menjawab |
|---|---|---|
| Relevansi dan dampak | 25% | Membantu BPBD dan relawan menyusun daftar desa di sekitar kejadian dan titik evakuasi terdekat dengan cepat, berbasis data resmi |
| Inovasi dan kreativitas | 20% | Menggabungkan data kejadian MAGMA dengan data wilayah dan titik evakuasi dalam satu alur keputusan; fokus pada pengguna BPBD/relawan |
| Pemanfaatan dan integrasi API MAGMA | 20% | API MAGMA sebagai sumber utama kejadian dan status; adapter, cache, dan pengelolaan token sesuai ketentuan |
| Fungsionalitas dan kualitas teknis | 20% (keamanan 7) | MVP lengkap dan jalan; server-side proxy, env vars, validasi, admin ber-auth, HTTPS, hasil audit dependensi |
| Keberlanjutan | 15% | Arsitektur adapter memudahkan menambah gerakan tanah, tsunami, wilayah lain, dan notifikasi; data titik evakuasi bisa dikelola admin |

Juri juga dapat mempertimbangkan keamanan, keakuratan informasi, kemudahan penggunaan, dan manfaat (P&K §7, ketentuan penilaian 4).

## 16. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Dokumentasi API baru ada 10 Des; data yang dibutuhkan tidak tersedia (mis. radius rekomendasi) | Fitur radius resmi tidak bisa dibuat | Radius analisis pengguna dengan label jelas; adapter memisahkan pemetaan data |
| Gempa signifikan di Jateng jarang terjadi saat demo | Demo kurang "hidup" | Opsi tampilkan kejadian MAGMA se-Indonesia di peta; siapkan skenario dari kejadian terbaru yang ada |
| Batas permintaan API ketat / login 1x per jam | Data gagal dimuat | Cache dengan TTL, token dipakai ulang, tanpa polling cepat (KTK §3) |
| Data titik evakuasi OSM tidak lengkap | Daftar titik evakuasi sedikit | Admin bisa menambah titik; cantumkan sumber tiap titik |
| Kredensial bocor ke repo (terutama saat vibe-coding) | Kredensial dicabut; kebocoran kedua = pelanggaran (KTK §2.8, §2.9) | `.env` di `.gitignore`, `.env.example`, pemindai secret sebelum commit |
| Bentrok dengan Archil Holiday Hackathon (deadline 15 Des 14.59 WIB) | Waktu kurang | Kunci MVP 13 Des; fitur opsional dibuang lebih dulu |
| Istilah/label yang dianggap menafsirkan ulang | Pengurangan nilai / tidak memenuhi syarat (KTK §8.6) | Review istilah di hari ke-3; hanya istilah resmi MAGMA |
| Hosting demo berbayar | Biaya | Pakai opsi gratis; konfirmasi sebelum ada biaya |

## 17. Asumsi & Dicek Setelah Briefing (10 Desember)

Asumsi yang perlu diverifikasi ke dokumentasi API:
1. API menyediakan data **gempa bumi** (lokasi, waktu, magnitudo, kedalaman) dan **status/tingkat aktivitas gunung api** (nama, lokasi, status, waktu pembaruan).
2. Ada **waktu terbit/pembaruan** pada setiap data, untuk atribusi dan label kesegaran (KTK §8.1, §8.4).
3. **Radius rekomendasi resmi PVMBG** untuk gunung api tersedia atau tidak di API.
4. Ada **rekomendasi resmi** berbentuk teks untuk gunung api atau tidak.
5. Nilai **batas permintaan per menit dan per hari** (KTK §3.1).
6. Cara **autentikasi token** (format permintaan login dan masa berlaku token) (KTK §2.2, §2.3).
7. Apakah ada data historis/kejadian lama yang bisa dipakai untuk demo.
8. Zona waktu pada timestamp API.

Jika asumsi 1 tidak terpenuhi sebagian, MVP disesuaikan ke data yang tersedia tanpa mengubah alur dashboard.

## 18. Lisensi dan Hak Kekayaan Intelektual

- Hak ekonomi atas hasil karya dialihkan ke PVMBG – Badan Geologi – Kementerian ESDM; hak moral tetap pada pencipta (P&K §9.1–§9.4).
- Komponen pihak ketiga tetap tunduk pada lisensinya masing-masing dan wajib diungkapkan semua (P&K §9.5, §9.6).
- Tidak memasukkan kode/materi pihak lain tanpa izin atau lisensi sah (P&K §9.8).

## 19. Pertanyaan Terbuka

1. **Nama aplikasi** belum ditentukan.
2. **Sisi DIY Gunung Merapi**: apakah data desa dan titik evakuasi di sisi DIY (Sleman) ikut dimasukkan, mengingat Merapi berada di perbatasan Jateng–DIY?
3. **Peta kejadian nasional**: apakah peta menampilkan kejadian MAGMA se-Indonesia (data desa/evakuasi tetap Jateng), atau hanya Jateng?
4. **Radius analisis bawaan**: berapa nilai default dan pilihan radius pengguna (mis. 5/10/20 km)?
5. **Hosting demo HTTPS**: platform gratis mana yang dipakai (perlu dicek ketersediaan dan syaratnya)?
6. **Basis data**: SQLite (paling sederhana) atau PostgreSQL?
7. **Ekspor daftar desa (CSV)**: masuk MVP atau opsional?
8. **Lisensi dataset BIG/BPS**: apakah jelas dan boleh dipakai, atau cukup OSM?
9. **Lisensi react-leaflet (Hippocratic-2.1)**: apakah diterima panitia sebagai open source? Jika ragu, pakai Leaflet langsung.
10. **Format pengumpulan** (tautan repo, unggah berkas, durasi video): menunggu info panitia.
