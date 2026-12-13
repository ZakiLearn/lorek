# PRD: LOREK (Lokasi & Rekomendasi Evakuasi Kebencanaan), Dashboard Pendukung Keputusan BPBD dan Relawan

**Kompetisi:** MAGMA API Hackathon 2026 (PVMBG)
**Tim:** 2 orang, Ridwan Yoga Suryantara dan Abyan
**Versi dokumen:** 0.4 (10 Desember 2026)
**Nama aplikasi:** LOREK (Lokasi & Rekomendasi Evakuasi Kebencanaan)
**Nama repo:** `lorek` (monorepo: `/frontend` dan `/api`)

> **Changelog v0.4 (10 Des 2026):** Pembaruan berdasarkan dokumentasi resmi API MAGMA ([docs/api-magma.md](api-magma.md), sumber: [Postman Documenter](https://documenter.getpostman.com/view/8106830/2sBY4Mu1rW)): base URL `https://vsi.esdm.go.id/data`, login query-string + token berlaku hingga `expired_at` (login ulang maks 1x/jam), rate limit `60/menit` & `5.000/hari`, hapus fallback daftar gunung manual, hapus asumsi lingkaran radius resmi dari API (ganti teks rekomendasi verbatim + catatan sektoral Merapi), tambah fitur level KRB (`my-location` via `scripts/` ke kolom `krb_level` & `krb_gunung`), tambah cakupan gerakan tanah & VONA serta flag `berpotensi_tsunami`, dan tambah pertanyaan terbuka Bagian 19.
>
> **Rujukan aturan & teknis.** "P&K Bagian x" = Peraturan dan Ketentuan MAGMA API Hackathon 2026, "KTK Bagian x" = lampiran Ketentuan Teknis dan Keamanan di [docs/rules-hackathon.md](rules-hackathon.md). Spesifikasi teknis endpoint & skema respons API MAGMA merujuk ke [docs/api-magma.md](api-magma.md).

---

## 1. Ringkasan

**LOREK** (Lokasi & Rekomendasi Evakuasi Kebencanaan) adalah dashboard web untuk BPBD dan relawan. Saat terjadi gempa bumi, gerakan tanah, atau ada perubahan status/aktivitas gunung api, dashboard menampilkan kejadian tersebut di peta interaktif open source beserta teks rekomendasi resmi PVMBG. Dashboard juga menampilkan daftar desa di sekitar kejadian (berdasarkan radius bantu pilihan pengguna), level Kawasan Rawan Bencana (KRB) gunung api per desa dan titik evakuasi, serta titik evakuasi terdekat seperti gedung pengungsian dan titik kumpul. Semua informasi ditampilkan apa adanya dari MAGMA, lengkap dengan sumber, waktu pembaruan, dan keterangan bahwa aplikasi ini bukan kanal peringatan resmi.

Produk ini termasuk ruang lingkup "sistem pendukung pengambilan keputusan dalam mitigasi bencana" dan "sistem informasi untuk pemerintah daerah, komunitas, relawan" (P&K Bagian 2.3).

## 2. Latar Belakang dan Masalah

- Informasi status gunung api dan gempa bumi sudah tersedia di MAGMA Indonesia, tapi masih berupa data kejadian. Petugas dan relawan masih harus mencocokkannya sendiri dengan peta wilayah administratif dan titik evakuasi.
- Saat ada kejadian, BPBD perlu cepat tahu dua hal: desa mana saja yang berada di sekitar kejadian, dan titik kumpul atau gedung pengungsian mana yang dekat dengan desa-desa itu. Kalau datanya tersebar, jawaban ini lambat disusun.
- Relawan di lapangan butuh tampilan ringkas dari sumber resmi tanpa harus membuka beberapa situs sekaligus.

## 3. Tujuan dan Non-Tujuan

**Tujuan (MVP)**
1. Menampilkan kejadian gempa bumi (termasuk flag `berpotensi_tsunami`), gerakan tanah, dan status/laporan gunung api (status, VAR, VEN, VONA) dari API MAGMA di satu dashboard & peta interaktif.
2. Menyusun daftar desa di sekitar kejadian dalam radius bantu pilihan pengguna (`5`, `10`, `15`, `20` km) beserta level KRB gunung api per desa & titik evakuasi, serta menampilkan teks rekomendasi resmi PVMBG apa adanya.
3. Menampilkan titik evakuasi terdekat untuk kejadian atau desa yang dipilih.
4. Memenuhi semua ketentuan keamanan, atribusi, dan lisensi lomba.

**Non-Tujuan (tidak dikerjakan untuk lomba ini)**
- Memprakirakan, mengubah, atau menafsirkan ulang status atau tingkat aktivitas gunung api (KTK Bagian 8.3, P&K Bagian 10.6).
- Menetapkan tingkat bahaya sendiri untuk desa, misalnya "desa berbahaya", "desa terdampak", "aman", atau "tidak aman". Daftar desa hanya disebut "desa di sekitar kejadian" dan status KRB memakai label netral "Berada di KRB 1/2/3 Gunung X" atau "Di luar KRB gunung api".
- Menjadi kanal peringatan resmi atau mengirim peringatan atas nama PVMBG (KTK Bagian 8.1).
- **Memberi perintah evakuasi.** LOREK hanya menampilkan informasi pendukung seperti "titik evakuasi terdekat", "desa di sekitar kejadian", dan teks rekomendasi resmi PVMBG apa adanya; keputusan evakuasi tetap di pihak berwenang.

## 4. Pengguna dan Persona

| Persona | Kebutuhan | Cara pakai |
|---|---|---|
| **Operator BPBD** (posko kabupaten/provinsi) | Mengetahui cepat desa di sekitar kejadian dan titik evakuasi terdekat; menyimpan dan memperbarui data titik evakuasi daerah | Memilih kejadian di peta atau daftar, melihat daftar desa, mengekspor atau menyalin daftar untuk rapat koordinasi (opsional). Admin login untuk mengelola titik evakuasi |
| **Relawan** (komunitas/tagana) | Tampilan ringkas sumber resmi, lokasi kejadian, dan titik kumpul terdekat | Membuka LOREK tanpa login, memilih kejadian, melihat peta |
| **Admin data** (bisa operator BPBD yang sama) | Mengelola data titik evakuasi (tambah/ubah/hapus) | Login email + kata sandi |

## 5. Ruang Lingkup: MVP dan Pengembangan Lanjutan

| Area | MVP (10–13 Des) | Lanjutan (setelah lomba) |
|---|---|---|
| Data MAGMA | Gempa bumi (`/api/v2/earthquake-tsunami`, dengan flag `berpotensi_tsunami`); gunung api (status `volcano/list` + `status-date`, VAR, VEN, VONA); gerakan tanah (`/api/v2/ground-movement`, null-coord di daftar); level KRB statis (`/api/public/geohazard/my-location` via `scripts/`); **overlay WMS peta warna PVMBG** (`pmbgi:KRB_GA_2023_KSP` & `pmbgi:ga_rek`, publik langsung dari Leaflet, default OFF) | Layer WMS tambahan (`zkgt_indonesia`, `krb_gempa_bumi_indonesia`, `krb_tsunami_indonesia`, `prakiraan_*`); CAP parser lanjutan |
| Wilayah desa & titik evakuasi | **Jawa Tengah + DIY** (sisi Merapi: Sleman dan sekitarnya). Desa DIY juga dari OSM `admin_level=7` | Jawa dan seluruh Indonesia |
| Peta kejadian | Kejadian MAGMA **se-Indonesia**. Analisis desa dan titik evakuasi hanya untuk Jateng + DIY; untuk kejadian di luar wilayah itu, kejadian tetap ditampilkan dengan catatan "Data desa belum tersedia untuk wilayah ini" | – |
| Notifikasi | Tidak ada | Notifikasi perubahan status/kejadian baru (harus open source, KTK Bagian 10.5) |
| Admin | CRUD titik evakuasi dengan login | Peran pengguna, audit log, impor massal |
| Ekspor | Opsional: salin daftar desa sebagai CSV | Laporan PDF |

## 6. User Stories

1. Sebagai **operator BPBD**, saya ingin melihat daftar kejadian gempa terbaru dan status gunung api di peta, agar saya tahu kondisi terkini dari sumber resmi.
2. Sebagai **operator BPBD**, saya ingin memilih satu kejadian lalu melihat daftar desa di sekitarnya (dalam radius pilihan saya atau radius rekomendasi resmi PVMBG), agar koordinasi wilayah lebih cepat.
3. Sebagai **operator BPBD**, saya ingin melihat titik evakuasi terdekat dari kejadian atau dari desa yang saya pilih, sebagai bahan pendukung keputusan koordinasi.
4. Sebagai **relawan**, saya ingin melihat status gunung api persis seperti yang diterbitkan MAGMA beserta waktu pembaruannya, agar saya tidak salah menyampaikan informasi.
5. Sebagai **pengguna**, saya ingin tahu kalau data yang tampil berasal dari cache dan sudah kedaluwarsa, agar saya tidak menganggapnya data terkini.
6. Sebagai **admin**, saya ingin login dengan email dan kata sandi untuk menambah, mengubah, dan menghapus titik evakuasi.
7. Sebagai **pengguna**, saya ingin melihat sumber "MAGMA Indonesia, PVMBG" dan keterangan bahwa aplikasi ini bukan kanal peringatan resmi di setiap tampilan.

## 7. Kebutuhan Fungsional

| ID | Kebutuhan | Rujukan |
|---|---|---|
| F-01 | Backend mengambil data gempa bumi (`earthquake-tsunami`), gerakan tanah (`ground-movement`), dan gunung api (`volcano/list`, `status-date`, `var`, `ven`, `vona`) dari `https://vsi.esdm.go.id/data` melalui adapter server-side, lalu menyajikannya ke frontend lewat API internal tim | P&K Bagian 2.2; KTK Bagian 2.6 |
| F-02 | Peta interaktif (Leaflet langsung, tanpa react-leaflet, + tile OpenStreetMap) menampilkan lokasi kejadian gempa, gunung api (status, VAR, VEN, VONA), dan gerakan tanah berkoordinat **se-Indonesia**, serta batas/centroid desa dan titik evakuasi **Jateng + DIY**, dengan layer yang bisa dinyalakan/dimatikan | KTK Bagian 10.1, Bagian 10.5 |
| F-02a | Kejadian di luar Jateng + DIY tetap ditampilkan di peta dan daftar, dengan catatan "Data desa belum tersedia untuk wilayah ini"; panel desa dan titik evakuasi disembunyikan atau dikosongkan untuk kejadian tersebut | – |
| F-03 | Daftar kejadian: jenis, lokasi, waktu, dan atribut resmi MAGMA (magnitudo, kedalaman, flag `berpotensi_tsunami` untuk gempa — tanpa endpoint tsunami terpisah; gerakan tanah dengan koordinat `null` ditampilkan di daftar saja tanpa pin peta), ditampilkan apa adanya | KTK Bagian 8.2 |
| F-04 | Status/tingkat aktivitas gunung api mengambil koordinat & `ga_status` dari `GET /api/v2/volcano/list` dan label resmi dari `GET /api/v2/volcano/list/status-date`, ditampilkan persis tanpa label tambahan. Teks rekomendasi resmi (`laporan_terakhir.rekomendasi` dari VAR atau `rekomendasi` dari VEN) ditampilkan apa adanya lengkap dengan tanggal laporan, disertai catatan bahwa rekomendasi Merapi bersifat sektoral per alur sungai (bukan satu lingkaran) | KTK Bagian 8.2, Bagian 8.3 |
| F-05 | Saat satu kejadian berkoordinat di Jateng + DIY dipilih, sistem menghitung desa di sekitar kejadian menggunakan **radius bantu** pilihan pengguna: `5`, `10`, `15`, `20` km. Pilihan ini diberi keterangan *"Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG"*. Tidak ada lingkaran radius resmi otomatis karena API MAGMA tidak menyediakan field angka radius resmi | KTK Bagian 8.3 |
| F-06 | Panel daftar "desa di sekitar kejadian": nama desa, kecamatan, kabupaten/kota, provinsi (Jateng/DIY), jarak ke kejadian, status KRB netral (kolom `krb_level` & `krb_gunung`), dan ekspor CSV. Tidak ada kolom tingkat bahaya buatan | KTK Bagian 8.3 |
| F-07 | Titik evakuasi terdekat: diurutkan berdasarkan jarak dari kejadian atau dari desa yang dipilih, lengkap dengan jenis (`gedung_pengungsian`/`titik_kumpul`/`lainnya`), status KRB netral (`krb_level` & `krb_gunung`), dan sumber datanya | – |
| F-08 | Setiap tampilan informasi kebencanaan memuat: "MAGMA Indonesia, PVMBG", waktu diterbitkan/terakhir diperbarui, dan keterangan "Aplikasi ini bukan kanal peringatan resmi PVMBG" | KTK Bagian 8.1 |
| F-09 | Indikator kesegaran data: waktu data diambil/diperbarui; jika cache kedaluwarsa, tampilkan label "Data tersimpan per [waktu], bukan data terkini" | KTK Bagian 8.4 |
| F-10 | Data MAGMA `/api/v2` diambil **saat ada permintaan** (tidak ada cron). Hasil disimpan di **cache PostgreSQL** dengan TTL 1–2 menit (rate limit API: 60 req/menit & 5.000 req/hari per `app_id`). Token MAGMA disimpan di PostgreSQL dan dipakai ulang hingga `expired_at` (atau respons `401`); login ulang paling cepat 1 kali per jam. Waktu pembaruan selalu ditampilkan; tidak ada polling `< 3` detik | KTK Bagian 3.1, Bagian 3.2, Bagian 3.4, Bagian 8.4 |
| F-11 | Login admin email + kata sandi dengan fastapi-users (open source) | KTK Bagian 7.1; KTK Bagian 10.5 |
| F-12 | Admin CRUD titik evakuasi (nama, jenis, koordinat, alamat/desa, kapasitas opsional, sumber) dengan validasi masukan | KTK Bagian 7.1 |
| F-13 | Tidak ada fitur unggah berkas di MVP. Jika ditambahkan: hanya dengan autentikasi serta batas jenis dan ukuran berkas | KTK Bagian 7.1 |
| F-14 | Atribusi data peta "© OpenStreetMap contributors" tampil di peta | KTK Bagian 10.2 |
| F-15 | Tidak memakai logo PVMBG/Badan Geologi/Kementerian ESDM | KTK Bagian 8.5 |
| F-16 | **Aturan bahasa tampilan:** UI memakai istilah "titik evakuasi terdekat", "desa di sekitar kejadian", dan untuk KRB hanya memakai label netral *"Berada di KRB 1/2/3 Gunung X"* atau *"Di luar KRB gunung api"* (dilarang memakai label *"aman"* atau *"tidak aman"*). Tidak pernah menampilkan perintah evakuasi dan tidak menampilkan diri sebagai kanal resmi PVMBG/BPBD. Disclaimer tetap ada di setiap tampilan | KTK Bagian 8.1, Bagian 8.3, Bagian 8.5 |
| F-17 | **Level KRB statis:** Skrip sekali jalan di `scripts/` mengambil data KRB gunung api (`volcano.indga` 1–3, `volcano.namobj`) dari `GET /api/public/geohazard/my-location?lat=&lng=` untuk setiap titik evakuasi dan centroid desa (dengan jeda antar-request & cache lokal), lalu menyimpannya ke kolom `krb_level` & `krb_gunung` pada tabel `villages` dan `evacuation_points`. Endpoint publik ini **tidak** dipanggil setiap halaman dibuka. Tampilkan atribusi *"Sumber KRB: Badan Geologi/PVMBG via API MAGMA"* | KTK Bagian 3, Bagian 8.1, Bagian 8.3 |

## 8. Kebutuhan Non-Fungsional

### 8.1 Keamanan
Keamanan bernilai 7 dari 20 pada aspek Fungsionalitas dan kualitas implementasi teknis (KTK Bagian 7.5).

- `MAGMA_APP_ID`, `MAGMA_SECRET_KEY`, dan token akses hanya disimpan di environment variable server. Dilarang ada di kode sumber, riwayat git, atau kode sisi klien. Sediakan `.env.example` berisi placeholder saja tanpa nilai rahasia (KTK Bagian 2.5, Bagian 7.1).
- Login ke `POST https://vsi.esdm.go.id/data/api/login/stakeholder` mengirim `app_id` dan `secret_key` di query string hanya dari backend; **URL login lengkap tidak boleh dicatat di log server/aplikasi**. Token berlaku hingga `expired_at` (masa langganan) dan disimpan di PostgreSQL untuk dipakai ulang sampai `expired_at` atau respons `401`; login ulang paling cepat 1 kali per jam sesuai batas API (KTK Bagian 2.2, Bagian 2.3, Bagian 3.2).
- Tidak membagikan kredensial ke luar tim; repo publik tidak boleh memuat kredensial (P&K Bagian 4.4, P&K Bagian 10.3).
- Hanya memakai endpoint yang tercantum di dokumentasi resmi. Tidak melakukan scanning, fuzzing, brute force, atau uji penetrasi terhadap API MAGMA/sistem PVMBG (KTK Bagian 5).
- Kalau tidak sengaja menemukan kerentanan pada API MAGMA/sistem PVMBG: laporkan tertutup ke panitia ≤ 24 jam (KTK Bagian 6).
- Demo daring wajib HTTPS (KTK Bagian 7.1). Dipenuhi oleh Vercel, yang menyediakan HTTPS untuk domain `*.vercel.app` dan domain kustom.
- Validasi semua masukan (Pydantic di backend, validasi form di frontend); koordinat harus dalam rentang valid; batasi panjang teks (KTK Bagian 7.1).
- Kata sandi admin di-hash (bawaan library auth); sesi/token admin punya masa berlaku; endpoint admin dilindungi; batasi percobaan login (rate limit) pada login admin.
- Header keamanan dasar (CORS dibatasi ke origin frontend, X-Content-Type-Options, dll.).
- Jalankan `pip-audit` dan `npm audit`, lampirkan hasilnya di dokumentasi (KTK Bagian 7.2).
- Sebelum commit: cek riwayat git dengan pemindai secret (misalnya gitleaks) agar tidak ada kredensial yang ikut terkirim.

### 8.2 Akurasi dan Atribusi
- Status dan tingkat aktivitas sama persis dengan MAGMA (KTK Bagian 8.2). Panitia mencocokkan dengan data resmi; yang tidak sesuai dinyatakan tidak memenuhi syarat (KTK Bagian 8.6).
- Istilah yang dipakai: "desa di sekitar kejadian" / "desa dalam radius rekomendasi resmi PVMBG", dan "titik evakuasi terdekat". Tidak memakai "desa terdampak".
- LOREK tidak memberi perintah evakuasi dan tidak menampilkan diri sebagai aplikasi resmi (lihat F-16).
- Radius yang dipilih pengguna selalu diberi label sebagai analisis pengguna. LOREK tidak menampilkan radius hasil prediksi.
- Jika data cache kedaluwarsa, jangan ditampilkan sebagai data terkini (KTK Bagian 8.4).

### 8.3 Performa dan Batas Penggunaan
- Cache wajib ada; polling dilarang dengan interval < 3 detik (KTK Bagian 3.4). Usulan: frontend mengambil dari backend internal setiap ≥ 60 detik, backend mengambil dari MAGMA hanya saat cache kedaluwarsa.
- Batas `/api/v2` sesuai dokumentasi resmi: **60 permintaan/menit** dan **5.000 permintaan/hari** per `app_id` (reset 00:00 UTC / 07:00 WIB). Endpoint publik `my-location` dibatasi 60 permintaan/detik per IP dan hanya dipanggil oleh skrip preprocessing di `scripts/`, bukan saat halaman dibuka.
- Hanya 1 pasang kredensial per tim (KTK Bagian 3.5).
- Data desa dan titik evakuasi Jateng + DIY disiapkan sekali sebagai seed PostgreSQL (dan file GeoJSON di repo), sehingga tidak ada query berat ke layanan luar saat aplikasi berjalan.
- Cache MAGMA di PostgreSQL dibagi oleh semua instance function Vercel, sehingga jumlah panggilan ke MAGMA tetap terkendali walau ada beberapa instance.
- Target: daftar desa dan titik evakuasi untuk satu kejadian muncul < 1 detik di server demo.

### 8.4 Kemudahan Penggunaan
- Tampilan responsif (desktop untuk posko, ponsel untuk relawan).
- Legenda peta jelas; informasi atribusi tidak mengganggu tapi selalu terlihat.

## 9. Sumber Data dan Lisensi

| Data | Sumber | Lisensi | Catatan |
|---|---|---|---|
| Gempa bumi, gerakan tanah, gunung api (status, VAR, VEN, VONA), & level KRB (`my-location`) | API MAGMA (PVMBG) (`https://vsi.esdm.go.id/data`) | Ketentuan panitia; tidak memberi hak kepemilikan ke peserta (P&K Bagian 9.9) | Hanya lewat server tim (`/api/v2`) & skrip `scripts/` (`my-location` statis) |
| Batas desa/kelurahan Jateng + DIY | OpenStreetMap (admin_level 7, relation batas administratif) via Overpass API atau ekstrak Geofabrik | ODbL 1.0 | Atribusi "© OpenStreetMap contributors"; hasil turunan basis data mengikuti share-alike ODbL. Diperlukan karena API MAGMA hanya menyediakan wilayah hingga tingkat kecamatan (`districts`) |
| Titik kumpul/evakuasi | OpenStreetMap (`emergency=assembly_point`) + TEA Kab. Magelang 2012 & 2017 (Portal Data Jateng) + dokumen resmi BPBD/peraturan daerah Jateng dan DIY (lihat Bagian 9.1.3a, koordinat via Nominatim OSM) + input admin | ODbL 1.0; CC BY; peraturan = UU 28/2014 Pasal 42 | OSM hanya 27 titik kumpul di Jateng; geocoding via Nominatim (`nominatim.openstreetmap.org`, ODbL) dengan verifikasi manual; detail di Bagian 9.1.3 |
| Batas administrasi resmi | Geoportal BIG (tanahair.indonesia.go.id) atau SIG BPS | BIG: izin unduh/distribusi/turunan dengan atribusi, dilarang jual kembali (surat BIG 2023, lihat Bagian 9.1.2); SIG BPS belum dicek | Alternatif; OSM tetap utama |
| Tile peta dasar | OpenStreetMap tile server | ODbL + kebijakan penggunaan tile OSM | Jika trafik tinggi, pertimbangkan penyedia tile open source lain; bukan layanan peta proprietary tanpa alternatif/izin (KTK Bagian 10.5) |

Semua dataset dicantumkan di daftar komponen dengan nama, versi/tanggal ambil, sumber, dan lisensi (P&K Bagian 6.5, KTK Bagian 10.7, P&K Bagian 9.6).

### 9.1 Data GIS

Bagian ini merinci tiga jenis data peta yang dipakai LOREK: lokasi kejadian dan gunung api, batas desa Jawa Tengah + DIY, dan titik evakuasi. Hasil riset sumber per 9 Desember 2026 dicantumkan beserta tautannya.

#### 9.1.1 Lokasi kejadian dan gunung api

- **Sumber utama:** API MAGMA (`https://vsi.esdm.go.id/data`):
  - **Gunung api:** `GET /api/v2/volcano/list` memberikan koordinat (`ga_lat_gapi`, `ga_lon_gapi`) dan level (`ga_status` 1–4); `GET /api/v2/volcano/list/status-date` memberikan label level resmi; `var`, `ven`, dan `vona` memberikan detail laporan serta teks rekomendasi resmi (`laporan_terakhir.rekomendasi` / `rekomendasi`). Karena koordinat resmi sudah tersedia di API, **fallback daftar manual gunung api tidak diperlukan dan dihapus**.
  - **Gempa bumi:** `GET /api/v2/earthquake-tsunami` memberikan koordinat episentrum, magnitudo, kedalaman, dan flag `berpotensi_tsunami` (tanpa endpoint tsunami terpisah).
  - **Gerakan tanah:** `GET /api/v2/ground-movement` memberikan tanggapan kejadian; item dengan koordinat `null` ditampilkan di daftar saja, tidak di peta.

#### 9.1.2 Desa Jawa Tengah + DIY

- **Cakupan:** provinsi Jawa Tengah dan DIY (sisi Merapi: Sleman, dll.). Keputusan tim: DIY ikut dimasukkan untuk data desa dan titik evakuasi.
- **Sumber utama:** batas administratif OpenStreetMap `admin_level=7` (desa/kelurahan) untuk Jateng dan DIY, diambil sekali dari ekstrak Geofabrik [Jawa](https://download.geofabrik.de/asia/indonesia/java-latest.osm.pbf) (sekitar 900 MB) atau lewat Overpass API. Lisensi **ODbL 1.0**. Pada 9 Des 2026, server Overpass publik sering gagal dari lingkungan riset (TLS error dan error runtime), jadi ekstrak Geofabrik lebih andal untuk preprocessing.
- **Centroid:** dihitung sekali saat preprocessing (titik representatif poligon) dan disimpan di kolom `centroid_lat`, `centroid_lon`.
- **Jarak:** dihitung dengan rumus **haversine** di Python (pustaka standar `math`), dari lokasi kejadian ke centroid desa. Tidak perlu PostGIS.
- **Poligon/choropleth:** hanya bonus, bukan MVP. MVP cukup titik centroid desa dan daftar desa.
- **Alternatif batas resmi:**
  - [Geoportal/Ina-Geoportal BIG](https://tanahair.indonesia.go.id): menurut surat BIG No. B-13.13/PPIG-BIG/IIG.01.04/3/2023 (13 Maret 2023, [salinan di PLOS ONE](https://journals.plos.org/plosone/article/file?type=supplementary&id=10.1371/journal.pone.0286061.s004)), pengguna boleh mengunduh, mendistribusikan, dan membuat turunan Informasi Geospasial Dasar dengan syarat mencantumkan sumber BIG, dan tidak boleh menjual kembali datanya. Ini izin dengan syarat atribusi, bukan lisensi open source bernama, jadi OSM tetap jadi sumber utama.
  - SIG BPS ([sig.bps.go.id](https://sig.bps.go.id)): lisensi belum dicek.

#### 9.1.3 Titik evakuasi

Hasil riset sumber titik evakuasi (tempat evakuasi sementara/akhir, titik kumpul):

| Sumber | Gratis? | Lisensi | Ada titik evakuasi? | Cakupan & format | Layak untuk lomba? |
|---|---|---|---|---|---|
| **InaRISK BNPB** ([portal](https://inarisk.bnpb.go.id), [ArcGIS REST](https://gis.bnpb.go.id/server/rest/services/inarisk?f=json)) | Ya, layanan GIS bisa dibuka tanpa login | Tidak ditemukan lisensi atau ketentuan penggunaan ulang yang eksplisit. [Disclaimer](https://inarisk.bnpb.go.id/disclaimer) hanya soal tidak adanya endorsement resmi dan skala kajian | Sebagian. Folder `inarisk` didominasi layer bahaya/kerentanan/risiko. Yang terkait evakuasi hanya rencana evakuasi **tsunami** untuk lokasi tertentu: [RENEVAK_tsunami](https://gis.bnpb.go.id/server/rest/services/inarisk/RENEVAK_tsunami/MapServer) (Badung, Bali; layer TITIK_KUMPUL, TES, TEA usulan) dan [Peta_Rencana_Evakuasi_Cilacap1](https://gis.bnpb.go.id/server/rest/services/inarisk/Peta_Rencana_Evakuasi_Cilacap1/MapServer) (Cilacap; TEA 6 fitur, TES yang diusulkan 71 fitur). [Jalur_evakuasi](https://gis.bnpb.go.id/server/rest/services/inarisk/Jalur_evakuasi/MapServer) hanya berisi kelas jalan | Tsunami pesisir, bukan gunung api Jateng | Tidak untuk MVP: tidak ada layer titik evakuasi gunung api Jateng dan lisensinya tidak jelas (KTK Bagian 10.1) |
| **ArcGIS Online "Bencana_Gunung_Merapi"** ([layer Titik_Evakuasi](https://services2.arcgis.com/LvCBNZuwhTWWbvod/ArcGIS/rest/services/Bencana_Gunung_Merapi/FeatureServer/5)) | Ya, bisa di-query | Tidak tercantum; pemilik akun `esri_id`, copyright "Esri, Indonesia, Devi"; dibuat 2014 | Ya, 91 titik | Semuanya di sisi **DIY** Merapi (Kec. Cangkringan 50, Pakem 19, Turi 10, Ngemplak 8, lainnya 4) | Tidak dipakai: lisensi tidak jelas. DIY sudah termasuk wilayah LOREK, tetapi lisensi layer ini tetap tidak diketahui |
| **Portal Data Jawa Tengah** ([data.jatengprov.go.id](https://data.jatengprov.go.id)) | Ya | Mayoritas CC BY | Sebagian. [Data Tempat Evakuasi Akhir Tahun 2017, Kab. Magelang](https://data.jatengprov.go.id/dataset/data-tempat-evakuasi-akhir-tahun-2017): 10 TEA lengkap dengan koordinat, kondisi MCK, status, kapasitas (XLSX, **CC BY**). Dataset lain berupa SOP/peta gambar (Karanganyar, Semarang) tanpa koordinat | Kab. Magelang (sekitar Merapi/Merbabu/Sumbing) | Ya, sebagai pelengkap resmi dengan atribusi Pemkab Magelang |
| **Portal Satu Data Bencana BNPB** ([data.bnpb.go.id](https://data.bnpb.go.id)) | Ya | Beragam; beberapa dataset Sleman tanpa lisensi tercantum (`licence: []`) | Tidak ada dataset titik evakuasi Jateng. Ada [KRB Merapi](https://data.bnpb.go.id/dataset/kawasan-rawan-bencana-ii-krb-ii-gunung-merapi) dan [Radius Jarak Merapi](https://data.bnpb.go.id/dataset/radius-jarak-merapi) dari BPBD Sleman (zona/radius, bukan titik evakuasi) | – | Tidak untuk titik evakuasi |
| **Satu Data Indonesia** ([data.go.id](https://data.go.id)) | Ya | – | Tidak ditemukan dataset titik evakuasi Jateng (API portal tidak merespons dari lingkungan riset; pencarian web hanya menemukan data daerah lain) | – | Belum ada |
| **HDX** ([data.humdata.org](https://data.humdata.org/en/group/idn)) | Ya | ODbL untuk ekspor HOT OSM | Tidak ada dataset titik evakuasi khusus. [Points of Interest of Indonesia](https://data.humdata.org/dataset/hotosm_idn_points_of_interest) berasal dari OSM, jadi sama dengan sumber OSM | Nasional | Sama dengan OSM |
| **Kaggle** | – | – | Tidak ditemukan dataset titik evakuasi gunung api Jateng | – | Tidak perlu |
| **OpenStreetMap** (ekstrak Geofabrik Jawa, 8 Des 2026) | Ya | ODbL 1.0 | Sedikit. Hasil hitung di dalam batas Jawa Tengah: `emergency=assembly_point` **27** fitur (banyak di antaranya titik kumpul kampus di Semarang); `amenity=shelter` 328 fitur, tetapi isinya halte/gazebo/saung, **bukan** tempat evakuasi. Dalam radius 20 km dari puncak: Merapi 1, Merbabu 1, Slamet/Dieng/Sindoro/Sumbing/Lawu 0 titik kumpul | Jateng. DIY: 21 `emergency=assembly_point`, 20 di antaranya di satu kawasan di Kota Yogyakarta, tidak ada di sekitar Merapi | Ya secara lisensi, tetapi terlalu sedikit untuk jadi satu-satunya sumber |

**Rekomendasi titik evakuasi:**
1. **Sumber data awal (seed):** gabungan titik `emergency=assembly_point` dari OpenStreetMap (ODbL) dan data Tempat Evakuasi Akhir Kab. Magelang 2012 (17 TEA) dan 2017 (10 TEA) dari Portal Data Jawa Tengah (keduanya CC BY; gabungan = 27 lokasi berbeda, semua dengan koordinat), dicantumkan sebagai "Sumber: Pemerintah Kabupaten Magelang, Portal Data Jawa Tengah (CC BY)".
2. **Pelengkap dari dokumen resmi BPBD/peraturan daerah (Jateng + DIY):** fakta (nama, lokasi, kapasitas) dari dokumen di Bagian 9.1.3a di-seed lewat skrip atau dimasukkan admin lewat CRUD, dengan sumber dicantumkan per titik. Titik yang dimasukkan admin diberi label sumbernya dan tidak disebut "resmi" jika sumbernya tidak jelas.
3. **Tidak dipakai:** InaRISK (tidak ada layer titik evakuasi gunung api Jateng, lisensi tidak jelas) dan layer ArcGIS Online Merapi dengan 91 titik (lisensi tidak jelas, walaupun sekarang sisi DIY termasuk wilayah LOREK). Kaggle tidak diperlukan.

Untuk Sleman (DIY), pengganti layer ArcGIS Online adalah dokumen resmi seperti Perbup Sleman No. 4 Tahun 2025 dan Pergub DIY No. 62 Tahun 2020 (lihat Bagian 9.1.3a). Layer ArcGIS Online tetap dicatat di riset sumber BPBD/DIY.

Setiap titik menyimpan kolom sumber dan lisensi, sehingga daftar komponen dan atribusi di aplikasi bisa dibuat otomatis.

#### 9.1.3a Dokumen resmi BPBD/pemerintah tentang titik evakuasi (Jateng + DIY)

Riset 9 Desember 2026 terhadap dokumen publik (rencana kontinjensi, peraturan bupati/gubernur, portal data). Catatan mentah: `data-riset/bpbd-sources.md`.

| Gunung (kabupaten) | Dokumen, penerbit, tahun | Format | Koordinat? | Perkiraan jumlah titik |
|---|---|---|---|---|
| Merapi, sisi DIY (Sleman) | [Pergub DIY No. 62 Tahun 2020, Rencana Kontijensi Tingkat Provinsi untuk Ancaman Erupsi Gunung Merapi](https://peraturan.bpk.go.id/Download/148090/Pergub%20DIY%20No.62%20Tahun%202020%20ttg%20Rencana%20Kontijensi%20Tingkat%20Provinsi%20Untuk%20Ancaman%20Erupsi%20Gunung%20Merapi.pdf), Gubernur DIY, 2020 | PDF tabel (Tabel 5.6: kecamatan, desa, lokasi pengungsian, daya tampung) | Tidak | ±17 barak/lokasi pengungsian (Turi, Pakem, Cangkringan) |
| Merapi, sisi DIY (Sleman) | [Perbup Sleman No. 4 Tahun 2025 tentang Jalur Evakuasi Bencana Gunungapi Merapi](https://peraturan.bpk.go.id/Download/377249/Perbup%20Sleman%20Nomor%204%20Tahun%202025.pdf), Bupati Sleman, 2025 | PDF tabel jalur evakuasi I–V (titik kumpul → barak) | Tidak | ±35 nama barak berbeda; ratusan entri titik kumpul |
| Merapi, sisi DIY (Sleman) | [Linktree Mitigasi BPBD Sleman](https://linktr.ee/mitigasibpbdsleman) ("Peta Persebaran Titik Kumpul", "Peta Barak Pengungsian", data spasial SHP) | Tautan peta/Google Drive | Deskripsi menyebut koordinat titik kumpul; belum dibuka | Belum dicek |
| Merapi, sisi Jateng (Magelang) | [Data TEA Kab. Magelang 2012](https://data.jatengprov.go.id/dataset/data-tempat-evakuasi-akhir-tahun-2012) dan [2017](https://data.jatengprov.go.id/dataset/data-tempat-evakuasi-akhir-tahun-2017), Pemkab Magelang, Portal Data Jateng | XLSX tabel | **Ya** | 17 + 10 = 27 lokasi berbeda; **CC BY** |
| Merapi, sisi Jateng (Magelang) | [Perbup Magelang No. 6 Tahun 2021, Rencana Kontingensi Erupsi Gunung Merapi](https://peraturan.bpk.go.id/Home/Download/181525/perbup-6-2021-renkon-erupsi-gunung-merapi.pdf), Bupati Magelang, 2021 | PDF tabel (desa KRB III ↔ desa penyangga + kapasitas TEA/barak) | Tidak (tingkat desa) | ±50 desa penyangga |
| Merapi, sisi Jateng (Magelang, Boyolali, Klaten) | [Update Renkon 4.0 Erupsi Merapi 2018 – Tahap Final 2021](https://ppid.bpbd.jatengprov.go.id/wp-content/uploads/2023/01/UPDATE-RENKON-4.0-MERAPI-2018-TAHAP-FINAL-2021.pdf), BPBD Prov. Jateng, 2021 | PDF tabel (Tabel 4 sister village; Tabel 5 lokasi pengungsian + kapasitas) | Tidak | Tabel 5: Boyolali ±9, Klaten 6 lokasi |
| Merapi, sisi Jateng (Klaten) | [Perbup Klaten No. 34 Tahun 2019, Rencana Kontingensi Erupsi Gunung Merapi](https://peraturan.bpk.go.id/Download/188006/34.pdf), Bupati Klaten, 2019 | PDF tabel lokasi pengungsian + kapasitas | Tidak | 3 shelter + 3 pengungsian utama |
| Slamet (Pemalang, Brebes, Banyumas, Tegal, Purbalingga) | [Rencana Kontinjensi Erupsi Gunung Api Slamet 2021](https://ppid.jatengprov.go.id/wp-content/uploads/2022/08/3.-Rencana-Kontijensi-Erupsi-Gunung-Slamet-2021.pdf), BPBD Prov. Jateng, 2021 | PDF tabel rencana jalur evakuasi (kolom "Lokasi Aman Bencana") + peta lampiran Pemalang | Tidak | ±35 baris desa; sebagian menyebut lokasi (balai desa, lapangan, sekolah) |
| Dieng (Banjarnegara, Batang, Wonosobo) | [Rencana Kontinjensi Gas Beracun Erupsi Gunung Api Dieng 2019](https://ppid.jatengprov.go.id/wp-content/uploads/2022/08/2.-Rencana-Kontijensi-Gas-Beracun-Gunung-Api-Dieng-2019.pdf), BPBD Prov. Jateng, 2019 | PDF teks/daftar jalur evakuasi per desa | Tidak (tingkat desa/dusun) | ±14 pasangan desa asal → tujuan evakuasi |
| Merbabu; Sindoro & Sumbing (Temanggung, Wonosobo, Magelang); Lawu (Karanganyar) | Tidak ditemukan dokumen resmi publik yang memuat daftar titik evakuasi | – | – | – |

Layer ArcGIS Online Merapi (91 titik, sisi DIY) tetap **dikecualikan** karena lisensinya tidak diketahui.

**Aturan pemakaian dokumen resmi BPBD:**
1. Ambil **fakta saja**: nama titik, lokasi (desa/dusun/alamat), dan kapasitas. Jangan menyalin peta atau gambar dari dokumen.
2. Setiap titik menyimpan **sumber per titik** di kolom `sumber`, `sumber_url`, dan `lisensi` (mis. "Pergub DIY No. 62 Tahun 2020, Tabel 5.6"), sehingga tampil di aplikasi dan daftar komponen.
3. **Titik tanpa koordinat (geocoding Nominatim OSM sekali jalan):**
   - Dicari menggunakan skrip Python sekali jalan di folder `scripts/` (bukan bagian dari aplikasi runtime).
   - **Input:** CSV berisi `nama`, `alamat`, `desa`, `kecamatan`, `kabupaten`, dan `sumber` dokumen.
   - **Geocoding:** memanggil **Nominatim OSM** (`nominatim.openstreetmap.org`) dengan mematuhi kebijakan pemakaiannya: maksimal **1 request per detik**, header `User-Agent` jelas (`lorek-hackathon`), dan menyimpan hasil ke cache lokal agar tidak melakukan query ulang.
   - **Output:** CSV berisi `lat`, `lon`, `status` (`ketemu`, `meleset ke desa`, `tidak ketemu`), dan `lokasi_perkiraan = true`.
   - **Verifikasi:** semua hasil dicek manual di peta OSM sebelum dimuat ke database; titik dengan status `tidak ketemu` diisi manual lewat form admin. **Dilarang** memakai koordinat dari Google Maps atau dari AI tanpa verifikasi.
   - **Opsional bonus:** tombol `"cari alamat"` di form admin yang memanggil Nominatim OSM (dengan rate limit & atribusi yang sama).
4. **UU 28/2014 Pasal 42 huruf b** menyatakan tidak ada hak cipta atas "peraturan perundang-undangan", sehingga Perbup/Pergub termasuk. **Catatan ini bukan nasihat hukum**; peta/gambar di lampiran bisa punya status berbeda, jadi tetap tidak disalin.
5. Titik dari dokumen resmi tetap ditampilkan sebagai "titik evakuasi terdekat" dengan sumbernya, bukan sebagai arahan resmi LOREK (F-16).

**Pertanyaan briefing:** Apakah tim boleh memakai dokumen resmi BPBD/peraturan daerah (renkon, Perbup/Pergub) sebagai sumber data titik evakuasi dengan mencantumkan atribusi per titik?

#### 9.1.4 Atribusi

- Peta: "© OpenStreetMap contributors" (tautan ke [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright)) untuk tile dan data OSM.
- Jika memakai data Magelang: "Sumber titik evakuasi: Pemerintah Kabupaten Magelang (CC BY)".
- Jika memakai dokumen BPBD/peraturan daerah: sumber per titik, mis. "Sumber: Pergub DIY No. 62 Tahun 2020, Tabel 5.6" (Bagian 9.1.3a).
- Geocoding titik evakuasi BPBD: `"Geocoding © OpenStreetMap contributors (ODbL), via Nominatim"`.
- Data level KRB per titik: `"Sumber KRB: Badan Geologi/PVMBG via API MAGMA"`.
- Informasi kebencanaan MAGMA tetap memakai "MAGMA Indonesia, PVMBG", waktu pembaruan, dan disclaimer bukan kanal resmi (KTK Bagian 8.1).
- Dokumentasi dan daftar komponen mencantumkan setiap dataset: nama, versi/tanggal ambil, sumber, lisensi (P&K Bagian 6.5, KTK Bagian 10.7).

#### 9.1.5 Alur preprocessing (sekali jalan)

```text
Geofabrik java-latest.osm.pbf
  ├─ filter batas admin_level=7 di provinsi Jawa Tengah + DIY → data/desa_jateng_diy.geojson (poligon + centroid)
  └─ filter emergency=assembly_point di Jawa Tengah + DIY     → data/titik_evakuasi_osm.csv
Portal Data Jateng: TEA Magelang 2012 & 2017 (XLSX)            → data/titik_evakuasi_magelang.csv
Dokumen resmi BPBD/Perbup/Pergub (Bagian 9.1.3a, fakta saja)          → skrip geocoding Nominatim (1 req/s, cache lokal, cek manual di OSM) → data/titik_evakuasi_bpbd.csv (lat, lon, status, lokasi_perkiraan=true, sumber, sumber_url)
                                   ↓ skrip seed
                          PostgreSQL (Neon, hanya database): villages, evacuation_points
                                   ↓ skrip scripts/fetch_krb.py (sekali jalan, my-location + jeda + cache)
                          PostgreSQL (Neon): update krb_level, krb_gunung di villages & evacuation_points
```

- Tools preprocessing yang bersifat open source (pyosmium; GDAL/ogr2ogr bila perlu) dicatat di daftar komponen. Preprocessing dijalankan sekali di laptop/lokal, **tidak** di dalam function Vercel.
- File hasil preprocessing disimpan di repo beserta tanggal ambil dan sumbernya, supaya PVMBG bisa membangun ulang (KTK Bagian 10.2).

## 10. Arsitektur Tingkat Tinggi

```mermaid
flowchart LR
    subgraph Klien["Browser (React + Vite, Leaflet langsung)"]
        UI["LOREK: peta kejadian se-Indonesia,\ndaftar kejadian, desa, titik evakuasi, admin"]
    end
    subgraph Vercel["Vercel (HTTPS, monorepo lorek)"]
        FE["Frontend statis\n/frontend"]
        subgraph Fn["Function serverless /api (FastAPI)"]
            API["API internal tim"]
            ADAPTER["Adapter MAGMA\n(auth token, pemetaan data)"]
            GEO["Layanan spasial\n(haversine, radius pilihan pengguna)"]
            AUTH["Auth admin\n(fastapi-users)"]
        end
    end
    subgraph PG["PostgreSQL (Neon — hanya database)"]
        DB[("villages, evacuation_points,\nusers")]
        CACHE[("magma_cache + TTL")]
        TOKEN[("magma_token\n(berlaku hingga expired_at)")]
    end
    MAGMA["API MAGMA (PVMBG)"]
    TILE["Tile OpenStreetMap"]

    UI -- "HTTPS" --> FE
    UI -- "HTTPS /api" --> API
    UI -- tile --> TILE
    API --> CACHE
    ADAPTER --> TOKEN
    CACHE --> ADAPTER -- "Bearer token, server-side" --> MAGMA
    API --> GEO --> DB
    AUTH --> DB
```

Struktur repo `lorek` (monorepo):

```text
lorek/
  frontend/        React + Vite + Leaflet (build statis)
  api/             FastAPI (function serverless Vercel), SQLAlchemy
  data/            hasil preprocessing (GeoJSON desa Jateng + DIY, CSV titik evakuasi)
  scripts/         preprocessing sekali jalan (pyosmium), seed basis data
  vercel.json      routing: /api/* → function Python, selain itu → frontend
  .env.example     tanpa nilai rahasia
```

**Prinsip:**
- Browser tidak pernah memanggil API MAGMA langsung dan tidak pernah menyimpan Secret Key/token (KTK Bagian 2.6).
- **Adapter MAGMA**: satu modul yang mengubah respons API MAGMA (`https://vsi.esdm.go.id/data`) menjadi model internal tim (`EarthquakeEvent`, `VolcanoStatus`, `GroundMovementEvent`, `VonaNotice`).
- Layanan spasial: perhitungan jarak memakai rumus haversine di Python (`math`) dari koordinat kejadian ke centroid desa.
- **Deploy:** frontend dan backend sama-sama di Vercel dari satu repo GitHub `lorek`. HTTPS disediakan Vercel (KTK Bagian 7.1).
- **Tanpa cron:** data MAGMA `/api/v2` diambil saat ada permintaan. Jika cache PostgreSQL masih berlaku (TTL 1–2 menit, aman di bawah batas 60 req/menit & 5.000 req/hari), backend memakai cache; jika sudah lewat, backend memanggil MAGMA lalu menyimpan hasil beserta waktu pengambilan. Waktu pembaruan selalu ditampilkan (KTK Bagian 8.4).
- **Token MAGMA** disimpan di tabel PostgreSQL dan dipakai ulang hingga `expired_at` atau respons `401` (login ulang paling cepat 1 kali per jam, KTK Bagian 3.2). Nilai token tidak pernah dikirim ke frontend dan URL login (yang membawa `app_id` & `secret_key` di query string) tidak pernah dicatat di log.
- **Function serverless bersifat stateless:** tidak menyimpan cache atau token di memori antar-permintaan; semua status disimpan di PostgreSQL.
- **Cadangan:** Google Cloud Run (Ridwan punya kredit GCP) hanya dipakai jika nanti perlu proses yang berjalan lama; **bukan** bagian MVP.
- **Database:** PostgreSQL di **Neon** hanya dipakai sebagai database. Login admin tetap menggunakan `fastapi-users` di backend (tidak memakai fitur auth atau storage Neon).
- **Portabilitas:** Vercel dan Neon adalah platform hosting. Kode aplikasi dijaga portabel: PostgreSQL biasa (tanpa fitur khusus penyedia) dan FastAPI standar, sehingga bisa dijalankan di server/host lain. Keterkaitannya dengan aturan layanan runtime proprietary (KTK Bagian 10) ditanyakan ke panitia di briefing (Bagian 19).

### Model Internal (bukan skema API MAGMA)

```text
EarthquakeEvent
  id, terjadi_pada (waktu + zona), lintang, bujur, magnitudo?, kedalaman_km?,
  intensitas?, berpotensi_tsunami (bool), wilayah_teks?,
  sumber = "MAGMA Indonesia, PVMBG", diterbitkan_pada?

VolcanoStatus
  id, code, nama_gunung, lintang, bujur, ga_status (1..4),
  status_resmi (label resmi dari status-date),
  rekomendasi_resmi? (teks verbatim VAR/VEN), tanggal_laporan?,
  catatan_sektoral? (mis. Merapi sektoral per alur sungai),
  diperbarui_pada, sumber

GroundMovementEvent
  id, judul, terjadi_pada, lintang?, bujur? (null → daftar saja),
  provinsi?, kabupaten_kota?, kecamatan?, kelurahan?,
  deskripsi?, rekomendasi?, sumber

VonaNotice
  uuid, noticenumber, volcano_code, volcano_name, lintang, bujur,
  cu_code, issued_utc, description?, sumber
```
Tanda `?` = opsional, tergantung ketersediaan di API.

## 11. Model Data

**Tabel `evacuation_points`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | integer/UUID | PK |
| nama | text | wajib, maks. 200 karakter |
| jenis | enum | `gedung_pengungsian`, `titik_kumpul`, `lainnya` |
| lintang, bujur | float | wajib untuk ditampilkan di peta, rentang -90..90 / -180..180; titik dari dokumen tanpa koordinat diisi lewat penentuan admin |
| lokasi_perkiraan | boolean | `true` jika koordinat hasil perkiraan dari nama tempat, bukan dari sumber |
| desa_kode | text | opsional, relasi ke desa |
| alamat | text | opsional |
| kapasitas | integer | opsional |
| sumber | text | wajib, sumber per titik; mis. "OpenStreetMap", "Pemkab Magelang – Portal Data Jateng (TEA 2017)", "Pergub DIY No. 62 Tahun 2020, Tabel 5.6" |
| sumber_url | text | opsional, tautan sumber |
| lisensi | text | mis. "ODbL 1.0", "CC BY 4.0", "Input admin" |
| krb_level | integer | opsional, level KRB `1..3` (`volcano.indga` dari `scripts/fetch_krb.py`) |
| krb_gunung | text | opsional, nama gunung api (`volcano.namobj`), NULL jika di luar KRB |
| created_at, updated_at | datetime | |

**Tabel `villages`** (seed dari GeoJSON OSM, Jawa Tengah + DIY)

| Kolom | Tipe | Keterangan |
|---|---|---|
| kode | text | PK (mis. kode OSM relation atau kode wilayah jika tersedia) |
| nama | text | |
| kecamatan, kabupaten | text | |
| provinsi | text | `Jawa Tengah` atau `DIY` |
| centroid_lat, centroid_lon | float | untuk perhitungan cepat |
| krb_level | integer | opsional, level KRB `1..3` (`volcano.indga` dari `scripts/fetch_krb.py`) |
| krb_gunung | text | opsional, nama gunung api (`volcano.namobj`), NULL jika di luar KRB |
| geometry | GeoJSON/TEXT | poligon batas desa |

**Tabel `users`** (admin)

| Kolom | Tipe | Keterangan |
|---|---|---|
| id, email, hashed_password, is_active, created_at | | Dikelola library auth |

**Tabel `magma_cache`** (PostgreSQL)

| Kolom | Keterangan |
|---|---|
| kunci, payload (model internal), diambil_pada, kedaluwarsa_pada | TTL 1–2 menit, sesuai batas 60 req/menit & 5.000 req/hari. Dipakai untuk label kesegaran data (KTK Bagian 8.4) |

**Tabel `magma_token`** (PostgreSQL)

| Kolom | Keterangan |
|---|---|
| token (hanya di server), diperoleh_pada, expired_at | Berlaku hingga `expired_at` (masa langganan) atau hingga respons `401`; login ulang paling cepat 1 kali per jam (KTK Bagian 3.2). Tidak pernah dikirim ke frontend |

## 12. Stack dan Komponen (draf daftar komponen)

Versi diisi saat implementasi. Daftar akhir wajib memuat nama, versi, sumber, dan lisensi (P&K Bagian 6.5, KTK Bagian 10.7).

| Komponen | Peran | Sumber | Lisensi |
|---|---|---|---|
| FastAPI | Backend | PyPI | MIT |
| Uvicorn | Server ASGI | PyPI | BSD-3-Clause |
| Pydantic | Validasi | PyPI | MIT |
| httpx | Klien HTTP server-side ke MAGMA | PyPI | BSD-3-Clause |
| fastapi-users | Auth email + kata sandi | PyPI | MIT |
| SQLAlchemy | ORM | PyPI | MIT |
| PostgreSQL (dihosting di Neon, hanya database) | Basis data: desa, titik evakuasi, admin (`fastapi-users`), cache MAGMA, token MAGMA | postgresql.org | PostgreSQL License |
| Driver PostgreSQL untuk Python (psycopg) | Koneksi SQLAlchemy → PostgreSQL | PyPI | LGPL-3.0 (cek saat kunci versi) |
| Vercel (hosting frontend + function serverless `/api`) | Deploy demo HTTPS | vercel.com | Platform hosting (bukan komponen open source yang didistribusikan); lihat catatan portabilitas |
| Neon (hosting PostgreSQL) | Hosting basis data (hanya DB; tanpa auth/storage vendor) | neon.tech | Platform hosting; PostgreSQL-nya sendiri open source |
| Shapely | Operasi geometri (opsional) | PyPI | BSD-3-Clause |
| pyosmium | Preprocessing data OSM (sekali jalan) | PyPI | BSD-2-Clause (cek saat kunci versi) |
| Nominatim (OpenStreetMap) | Geocoding sekali jalan untuk titik evakuasi dokumen BPBD (`scripts/`); opsional tombol "cari alamat" admin | nominatim.openstreetmap.org | GPL-2.0+ (layanan/kode); data ODbL 1.0 |
| React | Frontend | npm | MIT |
| Vite | Build frontend | npm | MIT |
| Leaflet | Peta | npm | BSD-2-Clause |
| (tidak dipakai) react-leaflet | – | – | Tim memakai Leaflet langsung, jadi pertanyaan lisensi Hippocratic-2.1 tidak berlaku lagi |
| Data OSM | Desa, titik kumpul | openstreetmap.org | ODbL 1.0 |
| pip-audit, npm audit | Pemindaian dependensi | PyPI / npm | Apache-2.0 / Artistic-2.0 |

**Catatan platform hosting:** Vercel dan Neon adalah platform hosting, bukan bagian dari kode aplikasi. Perlu dicek terhadap aturan layanan runtime proprietary (KTK Bagian 10): kode LOREK dijaga portabel (PostgreSQL biasa, FastAPI standar, frontend statis), sehingga bisa di-deploy di mana saja, misalnya Cloud Run atau VPS. Jika aturannya belum jelas, jadikan pertanyaan briefing (Bagian 19).

Catatan: lisensi setiap komponen wajib diverifikasi saat penguncian versi (KTK Bagian 10.1, Bagian 10.2). Alat bantu pengembangan seperti Antigravity dan asisten AI tidak termasuk kewajiban open source (KTK Bagian 10.3), tetapi asisten AI wajib dicantumkan beserta kegunaannya di dokumentasi (KTK Bagian 9).

## 13. Rencana 4 Hari (10–13 Desember 2026)

**Pembagian peran:** Ridwan → backend, adapter MAGMA, data spasial, keamanan. Abyan → frontend React + Leaflet, UI/UX, dokumentasi tampilan dan video.

| Hari | Ridwan (backend/data) | Abyan (frontend/peta) | Bersama |
|---|---|---|---|
| **Rab 10 Des** | Ikut technical briefing; baca dokumentasi API; petakan endpoint → model internal di adapter; struktur monorepo `lorek` (`/api`, `/frontend`, `vercel.json`), `.env.example`; skema Neon PostgreSQL (villages, evacuation_points, magma_cache, magma_token) | Ikut briefing; kerangka React (Vite) + Leaflet langsung; mock UI LOREK dengan data contoh model internal | Tanyakan ke panitia: hosting Vercel/Neon vs aturan layanan runtime proprietary; pemakaian dokumen resmi BPBD dengan atribusi; sepakati kontrak API internal (bentuk JSON) |
| **Kam 11 Des** | Integrasi API MAGMA sungguhan (token disimpan di DB, dipakai ulang ±1 jam; cache PostgreSQL TTL 1–2 menit); preprocessing pyosmium desa & titik kumpul Jateng + DIY dari ekstrak Geofabrik; layanan radius/jarak (haversine, pilihan 5/10/15/20 km + radius resmi jika ada) | Peta kejadian se-Indonesia + gunung api, layer desa & titik evakuasi Jateng + DIY; catatan "Data desa belum tersedia untuk wilayah ini" untuk kejadian di luar Jateng + DIY; pemilih radius; panel daftar kejadian; komponen atribusi + waktu + disclaimer | Tes ujung-ke-ujung pertama; deploy awal ke Vercel |
| **Jum 12 Des** | Auth admin (fastapi-users), CRUD titik evakuasi + validasi; seed titik evakuasi dari TEA Magelang 2012/2017 dan fakta dari dokumen resmi BPBD (Bagian 9.1.3a, geocoding via skrip Nominatim 1 req/s + cek manual OSM) dengan sumber per titik; indikator kesegaran cache | Halaman admin (login, form CRUD, opsional tombol "cari alamat" Nominatim); panel daftar desa & titik evakuasi terdekat; responsif | Review istilah (tidak ada "desa terdampak"/label bahaya buatan/perintah evakuasi/kesan resmi) |
| **Sab 13 Des** | Finalisasi deploy Vercel (HTTPS), cek cold start dan ukuran function; `pip-audit`; cek secret di riwayat git; daftar komponen backend + platform hosting | `npm audit`; rekam video demo; dokumentasi (README) bagian tampilan | Lengkapi dokumentasi & daftar komponen; submit **sebelum 14 Des** (target: malam 13 Des) |

**Target internal:** submit Sabtu 13 Desember malam, agar ada cadangan waktu sebelum batas "sebelum 14 Desember 2026" (P&K Bagian 5.4).

## 14. Checklist Hasil Karya (P&K Bagian 6)

| # | Kewajiban (P&K Bagian 6) | Isi untuk tim ini | Status |
|---|---|---|---|
| 1 | Kode sumber lengkap untuk menjalankan, membangun, mengembangkan | Repo `lorek` (monorepo): `/frontend`, `/api`, `vercel.json`, `data/` (GeoJSON desa Jateng + DIY, CSV titik evakuasi), `scripts/` (preprocessing pyosmium, seed), `.env.example`, lockfile dependensi | ☐ |
| 2 | Aplikasi yang bisa dijalankan/didemonstrasikan | URL demo HTTPS di Vercel + cara menjalankan lokal (PostgreSQL lokal/Neon) | ☐ |
| 3a | Nama dan deskripsi aplikasi | **LOREK (Lokasi & Rekomendasi Evakuasi Kebencanaan)** + deskripsi ide 2 (versi aman) | ☐ |
| 3b | Permasalahan yang diselesaikan | Bagian 2 PRD ini | ☐ |
| 3c | Fitur utama dan cara kerja | Bagian 7 + diagram Bagian 10 | ☐ |
| 3d | Pemanfaatan API MAGMA | Data apa yang diambil, lewat adapter, cache, penanganan token | ☐ |
| 3e | Teknologi yang digunakan | Bagian 12 | ☐ |
| 3f | Petunjuk instalasi/penggunaan | Langkah backend & frontend, isi `.env.example` | ☐ |
| 3g | Tautan repository (jika daring) | – | ☐ |
| 3 | Daftar asisten AI + kegunaan | Antigravity dan asisten lain yang dipakai (KTK Bagian 9) | ☐ |
| 3 | Hasil pemindaian kerentanan dependensi | Output `pip-audit` dan `npm audit` (KTK Bagian 7.2) | ☐ |
| 4 | Video singkat demonstrasi | Skenario: pilih kejadian gempa → daftar desa di sekitar → titik evakuasi terdekat → status gunung api → login admin CRUD | ☐ |
| 5 | Daftar komponen & dependensi (nama, versi, sumber, lisensi) | Bagian 12 dilengkapi versi | ☐ |

Tambahan pemeriksaan sebelum submit: tidak ada kredensial di repo/riwayat (KTK Bagian 7.1); atribusi dan disclaimer di setiap tampilan (KTK Bagian 8.1), termasuk atribusi Nominatim jika dipakai; tidak ada logo PVMBG/Badan Geologi/Kementerian ESDM (KTK Bagian 8.5); istilah UI sesuai aturan bahasa ("titik evakuasi terdekat", "desa dalam radius rekomendasi resmi PVMBG"; tanpa perintah evakuasi, tanpa kesan resmi) (F-16); setiap titik evakuasi mencantumkan sumbernya (Bagian 9.1.3a); platform hosting (Vercel, Neon) tercatat di daftar komponen beserta catatan portabilitas.

## 15. Pemetaan ke Kriteria Penilaian (P&K Bagian 7)

| Aspek | Bobot | Bagaimana produk menjawab |
|---|---|---|
| Relevansi dan dampak | 25% | Membantu BPBD dan relawan menyusun daftar desa di sekitar kejadian dan titik evakuasi terdekat dengan cepat, berbasis data resmi |
| Inovasi dan kreativitas | 20% | Menggabungkan data kejadian MAGMA dengan data wilayah dan titik evakuasi dalam satu alur keputusan; fokus pada pengguna BPBD/relawan |
| Pemanfaatan dan integrasi API MAGMA | 20% | API MAGMA sebagai sumber utama kejadian dan status; adapter, cache, dan pengelolaan token sesuai ketentuan |
| Fungsionalitas dan kualitas teknis | 20% (keamanan 7) | MVP lengkap dan jalan; server-side proxy, env vars, validasi, admin ber-auth, HTTPS, hasil audit dependensi |
| Keberlanjutan | 15% | Arsitektur adapter memudahkan menambah gerakan tanah, tsunami, wilayah lain, dan notifikasi; data titik evakuasi bisa dikelola admin |

Juri juga dapat mempertimbangkan keamanan, keakuratan informasi, kemudahan penggunaan, dan manfaat (P&K Bagian 7, ketentuan penilaian 4).

## 16. Risiko dan Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| API MAGMA tidak menyediakan field angka radius resmi (dan Merapi bersifat sektoral) | Lingkaran radius resmi tidak dapat digambar otomatis | Hapus asumsi lingkaran radius resmi; gunakan radius bantu 5/10/15/20 km berlabel bukan rekomendasi resmi + tampilkan teks rekomendasi resmi apa adanya beserta tanggal laporan dan catatan sektoral Merapi |
| Kejadian signifikan di Jateng + DIY jarang terjadi saat demo | Demo analisis desa kurang "hidup" | Peta menampilkan kejadian MAGMA se-Indonesia; untuk demo, pilih kejadian di Jateng + DIY dari data terbaru atau siapkan skenario dari kejadian terbaru yang ada |
| Batas permintaan API (60/menit, 5.000/hari) & login 1x/jam | Data gagal dimuat (`429`) | Cache PostgreSQL dengan TTL 1–2 menit, token di DB dipakai hingga `expired_at` atau `401` (login ulang maks 1x/jam), tanpa cron dan tanpa polling cepat (KTK Bagian 3) |
| Data titik evakuasi terbuka sedikit: OSM hanya 27 titik kumpul di Jateng dan 21 di DIY (20 di antaranya di satu kawasan di Kota Yogyakarta); InaRISK tidak punya layer titik evakuasi gunung api Jateng dan lisensinya tidak jelas | Daftar titik evakuasi sedikit, terutama di sekitar gunung api | Gabungkan OSM (ODbL) + TEA Kab. Magelang 2012/2017 (27 lokasi, CC BY, berkoordinat) + fakta dari dokumen resmi BPBD/Perbup/Pergub untuk Merapi (Jateng dan Sleman), Slamet, Dieng (Bagian 9.1.3a) + input admin, semua dengan sumber per titik. Merbabu, Sindoro/Sumbing, Lawu: belum ada dokumen resmi yang ditemukan |
| Server Overpass publik tidak stabil | Preprocessing desa/titik kumpul tertunda | Pakai ekstrak Geofabrik Jawa (sudah diunduh: `data-riset/java-latest.osm.pbf`) |
| Endpoint `my-location` dipanggil berlebihan saat user membuka peta | Latensi lambat atau terkena rate limit | Ambil sekali lewat skrip `scripts/fetch_krb.py` (jeda antar-request & cache lokal) lalu simpan ke kolom `krb_level` & `krb_gunung` di `villages` dan `evacuation_points` |
| Kredensial bocor ke repo (terutama saat vibe-coding) | Kredensial dicabut; kebocoran kedua = pelanggaran (KTK Bagian 2.8, Bagian 2.9) | `.env` di `.gitignore`, `.env.example`, pemindai secret sebelum commit |
| Bentrok dengan Archil Holiday Hackathon (deadline 15 Des 14.59 WIB) | Waktu kurang | Kunci MVP 13 Des; fitur opsional dibuang lebih dulu |
| Istilah/label yang dianggap menafsirkan ulang | Pengurangan nilai / tidak memenuhi syarat (KTK Bagian 8.6) | Review istilah di hari ke-3; hanya istilah resmi MAGMA |
| Titik BPBD tanpa koordinat hasil geocoding Nominatim meleset atau tidak ketemu | Pin titik evakuasi tidak akurat | Skrip geocoding `scripts/` patuhi 1 req/detik + User-Agent `lorek-hackathon` + cache lokal; status (`ketemu`/`meleset ke desa`/`tidak ketemu`) & `lokasi_perkiraan = true`; cek manual di peta OSM sebelum seed; yang tidak ketemu diisi lewat admin; dilarang ambil koordinat dari Google Maps atau AI tanpa verifikasi |
| Hosting demo berbayar | Biaya | Pakai paket gratis Vercel dan Neon; konfirmasi sebelum ada biaya |
| **Vercel cold start** (function Python baru menyala setelah idle) | Permintaan pertama lambat | Cache PostgreSQL mengurangi panggilan ke MAGMA; jaga dependensi function tetap kecil; tampilkan waktu pembaruan agar pengguna tahu kesegaran data |
| **Batas waktu dan ukuran function Vercel** (durasi maksimum 300 detik di Hobby; ukuran bundle 250 MB, atau 500 MB untuk Python, [Vercel Functions Limits](https://vercel.com/docs/functions/limitations)) | Deploy gagal atau permintaan timeout | Preprocessing OSM (file 900 MB) dijalankan sekali di lokal, hasilnya di-seed ke PostgreSQL; function hanya berisi API ringan; `excludeFiles` untuk file besar |
| **Function serverless stateless** (memori tidak dijamin bertahan antar-permintaan) | Cache/token hilang → login/permintaan MAGMA berulang, melanggar batas 1 login per jam | Cache dan token MAGMA disimpan di PostgreSQL, bukan di memori function |
| Platform hosting (Vercel, Neon) dianggap layanan runtime proprietary | Pertanyaan dari juri terkait KTK Bagian 10 | Kode portabel (PostgreSQL biasa, FastAPI standar, frontend statis), bisa di-deploy di host lain; tanyakan ke panitia di briefing (Bagian 19) |

## 17. Hasil Verifikasi Dokumentasi API (10 Desember)

Berdasarkan [docs/api-magma.md](api-magma.md), hal-hal berikut sudah terkonfirmasi:
1. **Gempa bumi, gunung api, gerakan tanah, & VONA:** Tersedia beserta koordinatnya (`volcano/list`, `earthquake-tsunami`, `ground-movement` — sebagian null, `vona`); tsunami hanya berupa flag `berpotensi_tsunami`.
2. **Koordinat gunung api:** Tersedia langsung di `GET /api/v2/volcano/list`, sehingga fallback daftar manual dihapus.
3. **Radius rekomendasi resmi PVMBG:** Tidak ada field angka radius; tersedia teks rekomendasi resmi di VAR/VEN (untuk Merapi bersifat sektoral per alur sungai).
4. **Auth & rate limit:** Login `POST /api/login/stakeholder` (query string), token berlaku hingga `expired_at` (login ulang maks 1x/jam), batas `/api/v2` = 60/menit & 5.000/hari.
5. **KRB & wilayah administratif:** Level KRB (`indga` 1–3) tersedia per titik lewat `/api/public/geohazard/my-location`; wilayah API hanya sampai kecamatan (`districts`), sehingga desa & titik evakuasi tetap dari sumber luar API.

Keputusan tim (tidak perlu ditanyakan lagi): nama LOREK dan repo `lorek`; wilayah desa & titik evakuasi Jateng + DIY; peta kejadian se-Indonesia; pilihan radius bantu 5/10/15/20 km (bukan radius resmi); stack React (Vite) + Leaflet langsung + FastAPI di Vercel + PostgreSQL di Neon (hanya DB, login tetap `fastapi-users`); geocoding titik BPBD sekali jalan lewat Nominatim OSM (`scripts/`) dengan cek manual; level KRB via `my-location` sekali jalan ke kolom `krb_level` & `krb_gunung`; tanpa cron.

## 18. Lisensi dan Hak Kekayaan Intelektual

- Hak ekonomi atas hasil karya dialihkan ke PVMBG – Badan Geologi – Kementerian ESDM; hak moral tetap pada pencipta (P&K Bagian 9.1–9.4).
- Komponen pihak ketiga tetap tunduk pada lisensinya masing-masing dan wajib diungkapkan semua (P&K Bagian 9.5, Bagian 9.6).
- Tidak memasukkan kode/materi pihak lain tanpa izin atau lisensi sah (P&K Bagian 9.8).

## 19. Pertanyaan Terbuka

1. **Ekspor daftar desa (CSV)**: masuk MVP atau opsional?
2. **Lisensi dataset BIG/BPS**: BIG memberi izin dengan atribusi (surat 2023), tetapi bukan lisensi open source bernama; SIG BPS belum dicek. Pakai OSM kecuali tim butuh batas resmi.
3. **Format pengumpulan** (tautan repo, unggah berkas, durasi video): menunggu info panitia.
4. **Platform hosting:** Apakah memakai Vercel (frontend + function serverless) dan Neon (PostgreSQL, hanya DB) sebagai platform hosting sesuai aturan layanan runtime proprietary (KTK Bagian 10)? Kode LOREK portabel dan bisa di-deploy di host lain.
5. **Dokumen resmi BPBD:** Apakah tim boleh memakai dokumen resmi BPBD/peraturan daerah (rencana kontinjensi, Perbup/Pergub) sebagai sumber data titik evakuasi dengan mencantumkan atribusi per titik (Bagian 9.1.3a)?
6. ~~**Nama layer WMS KRB:**~~ *(Terjawab panitia 11 Des 2026: workspace `pmbgi` menyediakan `pmbgi:KRB_GA_2023_KSP`, `pmbgi:ga_rek`, `pmbgi:zkgt_indonesia`, `pmbgi:krb_gempa_bumi_indonesia`, `pmbgi:krb_tsunami_indonesia`, `pmbgi:peta_potensi_tsunami_indonesia`, dan `pmbgi:prakiraan_{year}_{month}` — publik tanpa token, dipanggil langsung dari Leaflet).*
7. **Arti `area.polygon` dan `area.circle` di CAP:** Apa makna dan satuan nilai pada `area.polygon` (CAP VEN) serta `area.circle` (CAP VONA)?
8. **Perbedaan `X-RateLimit-Limit`:** Mengapa contoh header di `geohazard-dashboard/statistics` menunjukkan `X-RateLimit-Limit: 90` sedangkan dokumentasi teks menyebut batas `60` permintaan/menit?
