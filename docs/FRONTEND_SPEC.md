# Ringkasan Frontend Spec, Detail Teknis & Design System: LOREK

Dokumen ini adalah acuan lengkap bagi **Abyan (Frontend)** untuk membangun `/frontend` secara **Local-First (statis lokal)** sebelum integrasi ke `/api/v1/*`, lengkap dengan detail teknis kritis dan sistem desain UI/UX profesional.

---

## 1. Ringkasan Eksekutif `FRONTEND_SPEC.md`

### A. Stack & Batasan Teknis
- **Stack:** React + Vite + TypeScript + **Leaflet langsung** (dilarang memakai `react-leaflet` karena lisensi Hippocratic-2.1).
- **Lisensi:** Semua library UI/ikon/router/font wajib open source standar (MIT / BSD / ISC / Apache-2.0 / SIL OFL 1.1) dan dicatat nama, versi, sumber, serta lisensinya untuk `README.md`.
- **Target Layar:** Responsif untuk **Desktop Posko BPBD** (split-screen: peta 65–70%, sidebar 30–35%) dan **Mobile Relawan** (peta di atas + panel bawah ramah sentuhan minimal `44×44px`).

### B. Fitur Inti yang Harus Jalan
1. **Peta Interaktif Se-Indonesia:** Marker gempa bumi dan gunung api, lengkap dengan kontrol *toggle layer*, tombol reset tampilan (Jateng+DIY / Se-Indonesia), dan legenda ringkas.
2. **Analisis Radius & Daftar Desa (Jateng + DIY):** Klik kejadian → muncul lingkaran radius (`5`, `10`, `15`, `20` km atau radius rekomendasi resmi PVMBG jika ada) → tampil daftar desa + jaraknya. Kejadian di luar Jateng + DIY tetap tampil di peta dengan catatan *"Data desa belum tersedia untuk wilayah ini"*.
3. **Titik Evakuasi Terdekat & Ekspor CSV:** Urutan titik evakuasi terdekat dari kejadian **atau dari desa yang diklik**, lengkap dengan sumber per titik dan badge *"Perkiraan lokasi, dari nama tempat"* jika `lokasi_perkiraan === true`. Tersedia tombol ekspor daftar desa ke CSV.
4. **Halaman Admin (`/admin/login` & `/admin`):** Login admin + tabel & form CRUD titik evakuasi dengan *Map Coordinate Picker* (klik peta untuk isi koordinat) dan validasi form sisi klien.

### C. Guardrail Wajib Lomba (Anti-Diskualifikasi)
- **Atribusi & Disclaimer Permanen:** Setiap tampilan kebencanaan wajib memuat `"MAGMA Indonesia, PVMBG"`, waktu pembaruan (WIB), `"Aplikasi ini bukan kanal peringatan resmi PVMBG."`, `"© OpenStreetMap contributors"`, dan `"Geocoding © OpenStreetMap contributors (ODbL), via Nominatim"`.
- **Istilah Ketat:**
  - Status gunung api **100% verbatim** dari sumber.
  - **Dilarang** memakai kata *"desa terdampak"*, *"desa berbahaya"*, perintah evakuasi (*"Segera evakuasi!"*), atau logo PVMBG/Badan Geologi/ESDM.
  - Bedakan label & garis lingkaran: *"Radius analisis pengguna, bukan rekomendasi resmi"* (garis putus-putus) vs *"Radius rekomendasi resmi PVMBG"* (garis solid).
- **Keamanan & Polling:** Tidak memanggil API MAGMA langsung, tidak ada polling `< 3 detik`, dan tampilkan banner *"Data tersimpan per [waktu], bukan data terkini"* jika `is_stale === true`.

---

## 2. Arsitektur Alur Data Statis Lokal (*Local-First*)

Semua komponen UI hanya memanggil satu pintu (`src/api/client.ts`) dengan kontrak TypeScript yang sama persis dengan `ARCHITECTURE.md` Bagian 4 agar transisi ke backend tidak memerlukan refactor UI.

