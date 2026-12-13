# User Flows, Spesifikasi Halaman & Resilience UX: LOREK

**Aplikasi:** LOREK (Lokasi & Rekomendasi Evakuasi Kebencanaan)  
**Cakupan:** Alur pengguna per persona, spesifikasi detail seluruh halaman (`/` , `/admin/login`, `/admin`), dan panduan *Resilience UX*.  
**Acuan:** `PRD.md` v0.3, `ARCHITECTURE.md`, `rules-hackathon.md`.

---

## 1. User Flows (Alur Pengguna End-to-End)

### Flow A — Operator BPBD (Desktop Posko: Analisis Wilayah & Koordinasi)
**Tujuan:** Mengetahui cepat desa di sekitar kejadian dan titik evakuasi terdekat untuk rapat koordinasi.

```text
[Buka Dashboard /]
       │
       ▼
[Peta fokus Jateng+DIY + Daftar Kejadian se-Indonesia termuat]
       │
       ▼
[Pilih 1 Kejadian (klik kartu di sidebar ATAU pin di peta)]
       │
       ├──► (Luar Jateng + DIY) ──► Tampil detail kejadian + pesan:
       │                            "Data desa belum tersedia untuk wilayah ini"
       │                            (Panel desa & titik evakuasi dikosongkan)
       │
       └──► (Dalam Jateng + DIY)
               │
               ▼
        [Sistem gambar lingkaran radius otomatis]
        • Gunung api dg radius resmi → default: Radius rekomendasi resmi PVMBG
        • Lainnya                    → default: 10 km (Radius analisis pengguna)
               │
               ▼
        [Peta auto-fitBounds ke lingkaran radius]
        [Tampil Tab: Daftar Desa & Titik Evakuasi Terdekat]
               │
               ├──► [Ubah Radius: 5 / 10 / 15 / 20 km atau Radius Resmi]
               │         └──► Daftar desa & lingkaran radius diperbarui
               │
               ├──► [Klik 1 Desa di daftar (F-07)]
               │         └──► Titik evakuasi diurutkan ulang dari desa tsb
               │              + tombol "Kembali ke pusat kejadian"
               │
               └──► [Klik "Ekspor CSV" / "Salin Koordinat"]
                         └──► File CSV terunduh / koordinat tersalin + Toast konfirmasi
```

### Flow B — Relawan Lapangan (Mobile: Cek Cepat Tanpa Login)
**Tujuan:** Membaca informasi resmi MAGMA dan mencari titik evakuasi terdekat secara ringkas di ponsel.

```text
[Buka LOREK di Ponsel (tanpa login)]
       │
       ▼
[Lihat Peta (50–60% atas layar) + Banner waktu pembaruan & Disclaimer]
       │
       ▼
[Ketuk Pin Kejadian di Peta ATAU buka Drawer Daftar Kejadian]
       │
       ▼
[Baca Status Gunung Api (verbatim MAGMA) / Info Gempa]
       │
       ▼
[Geser ke Tab "Titik Evakuasi Terdekat"]
       │
       ▼
[Lihat jarak, jenis (gedung pengungsian/titik kumpul), sumber data,
 & badge "Perkiraan lokasi, dari nama tempat" bila lokasi_perkiraan=true]
       │
       └──► [Ketuk "Salin Koordinat" untuk dibagikan ke grup relawan]
```

### Flow C — Admin Data (Pengelolaan Titik Evakuasi)
**Tujuan:** Menambah, memperbarui, atau menghapus titik evakuasi (termasuk melengkapi koordinat data BPBD yang tidak ketemu saat geocoding).

```text
[Klik tautan "Admin" di Top Bar] ──► [Halaman /admin/login]
                                            │
                                            ▼
                                     [Isi Email + Password]
                                            │
                       ┌────────────────────┴────────────────────┐
                 (Gagal / 429)                              (Berhasil)
                       │                                         │
                       ▼                                         ▼
           [Pesan error inline /                      [Masuk Halaman /admin]
            info batas percobaan]                                │
                                         ┌───────────────────────┼───────────────────────┐
                                         ▼                       ▼                       ▼
                                 [Cari / Filter          [Tambah / Ubah]            [Hapus]
                                  berdasarkan jenis]             │                       │
                                                                 ▼                       ▼
                                                      [Buka Modal Form +       [Modal Konfirmasi
                                                       Klik Map Picker utk      menyebutkan nama
                                                       isi lat/lon presisi]     titik evakuasi]
                                                                 │                       │
                                                                 ▼                       ▼
                                                      [Validasi & Simpan]      [Hapus & Refresh]
                                                                 │                       │
                                                                 └───────────┬───────────┘
                                                                             ▼
                                                              [Data terupdate & langsung
                                                               tampil di Peta Publik /]
```

---

