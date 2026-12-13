# Catatan Review & Sinkronisasi Frontend ↔ Backend (LOREK)

Tanggal review: 11 Desember 2026 (berdasarkan merge `zakiWork` ke `main` vs [PLANNING.md](PLANNING.md) & [ARCHITECTURE.md](ARCHITECTURE.md) Bagian 4 v0.4).

---

## 1. Update Backend untuk Frontend (Sudah Selesai di Branch `fix/api-evac-desa-and-docs`)

- **Perapian nama titik evakuasi OSM:** 19 duplikat `"Assembly Point"` dalam 1 kompleks (`< 300 m`) sudah dideduplikasi menjadi 1 titik representatif, dan nama generik (`"Assembly Point"` / `"Titik Kumpul OSM"`) diperkaya dari desa/kabupaten terdekat di `villages` (mis. `"Titik Kumpul Umbulmartani, Sleman (OSM)"`). Total di Neon sekarang: `98` titik evakuasi (`0` nama `"Assembly Point"` tersisa).
- **Field `desa_kode` & `updated_at`:** sudah ditambahkan pada respons `GET /api/v1/evacuation-points`, `GET /api/v1/analysis/nearby`, dan `POST/PATCH /api/v1/admin/evacuation-points`. `desa_kode` juga otomatis diisi dari desa terdekat saat `seed_db.py` (`95/98` titik terisi).
- **Endpoint baru `GET /api/v1/villages?q=&limit=20`:** mengembalikan `[{ kode, nama, kecamatan, kabupaten, provinsi }]` untuk memudahkan pencarian/pemilihan `desa_kode` di form Admin CRUD.
- **Catatan WMS PVMBG:** tidak perlu proxy backend karena endpoint WMS PVMBG publik tanpa token dan dipanggil langsung dari Leaflet (`L.tileLayer.wms`).

---

## 2. Daftar Perbaikan Frontend (Sebelum Phase F / Deploy Vercel)

### Must fix

1. **Selaraskan kontrak API dashboard publik ke [ARCHITECTURE.md](ARCHITECTURE.md) Bagian 4 (v0.4)**
   - **File:** `frontend/src/types/lorek.ts`, `frontend/src/api/client.ts`, `frontend/src/components/DisasterMap.tsx`
   - **Masalah:**
     - `GET /api/v1/events` mengembalikan `{ source, disclaimer, fetched_at, is_stale, earthquakes[], volcanoes[], ground_movements[], vonas[] }` — bukan `{ updated_at, events[] }`. Akibatnya halaman utama menampilkan `0` kejadian dan `Pembaruan: -`.
     - `GET /api/v1/analysis/nearby` mengembalikan `query: { lat, lon, radius_km, radius_label }`, `krb_source`, `villages: [{ kode, nama, kecamatan, kabupaten, provinsi, centroid_lat, centroid_lon, distance_km, krb_level, krb_gunung, krb_label }]`, dan `evacuation_points: [{ id, nama, jenis, lintang, bujur, desa_kode, alamat, kapasitas, sumber, sumber_url, lisensi, krb_level, krb_gunung, krb_label, updated_at, distance_km }]`.
     - `DisasterMap.tsx:L206` memanggil `L.marker([ev.lat, ev.lon])` → crash `Invalid LatLng` karena backend mengirim `lintang`/`bujur` (bukan `lat`/`lon`).
   - **Perbaikan:** Perbarui tipe & mapping `apiClient` mengikuti kontrak v0.4 (seperti yang sudah benar pada `AdminEvacuationPoint`).