```text
[ Komponen UI & Peta Leaflet ]
              │
              ▼
  [ Custom Hooks: useEvents, useNearbyAnalysis, useAuth ]
              │
              ▼
    [ src/api/client.ts ]  ◄── Switch via env: VITE_DATA_SOURCE="local" | "api"
        ├── "local" (Tahap Sekarang) ──► src/api/localService.ts
        │                                  ├── src/data/staticEvents.ts
        │                                  ├── src/data/staticVillages.ts
        │                                  ├── src/data/staticEvacPoints.ts (+ localStorage)
        │                                  └── src/utils/haversine.ts (hitung jarak lokal)
        └── "api" (Tahap Integrasi)  ──► fetch("/api/v1/...") ke FastAPI / Vercel
```

---

## 3. Rincian Dataset & Perilaku Mode Statis Lokal

- **`src/data/staticEvents.ts`:** Berisi sampel gempa Jateng+DIY (`in_coverage_area: true`), gempa luar Jawa (`in_coverage_area: false`), gunung api Jateng+DIY (Merapi dengan `radius_rekomendasi_km: 7.0`, Slamet tanpa radius resmi, Dieng Level I), serta gunung api luar wilayah. Dilengkapi flag dev untuk simulasi `is_stale: true`.
- **`src/data/staticVillages.ts`:** ±20–30 desa realistis di sekitar Merapi (Sleman DIY, Magelang, Boyolali, Klaten) dan Bantul beserta `centroid_lat` dan `centroid_lon` untuk menguji perubahan radius `5/10/15/20 km` dan `7 km`.
- **`src/data/staticEvacPoints.ts`:** ±12–15 titik evakuasi campuran dari sumber OSM (`ODbL 1.0`), TEA Magelang (`CC BY 4.0`), dan Pergub DIY (`lokasi_perkiraan: true`) untuk menguji badge perkiraan lokasi.
- **Engine Lokal (`localService.ts` + `haversine.ts`):**
  - Menghitung jarak Haversine lokal untuk menyaring desa dalam radius dan mengurutkan hingga 15 titik evakuasi terdekat.
  - Simulasi login admin (`admin@lorek.local` / `admin123`) dan CRUD titik evakuasi tersimpan di `localStorage` sehingga perubahan di `/admin` langsung muncul di peta utama `/`.

---

## 4. Detail Teknis Kritis untuk Implementasi (Anti-Bug)

Hal-hal teknis berikut wajib diterapkan sejak inisialisasi proyek agar tidak menghambat saat integrasi maupun demo:

1. **Leaflet Tanpa Asset PNG Bawaan (Anti-Broken Icon di Vite):**
   - Hindari `L.marker()` dengan ikon PNG default Leaflet (sering rusak saat build Vite). Gunakan **`L.circleMarker`** dan **`L.divIcon` berbasis SVG inline** untuk seluruh marker gempa, gunung api, desa, dan titik evakuasi.
2. **Urutan Layer / Custom Pane Leaflet (Anti-Salah Klik):**
   - Buat *custom panes* dengan `map.createPane()` agar lingkaran radius tidak menghalangi klik pada marker desa atau titik evakuasi:
     - `radiusPane` (`zIndex: 410`, `pointerEvents: "none"`)
     - `villagesPane` (`zIndex: 420`)
     - `evacPane` (`zIndex: 430`)
     - `eventsPane` (`zIndex: 440` — gempa & gunung api selalu paling atas)
3. **React StrictMode & Resize Safety:**
   - Simpan instance peta di `useRef<L.Map | null>(null)` dan selalu panggil `map.remove()` pada cleanup `useEffect`.
   - Panggil `map.invalidateSize()` saat layout berubah (mis. toggle panel di mobile) agar tile peta tidak terpotong abu-abu.
4. **Routing SPA & `vercel.json`:**
   - Jika menggunakan `react-router-dom` (`BrowserRouter`) untuk `/`, `/admin/login`, dan `/admin`, koordinasikan dengan Ridwan agar `vercel.json` memiliki fallback rewrite ke `/index.html` untuk semua path non-`/api/*` (supaya refresh di `/admin` tidak 404).