## 2. Spesifikasi Halaman (Page-by-Page)

LOREK terdiri dari **3 halaman utama** agar navigasi ringkas, fokus, dan mudah dipelihara.

### Halaman 1: Dashboard Publik (`/`)

**Pengguna:** Operator BPBD & Relawan (akses publik tanpa login).  
**Fungsi PRD:** F-02, F-02a, F-03, F-04, F-05, F-06, F-07, F-08, F-09, F-14, F-15, F-16.

#### A. Anatomi & Komponen
1. **Top Bar (tetap di atas, ~52px):**
   - Kiri: Nama aplikasi **LOREK** (tanpa logo PVMBG/Badan Geologi/ESDM).
   - Tengah/Kanan: Stempel waktu pembaruan terakhir (`Diperbarui: DD MMM YYYY, HH:mm WIB`), tombol **Muat Ulang** (dengan cooldown), dan tautan **Admin**.
2. **Stale Data Banner (kondisional, di bawah Top Bar):**
   - Hanya muncul saat `is_stale === true`.
   - Teks wajib: *"Data tersimpan per [waktu], bukan data terkini."*
3. **Area Peta Interaktif (Desktop: 65–70% lebar; Mobile: 50–60vh di atas):**
   - Canvas Leaflet + tile OpenStreetMap.
   - **Kontrol Mengambang (Floating Controls):**
     - Tombol fokus cepat: `Jateng + DIY` | `Se-Indonesia`.
     - **Layer Toggle:** Checkbox untuk menyalakan/mematikan layer *Gempa Bumi*, *Gunung Api*, *Lingkaran Radius*, *Desa di Sekitar*, dan *Titik Evakuasi*.
     - **Legenda Peta (collapsible):** Menjelaskan simbol gempa, level gunung api, garis radius user (putus-putus) vs resmi (solid), centroid desa, dan titik evakuasi.
   - **Atribusi Peta (bawaan sudut kanan bawah):** `© OpenStreetMap contributors` (tautan ke `openstreetmap.org/copyright`).
4. **Panel Samping / Drawer Mobile (Desktop: 30–35% lebar; Mobile: panel bawah bertab):**
   - **Tab 1 — Daftar Kejadian:**
     - Sub-filter cepat: `Semua` | `Gempa Bumi` | `Gunung Api`.
     - Kartu **Gempa Bumi:** Magnitudo, kedalaman (`km`), teks wilayah, waktu kejadian (WIB), dan penanda kecil jika berada di luar cakupan Jateng + DIY.
     - Kartu **Gunung Api:** Nama gunung, badge **`status_resmi` verbatim** (tanpa interpretasi tambahan), waktu pembaruan, dan info `radius_rekomendasi_km` jika tersedia.
   - **Tab 2 — Analisis Wilayah (Desa & Titik Evakuasi):**
     - **Empty state awal:** *"Pilih kejadian di peta atau daftar untuk melihat desa di sekitar kejadian dan titik evakuasi terdekat."*
     - **Header Kejadian Terpilih:** Ringkasan kejadian, rekomendasi resmi PVMBG (jika ada teksnya), tombol **Salin Koordinat**, dan sumber `"MAGMA Indonesia, PVMBG"`.
     - **Jika `in_coverage_area === false`:** Tampilkan blok informasi *"Data desa belum tersedia untuk wilayah ini"*.
     - **Jika `in_coverage_area === true`:**
       - **Pemilih Radius:** Tombol `5 km`, `10 km`, `15 km`, `20 km` (dengan label teks wajib: *"Radius analisis pengguna, bukan rekomendasi resmi"*) + tombol khusus `Resmi ([X] km)` jika `radius_rekomendasi_km` tersedia (label wajib: *"Radius rekomendasi resmi PVMBG"*).
       - **Sub-bagian Daftar Desa:**
         - Judul dinamis: *"Desa di sekitar kejadian"* (radius user) atau *"Desa dalam radius rekomendasi resmi PVMBG"* (radius resmi) + jumlah desa.
         - Tombol **Ekspor CSV**.
         - Daftar desa (urut terdekat): Nama desa, kecamatan, kabupaten/kota, provinsi (`Jawa Tengah`/`DIY`), jarak (`km` tabular-nums). Tidak ada kolom tingkat bahaya/dampak.
         - Interaksi klik desa: Memilih desa sebagai titik acuan baru untuk daftar titik evakuasi terdekat.
       - **Sub-bagian Titik Evakuasi Terdekat:**
         - Indikator acuan jarak: *"Terdekat dari kejadian"* atau *"Terdekat dari Desa [Nama Desa]"* (+ tombol *"Kembali ke pusat kejadian"*).
         - Kartu titik evakuasi (urut terdekat): Nama titik, jenis (`Gedung Pengungsian` / `Titik Kumpul` / `Lainnya`), jarak (`km`), kapasitas (jika ada), alamat, **Sumber per titik** (wajib tampil), tombol **Salin Koordinat**, serta badge *"Perkiraan lokasi, dari nama tempat"* bila `lokasi_perkiraan === true`.