2. **Hapus logika lama `radius_rekomendasi_km` / `"Radius rekomendasi resmi PVMBG"` & lengkapi fitur wajib PRD v0.4**
   - **File:** `frontend/src/App.tsx`, `frontend/src/components/SidebarPanel.tsx`, `frontend/src/components/DisasterMap.tsx`, `frontend/src/components/ComplianceFooter.tsx`
   - **Perbaikan:**
     - Hapus `isOfficialRadius` / `radius_rekomendasi_km`; seluruh lingkaran radius bantu (`5`, `10`, `15`, `20` km) wajib berlabel *"Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG"*.
     - Tampilkan teks `rekomendasi_resmi` PVMBG apa adanya + `tanggal_laporan` + `catatan_sektoral` khusus Merapi.
     - Tampilkan flag `berpotensi_tsunami` pada gempa, daftar `ground_movements` (item dengan `lintang`/`bujur` `null` hanya di daftar tanpa pin peta), dan `vonas`.
     - Panel daftar desa & titik evakuasi: tampilkan `provinsi`, label KRB netral (`krb_label`), tombol **ekspor CSV** daftar desa, atribusi wajib *"Sumber KRB: Badan Geologi/PVMBG via API MAGMA"*, dan **toggle layer peta** di `DisasterMap.tsx`.

3. **Tambahkan Overlay Peta Warna Resmi PVMBG (WMS Publik) di `DisasterMap.tsx` (Keputusan Tim 11 Des 2026)**
   - **Endpoint publik (tanpa Bearer Token, panggil langsung dari Leaflet — jangan lewat backend):**
     `https://vsi.esdm.go.id/data/api/public/geohazard/map-layer/wms`
   - **2 Layer Utama (wajib default OFF saat halaman pertama dibuka, aktif hanya saat user mencentang Toggle Layer):**
     - `pmbgi:KRB_GA_2023_KSP` — Overlay Peta KRB Gunungapi (PVMBG)
     - `pmbgi:ga_rek` — Overlay Peta Zona Rekomendasi Gunungapi (PVMBG)
   - **Contoh parameter Leaflet:**
     ```ts
     L.tileLayer.wms('https://vsi.esdm.go.id/data/api/public/geohazard/map-layer/wms', {
       layers: 'pmbgi:KRB_GA_2023_KSP', // atau 'pmbgi:ga_rek'
       format: 'image/png',
       transparent: true,
       version: '1.1.1',
       tiled: true,
       opacity: 0.65,
       attribution: 'PVMBG, Badan Geologi',
     });
     ```
   - **Legenda warna (opsional tampil saat layer aktif):**
     `https://vsi.esdm.go.id/data/api/public/geohazard/map-layer/wms?service=WMS&version=1.1.1&request=GetLegendGraphic&layer=pmbgi:KRB_GA_2023_KSP&format=image/png`
   - **Guardrail keamanan (peringatan panitia / CSIRT ESDM):** jangan pernah melakukan polling ulang tile atau mengaktifkan semua layer otomatis saat load pertama.

### Should fix

4. **Perbaiki kondisi badge Zona KRB di tabel Admin** (`frontend/src/pages/AdminPanelPage.tsx:L672`)
   - **Masalah:** Kode mengecek `pt.krb_label !== 'Di luar KRB'`, padahal backend mengirim `'Di luar KRB gunung api'`, sehingga seluruh titik di luar KRB ikut berwarna kuning.
   - **Perbaikan:** Ganti menjadi `pt.krb_level != null`.

5. **Tangani kegagalan parsial pada Bulk Delete Admin** (`frontend/src/pages/AdminPanelPage.tsx:L356`)
   - **Masalah:** `Promise.all` menolak seluruh batch jika 1 titik gagal, sehingga titik lain yang sudah terhapus di Neon tidak ikut hilang dari state tabel.
   - **Perbaikan:** Gunakan `Promise.allSettled`, hapus dari state semua ID yang `fulfilled`, dan tampilkan error hanya untuk ID yang `rejected`.

6. **Tambahkan 1 tes ringan kontrak `apiClient`** agar ketidakcocokan skema API langsung terdeteksi di CI.

### Nice to have

7. **Bersihkan aset sisa template Vite & komentar kosong:** hapus `frontend/src/assets/hero.png`, `typescript.svg`, `vite.svg`, dan `/*  */` di baris 1 `frontend/src/pages/AdminLoginPage.tsx`.