5. **Ekspor CSV Siap Buka di Excel (RFC 4180 + UTF-8 BOM):**
   - Awali konten CSV dengan **UTF-8 BOM (`\uFEFF`)** agar Excel langsung membaca karakter dengan benar.
   - Bungkus setiap nilai string yang mengandung koma/tanda kutip dengan `"` (escape `"` menjadi `""`) agar alamat desa atau nama sumber tidak memecah kolom.
6. **Penanganan State Asinkron & Error:**
   - Setiap hook (`useEvents`, `useNearbyAnalysis`) wajib mengekspos `{ data, isLoading, error, refetch }`.
   - Batalkan (*abort*) request `analysis/nearby` sebelumnya menggunakan `AbortController` jika user mengklik kejadian atau mengganti radius secara cepat, agar data lama tidak menimpa data baru (*race condition*).
   - Terapkan `debounce` ~250ms pada kolom pencarian tabel Admin.
7. **Aksesibilitas Dasar (a11y):**
   - Semua tombol ikon (refresh, tutup panel, toggle layer) wajib memiliki `aria-label` yang jelas dan fokus keyboard terlihat (`focus-visible:ring-2`).

---

## 5. Sistem Desain Clean & Professional UI/UX

### A. Arah Visual: *Clean Swiss-Utilitarian*
Dirancang khusus untuk aplikasi operasional kebencanaan: **bersih, tenang, presisi, dan kontras tinggi** sehingga operator BPBD tidak cepat lelah memindai data dan relawan bisa membaca layar dengan jelas di luar ruangan.

- **Struktur Flat & Tegas:** Hindari gradasi warna, *glassmorphism*, atau animasi *pulse* yang mengganggu. Gunakan permukaan putih bersih di atas kanvas abu-abu sangat lembut dengan pemisah `1px solid`.
- **Kepadatan Informasi Seimbang:** Gunakan grid spasi berbasis **4px / 8px** (`4`, `8`, `12`, `16`, `20`, `24px`). Setiap kartu kejadian atau baris desa punya ruang napas cukup agar mata cepat menangkap informasi kunci (nama, status/magnitudo, jarak).
- **Sudut & Elevasi:**
  - *Border radius:* `6px` (tombol, input, tab), `8px` (kartu, modal, panel mengambang), `9999px` (hanya untuk *status pill*).
  - *Shadow:* Flat untuk panel utama; bayangan halus hanya untuk kontrol mengambang di atas peta dan modal (`0 4px 12px rgba(15, 23, 42, 0.08)`).

### B. Tipografi: 1 Font Family Tunggal — `Inter`
Menggunakan **hanya 1 font family (`Inter`)** menjaga tampilan tetap kohesif, ringan, dan sangat bersih.
- **Alasan Pemilihan:** `Inter` dirancang khusus untuk layar antarmuka berdensitas data tinggi, sangat tajam di ukuran kecil (`11px–13px` untuk legenda peta dan tabel desa), serta memiliki fitur OpenType **`tabular-nums`** bawaan sehingga angka tetap sejajar vertikal tanpa perlu menambah font monospace kedua.
- **Kepatuhan Lisensi:** Berlisensi **SIL Open Font License 1.1 (OFL-1.1)** — 100% open source. Disarankan pasang via `@fontsource/inter` agar ter-bundle lokal dan tidak bergantung pada CDN eksternal.

| Peran Teks | Ukuran / Line-Height | Weight | Aturan Tambahan |
|---|---|---|---|
| **Brand / App Title** (`LOREK`) | `15px` / `20px` | `600` (SemiBold) | `letter-spacing: -0.01em` |
| **Section / Panel Title** | `14px` / `20px` | `600` (SemiBold) | Warna primer `#0F172A` |
| **Body / Nama Kejadian & Desa** | `13px–14px` / `20px` | `500` (Medium) / `400` | Mudah dipindai di daftar |
| **Label Kategori / Header Tabel** | `11px` / `16px` | `600` (SemiBold) | Uppercase, `letter-spacing: 0.04em`, `#64748B` |
| **Metadata / Sumber / Waktu** | `12px` / `16px` | `400` (Regular) | Warna sekunder `#475569` |
| **Angka Data (Jarak, Mag, Lat/Lon)** | `12px–14px` | `500`–`600` | Wajib `font-variant-numeric: tabular-nums` |
| **Footer Kepatuhan & Atribusi** | `11px` / `15px` | `400` (Regular) | Tetap terbaca jelas, kontras memenuhi WCAG AA |