5. **Compliance Footer (permanen di bawah):**
   - *"Sumber informasi kebencanaan: MAGMA Indonesia, PVMBG • Aplikasi ini bukan kanal peringatan resmi PVMBG • Peta & Geocoding © OpenStreetMap contributors (ODbL), via Nominatim."*

#### B. Interaksi Kritis Halaman 1
- **Sinkronisasi 2 Arah:** Klik kartu kejadian di sidebar → peta `flyTo` + buka popup; klik pin di peta → sorot kartu di sidebar + `scrollIntoView` + buka tab Analisis Wilayah.
- **Auto-Fit Bounds:** Setiap kali kejadian dalam cakupan dipilih atau radius diubah, peta otomatis memanggil `fitBounds` ke lingkaran radius agar semua desa terlihat pas.

---

### Halaman 2: Login Admin (`/admin/login`)

**Pengguna:** Admin Data / Operator BPBD berwenang.  
**Fungsi PRD:** F-11, KTK Bagian 7.1.

#### A. Anatomi & Komponen
1. **Header Ringkas:** Nama **LOREK — Portal Admin Data** + tombol *"Kembali ke Peta Publik"*.
2. **Kartu Form Login (terpusat, maks lebar `400px`):**
   - Input **Email** (`type="email"`, `required`, `autoComplete="username"`).
   - Input **Kata Sandi** (`type="password"`, `required`, `autoComplete="current-password"`, tombol toggle lihat/sembunyikan).
   - Tombol **Masuk** (penuh lebar, berubah menjadi *"Memeriksa..."* + `disabled` saat submit).
   - Area pesan error inline (kredensial salah `400/401` atau terlalu banyak percobaan `429`).
3. **Catatan Kecil:** Informasi bahwa akses ini hanya untuk pengelolaan data titik evakuasi; pemantauan peta publik tidak memerlukan login.

#### B. Perilaku & Keamanan
- Jika user sudah memiliki sesi token valid, langsung redirect ke `/admin`.
- Payload dikirim dalam format `application/x-www-form-urlencoded` (`username`, `password`) sesuai `fastapi-users`.
- Tidak ada fitur registrasi publik di halaman ini.

---

### Halaman 3: Manajemen Titik Evakuasi (`/admin`)

**Pengguna:** Admin Data (terautentikasi; tanpa token valid langsung redirect ke `/admin/login`).  
**Fungsi PRD:** F-12, F-13 (tanpa unggah berkas), KTK Bagian 7.1.

#### A. Anatomi & Komponen
1. **Top Bar Admin:** Nama **LOREK Admin**, tautan *"Lihat Peta Publik"*, info email admin aktif, dan tombol **Keluar (Logout)**.
2. **Toolbar Aksi:**
   - Input **Cari** (nama titik, alamat, sumber; debounce 250ms).
   - Dropdown **Filter Jenis:** `Semua`, `Gedung Pengungsian`, `Titik Kumpul`, `Lainnya`.
   - Tombol utama **+ Tambah Titik Evakuasi**.
3. **Tabel Data Titik Evakuasi (responsif; berubah jadi daftar kartu di layar kecil):**
   - Kolom: Nama & Alamat, Jenis, Koordinat (`lat, lon` tabular-nums + badge *Perkiraan* bila `lokasi_perkiraan === true`), Kapasitas, Sumber & Lisensi, Aksi (**Ubah** | **Hapus**).
4. **Modal Form Tambah / Ubah Titik Evakuasi:**
   - **Field Wajib:**
     - `nama` (teks, maks. 200 karakter, counter karakter tampil)
     - `jenis` (`gedung_pengungsian`, `titik_kumpul`, `lainnya`)
     - `lintang` (`-90` s.d. `90`) & `bujur` (`-180` s.d. `180`)
     - `sumber` (teks, mis. *"Pergub DIY No. 62 Tahun 2020, Tabel 5.6"* atau *"Input Admin BPBD"*)
     - `lisensi` (mis. *"ODbL 1.0"*, *"CC BY 4.0"*, *"UU 28/2014 Pasal 42"*, *"Input admin"*)
   - **Field Opsional:** `alamat`, `kapasitas` (bilangan bulat `>= 0`), `sumber_url` (validasi format URL), checkbox `lokasi_perkiraan`.
   - **Map Coordinate Picker (Leaflet):** Mini-map di dalam modal. Admin cukup mengklik lokasi di peta untuk memindahkan pin dan mengisi otomatis input `lintang` & `bujur` (serta sebaliknya: mengubah angka input langsung memindahkan pin).
   - *(Opsional Bonus)* Tombol *"Cari Alamat"* (Nominatim OSM, maks 1 req/detik, atribusi OSM).