### C. Palet Warna Semantik (WCAG AA Compliant)
Warna hanya digunakan untuk fungsi navigasi dan status kebencanaan — bukan dekorasi:

| Token | Hex | Penggunaan |
|---|---|---|
| `--bg-canvas` | `#F8FAFC` | Latar belakang aplikasi & area kosong |
| `--bg-surface` | `#FFFFFF` | Sidebar, kartu kejadian, modal, TopBar |
| `--bg-subtle` | `#F1F5F9` | Hover baris tabel, background tab non-aktif, header tabel |
| `--border-default` | `#E2E8F0` | Garis pemisah panel, kartu, dan tabel (`1px`) |
| `--border-strong` | `#CBD5E1` | Border input form dan kontrol peta |
| `--text-primary` | `#0F172A` | Judul, nama desa/gunung, teks utama |
| `--text-secondary` | `#475569` | Subjudul, kecamatan/kabupaten, sumber data |
| `--text-muted` | `#64748B` | Stempel waktu, placeholder, catatan ringan |
| `--accent-primary` | `#1D4ED8` | Tombol utama, tab aktif, fokus terpilih, lingkaran radius user |
| `--accent-evac` | `#0F766E` | Marker & badge **Titik Evakuasi** (kontras jelas dari peta & status bencana) |

**Warna Status Kebencanaan (Teks Gelap di Atas Latar Lembut agar Kontras Tinggi):**
- **Level I (Normal):** Teks `#15803D` | Latar `#DCFCE7` | Border `#BBF7D0`
- **Level II (Waspada):** Teks `#B45309` | Latar `#FEF3C7` | Border `#FDE68A` *(hindari teks kuning terang)*
- **Level III (Siaga):** Teks `#C2410C` | Latar `#FFEDD5` | Border `#FED7AA`
- **Level IV (Awas) & Gempa Bumi:** Teks `#B91C1C` | Latar `#FEE2E2` | Border `#FECACA`
- **Banner Data Kedaluwarsa (`is_stale`):** Teks `#92400E` | Latar `#FFFBEB` | Border `#F59E0B`

### D. Aturan Interaksi & Micro-UX
- **Active Selection Feedback:** Kejadian yang sedang dipilih diberi highlight border kiri `3px solid #1D4ED8` dan latar `#EFF6FF` pada daftar, sekaligus cincin fokus pada markernya di peta.
- **Empty & Out-of-Coverage State:** Tampilkan blok netral berbingkai putus-putus (`border-dashed`) dengan ikon sederhana dan teks instruktif (*"Pilih kejadian di peta atau daftar untuk melihat desa di sekitarnya"* atau *"Data desa belum tersedia untuk wilayah ini"*).
- **Skeleton Loading:** Gunakan blok abu-abu tenang (`#E2E8F0`) saat memuat data tanpa spinner besar yang menutupi peta.

---

## 6. Rencana Transisi ke Backend Live (Zero Refactor di UI)

Saat backend Ridwan (`/api/v1/*`) sudah siap di lokal maupun Vercel:
1. Ubah environment variable frontend dari `VITE_DATA_SOURCE=local` menjadi `VITE_DATA_SOURCE=api`.
2. Pastikan `vite.config.ts` mengarahkan `/api` ke `http://localhost:8000` untuk pengembangan lokal.
3. Tidak ada satu pun komponen peta, panel desa, ekspor CSV, atau form admin yang perlu ditulis ulang karena kontrak data dari `client.ts` tetap sama.