5. **Modal Konfirmasi Hapus:**
   - Menampilkan nama titik evakuasi yang akan dihapus secara eksplisit sebelum eksekusi `DELETE`.

---

## 3. Resilience UX (Ketahanan Pengalaman Pengguna)

Dirancang khusus agar LOREK tetap andal saat dipakai di lingkungan nyata (cold start serverless, sinyal lapangan relawan yang tidak stabil, dan pencegahan kesalahan input operator).

### A. Ketahanan Jaringan & Serverless
| Skenario | Perilaku UI yang Wajib Diterapkan |
|---|---|
| **Cold Start Vercel (2–4 detik)** | Tampilkan *skeleton loader* yang tenang di daftar kejadian dan panel analisis. **Jangan** memblokir seluruh layar dengan overlay spinner agar pengguna tetap bisa menggeser/zoom peta. |
| **Gagal Refresh saat Sinyal Putus** | Jika tombol **Muat Ulang** gagal, **pertahankan data terakhir yang sudah tampil** di peta dan daftar. Tampilkan toast/banner peringatan dengan tombol *"Coba Lagi"* — jangan pernah mengosongkan layar menjadi blank. |
| **Cache Kedaluwarsa (`is_stale`)** | Tampilkan banner kuning-amber di atas peta dengan waktu pasti data disimpan (*"Data tersimpan per [waktu], bukan data terkini"*), sehingga pengguna tahu keterbatasan data tanpa panik. |
| **Klik Cepat / Ganti Radius Cepat** | Gunakan `AbortController` untuk membatalkan request `/api/v1/analysis/nearby` sebelumnya agar respons lambat dari klik lama tidak menimpa hasil klik terbaru (*anti-race condition*). |
| **Pencegahan Polling Berlebihan** | Tombol **Muat Ulang** diberi cooldown minimal **5 detik** setelah diklik; auto-refresh (jika diaktifkan) minimal **60 detik** (mematuhi larangan polling `< 3 detik`). |

### B. Pencegahan Kesalahan & Pemulihan (Error Prevention)
- **Anti Double-Submit:** Seluruh tombol mutasi (**Masuk**, **Simpan**, **Hapus**) langsung masuk state `disabled` dengan teks progres (*"Menyimpan..."*) hingga respons diterima.
- **Validasi Inline & Fokus Otomatis:** Error validasi form Admin muncul tepat di bawah field terkait (bukan lewat `window.alert()`), dan kursor diarahkan ke field pertama yang invalid saat submit gagal.
- **Proteksi Backdrop Modal:** Modal Tambah/Edit di halaman Admin tidak langsung tertutup saat pengguna tidak sengaja mengklik area gelap di luar modal apabila form sudah diubah (*dirty state*).
- **Session Expired (`401/403`):** Jika token admin habis masa berlakunya saat sedang mengedit, tampilkan pesan singkat *"Sesi admin telah berakhir, silakan masuk kembali"* dan arahkan ke `/admin/login`.
- **Root Error Boundary:** Pasang React `ErrorBoundary` di level tertinggi aplikasi dengan tampilan fallback sederhana (*"Terjadi kendala tampilan"*) dan tombol *"Muat Ulang Halaman"* agar error tak terduga tidak menghasilkan layar putih kosong.

### C. Ketahanan Operasional Lapangan & Posko
- **Kejadian Luar Cakupan (`in_coverage_area: false`):** Ditangani sebagai *informational state* yang tenang (*"Data desa belum tersedia untuk wilayah ini"*), bukan sebagai error sistem.
- **Radius Kosong (`0` desa):** Jika pada radius `5 km` tidak ditemukan desa, tampilkan pesan jelas *"Tidak ada desa dalam radius 5 km"* disertai tombol cepat *"Coba radius 10 km"*.
- **Ekspor CSV Tahan Excel:** Sertakan UTF-8 BOM (`\uFEFF`), escape koma/kutipan sesuai RFC 4180, dan nama file deskriptif (mis. `lorek-desa-merapi-7km-20261210.csv`) agar langsung rapi saat dibuka di Microsoft Excel posko.
- **Salin Koordinat 1-Klik:** Sediakan tombol salin koordinat (`-7.5407, 110.4457`) pada detail kejadian dan setiap titik evakuasi disertai toast konfirmasi singkat untuk mempercepat koordinasi via pesan instan.
- **URL State (*Deep Linking*, Opsional Cepat):** Menyimpan `event` dan `radius` terpilih di query parameter URL (`/?event=vol-merapi&radius=7`) agar operator BPBD bisa membagikan tautan langsung ke kondisi analisis yang sama.