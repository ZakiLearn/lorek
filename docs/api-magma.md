# Dokumentasi API MAGMA (Open API v2): Ringkasan untuk LOREK

**Sumber:** Postman Documenter "MAGMA - OPEN API v2 (Public)" (https://documenter.getpostman.com/view/8106830/2sBY4Mu1rW), diterbitkan 19 Agu 2026 pukul 10:14 WIB. JSON aslinya disimpan di `data-riset/magma-api-postman.json`.
**Disusun:** 10 Desember 2026, pukul 14:00 WIB.
**Catatan:** Tidak ada endpoint yang dipanggil. Semua nilai contoh di bawah diambil dari contoh respons di dokumentasi. Kredensial ditulis sebagai placeholder.

---

## 1. Base URL

```
https://vsi.esdm.go.id/data
```

Di koleksi Postman, base URL ditulis sebagai variabel `{{url}}`. Nilainya `https://vsi.esdm.go.id/data`, terlihat saat collection diambil bersama environment-nya. Contoh di dalam respons juga memakai `https://vsi.esdm.go.id/data/api/v2/...`.

## 2. Autentikasi

| Hal | Keterangan dari dokumentasi |
|---|---|
| Login | `POST {base}/api/login/stakeholder?app_id=<APP_ID>&secret_key=<SECRET_KEY>` |
| Kredensial | Pasangan `app_id` (UUID) dan `secret_key` yang diterbitkan PVMBG. Bukan username/password. Untuk hackathon, pasangan ini dibagikan panitia. Di luar hackathon, pasangan ini diminta lewat surat ke pvmbg@esdm.go.id atau PPID ESDM. |
| Header untuk endpoint lain | `Authorization: Bearer <TOKEN>` |
| Respons login | `token` (string), `type` (selalu "Bearer"), `days_remaining` (int, contoh `624`), `expired_at` (contoh `"2028-04-09 00:00:00"`) |
| Masa berlaku token | **Berlaku selama masa langganan app_id** (lihat `days_remaining`), bukan TTL tetap. Token berakhir di akhir hari `expired_at`, yaitu 00:00 UTC (07:00 WIB) keesokan harinya. Jika app_id dicabut atau dinonaktifkan, token langsung berakhir (401). |
| Anjuran | "Log in once, store the token and reuse it on every request until it expires." Jangan login sebelum setiap panggilan. |
| Error login | `401` app_id bukan UUID yang valid, atau app_id/secret_key tidak cocok (`Invalid app_id or secret_key`). `403` app_id dinonaktifkan atau sudah lewat `expired_at`. `429` batas login tercapai (header `Retry-After` berisi detik yang harus ditunggu). |
| Batas login | **Login berhasil: 1 kali per jam per app_id**. Login gagal: 10 kali per jam per app_id. Jendela dihitung satu jam sejak percobaan pertama. |
| Endpoint yang perlu token | Semua `/api/v2/**` (folder **Geohazard API**). |
| Endpoint tanpa token | **Geospatial API** (`/api/public/geohazard/...`) dan **CAP** (`/api/public/cap/...`). Server mengabaikan token di sana. |

## 3. Batas permintaan (rate limit)

Untuk setiap permintaan `/api/v2`, dihitung **per kredensial (app_id)**, bukan per IP:

| Jendela | Batas |
|---|---|
| Per menit | 60 permintaan |
| Per hari (reset 00:00 UTC = 07:00 WIB) | 5.000 permintaan |

- Jika batas terlewati, API menjawab `429` dengan header `Retry-After` (detik) dan `X-RateLimit-Limit`. Contoh body: `{ "message": "Rate limit exceeded: 60 requests per minute" }`. Dokumentasi meminta menunggu selama `Retry-After` dan tidak melakukan retry berulang.
- **Geohazard Location Awareness** (publik): 60 permintaan **per detik** per IP pemanggil.
- Catatan kecil: salah satu contoh header di endpoint `geohazard-dashboard/statistics` menunjukkan `X-RateLimit-Limit: 90`. Angka ini berbeda dari teks dokumentasi (60/menit). Pakai angka dari teks dokumentasi, lalu cek ulang saat integrasi.
- Aturan lomba (ATURAN.md Bagian 3): cache wajib. Polling dengan interval kurang dari 3 detik dilarang, begitu juga memakai lebih dari 1 pasang kredensial.

## 4. Pola umum

- Sebagian besar endpoint domain bencana berbentuk: **Index** (daftar), **Show** (satu data by id), **Latest** (terkini), **Search/filter** (`start_date`/`end_date` format YYYY-MM-DD). Catatan folder Geohazard API menyebut rentang tanggal filter "bounded in UTC", sedangkan endpoint filter gempa dan gerakan tanah menulis WIB. Sebaiknya dicek saat integrasi.
- Paginasi daftar: `data`, `links` (first/last/prev/next), `meta` (current_page, last_page, per_page = 15, total, ...). Pengecualian: `volcano/var/filter` memakai paginasi datar di level atas. `volcano/list` dan `volcano/var` berupa array JSON polos tanpa wrapper.
- Zona waktu: laporan letusan (VEN) punya `local_datetime` + `time_zone` (WIB/WITA/WIT) + `iso_datetime` (UTC). Kajian gempa memakai WIB. `press-release.date` memakai UTC ISO 8601.
- Beberapa endpoint detail menaikkan jumlah dilihat laporan (`press-release/:route`, `ground-movement/{id}`, `ground-movement/latest`). Jangan dipakai untuk polling.

---

## 5. Tabel semua endpoint (44 request: 1 Login + 43 endpoint data)

Token: **B** = perlu Bearer token, **–** = publik.

### 5.1 Authentication

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 1 | POST | `/api/login/stakeholder` | – | Mendapatkan Bearer token | query: `app_id` (UUID), `secret_key` | `token`, `type`="Bearer", `days_remaining`=624, `expired_at`="2028-04-09 00:00:00" |

### 5.2 Geohazard API › Status dan Informasi

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 2 | GET | `/api/v2/press-release` | B | Daftar Laporan Khusus (press release PVMBG), metadata saja | `search`, `page`, `limit` (default 15, maks 100), `volcode`, `start_date`, `end_date` | `data[].id`, `title`, `route`, `letter_number`, `date` (UTC), `author`, `volcano.code/name`, `thumbnail`, `detail_url` |
| 3 | GET | `/api/v2/press-release/:route` | B | Detail satu Laporan Khusus | path `route` (slug) | `data.content` (HTML), `status`, `hit`, `categories[]`, `tags[]`, `documents[]`, `maps[]` (contoh: "KRB GAK(1).png", **gambar** peta KRB), `images[]`. 404 jika tidak ada |
| 4 | GET | `/api/v2/volcano/list` | B | Daftar gunung api aktif: kode, nama, **koordinat, level** | – | Array 69 gunung. `ga_code`="MER", `ga_nama_gapi`="Merapi", `ga_kab_gapi`, `ga_prov_gapi`, `ga_koter_gapi`, `ga_elev_gapi`, **`ga_lat_gapi`=-7.542, `ga_lon_gapi`=110.442**, **`ga_status`=1..4**, `has_vona`, `url`, `smithsonian_id`=263250, `since.date` (tanggal level ditetapkan), `since.timezone` |
| 5 | GET | `/api/v2/volcano/list/status` | B | Tingkat aktivitas gunung api, dikelompokkan per level | – | `latest[].level` (1..4), `latest[].status` ("Level I (Normal)", "Level II (Waspada)", "Level III (Siaga)", "Level IV (Awas)"), `latest[].jumlah`, `latest[].daftar_gunungapi[]` (nama) |
| 6 | GET | `/api/v2/volcano/list/status-date` | B | Sama seperti #5, ditambah tanggal level berlaku | – | `latest[].daftar_gunungapi[].name`, `.date` ("2026-12-07"). Selalu 4 entri level |
| 7 | GET | `/api/v2/home/esdm` | B | Highlights: level gunung api + gerakan tanah terkini + gempa terkini | – | `gunung_api.original[]` (level, status, jumlah, daftar nama + tanggal `d-m-Y`), `gerakan_tanah.{lokasi,date,url,zone}`, `gempa_bumi.{lokasi,date,url,zone}` |

### 5.3 Geohazard API › Gunung Api › VAR (Volcano Activity Report)

Laporan berkala: 24 jam untuk Level I–II, 6 jam untuk Level III–IV.

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 8 | GET | `/api/v2/volcano/var` | B | Laporan aktivitas **terakhir untuk setiap gunung** | – | Array 69. `gunung_api.{code,nama,deskripsi,status(1..4),koordinat.latitude,koordinat.longitude,elevation}`, `laporan_terakhir.{noticenumber,tanggal,dibuat_oleh}`, `laporan_terakhir.visual.{deskripsi,lainnya,foto}`, `laporan_terakhir.klimatologi.deskripsi`, `laporan_terakhir.gempa.deskripsi[]`, **`laporan_terakhir.rekomendasi`** (teks), `url`, `share.{url,description,photo}` |
| 9 | GET | `/api/v2/volcano/var/:code` | B | Riwayat laporan satu gunung, terbaru dulu | path `code` (contoh KRA), `page` | Sama seperti satu item #8, dalam `data/links/meta` |
| 10 | GET | `/api/v2/volcano/var/:code/:noticenumber` | B | Satu laporan berdasarkan kode + notice number | path `code`, `noticenumber` | Sama seperti satu item #8. 404 jika tidak ada |
| 11 | GET | `/api/v2/volcano/var/filter` | B | Cari laporan satu gunung dalam rentang tanggal | `code` (wajib), `start_date`, `end_date` (min 2015-05-01), `page` (15/halaman) | Sama seperti #8. Paginasi datar (`current_page`, `total`, ...) |

### 5.4 Geohazard API › Gunung Api › VEN (Volcano Eruption Notice)

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 12 | GET | `/api/v2/volcano/ven` | B | Daftar kejadian letusan, terbaru dulu | `page` (15/halaman) | `data[].id` (UUID), `code_ga`="SMR", `nama_gunung_api`, **`latitude`/`longitude`/`elevation`**, `local_date`, `local_time`, `local_datetime`, `time_zone`, `iso_datetime` (UTC), `foto`, **`tingkat_aktivitas`** ("Level III (Siaga)"), **`rekomendasi`** (teks), `deskripsi.{visual,instrumental}`, `pelapor`, `share` |
| 13 | GET | `/api/v2/volcano/ven/:id` | B | Satu kejadian letusan | path `id` (UUID) | Sama seperti satu item #12. 404 jika tidak ada |
| 14 | GET | `/api/v2/volcano/ven/latest` | B | Kejadian letusan terkini se-Indonesia | – | Sama seperti satu item #12 |
| 15 | GET | `/api/v2/volcano/ven/filter` | B | Cari letusan satu gunung dalam rentang tanggal | `code` (wajib), `start_date`, `end_date`, `page` | Sama seperti #12 |

### 5.5 Geohazard API › Gunung Api › VONA (Volcano Observatory Notice for Aviation)

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 16 | GET | `/api/v2/volcano/vona` | B | Daftar VONA, terbaru dulu | `page` | `data[].uuid`, `noticenumber`="2026SMR2282", `issued`/`issued_utc`, `code_id`, `smithsonian_id`, `volcano`, `cu_code` ("ORANGE", kode warna penerbangan), `prev_code`, `location` (DMS), `vas`, `vch_summit`, `vch_asl`, `vch_other`, `remarks`, `type`, `sent`, `volcano_information.{code,name,latitude,longitude,elevation}`, `description` |
| 17 | GET | `/api/v2/volcano/vona/:uuid` | B | Satu VONA | path `uuid` | Sama seperti satu item #16 |
| 18 | GET | `/api/v2/volcano/vona/latest` | B | VONA terkini se-Indonesia | – | Sama seperti satu item #16 |
| 19 | GET | `/api/v2/volcano/vona/filter` | B | Cari VONA satu gunung dalam rentang tanggal | `code` (wajib), `start_date`, `end_date`, `page` | Sama seperti #16 |

### 5.6 Geohazard API › Gunung Api › Visual & Seismik (gambar)

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 20 | GET | `/api/v2/volcano/visual` | B | Daftar kamera CCTV/IRCAM/Thermal | `volcano_code`, `page` (**mulai 0**), `size` (default 10), `search` | `data.{total,offset,limit}`, `data.data[].{id("KRA:LV93:CCTV:0"),volcano_code,volcano_name,station,sensor,hit,captured_at,urls[]}` |
| 21 | GET | `/api/v2/volcano/visual/:id/detail` | B | Satu kamera | path `id` | Sama seperti satu item #20 |
| 22 | GET | `/api/v2/volcano/helicorder` | B | Daftar seismometer + preview helicorder | `volcano_code`, `page` (**mulai 0**), `size`, `search` | `data.data[].{id,volcano_code,volcano_name,scnl("GTOH_EHZ_VG_00"),station,channel,network,location,hit,preview.url}` |
| 23 | GET | `/api/v2/volcano/helicorder/:scnl/detail` | B | Helicorder ukuran penuh | path `scnl` | Sama seperti satu item #22. Gambar dibuat on-demand dan diperbarui tiap beberapa menit |

### 5.7 Geohazard API › Gerakan Tanah

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 24 | GET | `/api/v2/ground-movement` | B | Daftar tanggapan kejadian gerakan tanah | `page` | `data[].id`, `judul`, `pelapor`, `local_datetime`, `updated_at`, `time_zone`, `iso_datetime`, **`latitude`/`longitude`** (bisa null), `provinsi`, `kabupaten_kota`, `kecamatan`, `kelurahan`, `deskripsi`, `kerentanan`, `rekomendasi` (kutipan teks maks 300 karakter), `url`, `thumbnail` |
| 25 | GET | `/api/v2/ground-movement/:id` | B | Detail satu laporan | path `id` (UUID) | `data.laporan.{id,peta(selalu null, belum diimplementasi),pelapor,judul,local_date,local_time,local_datetime,iso_datetime,updated_at,tingkat_kerentanan(selalu []),deskripsi(HTML),foto_sosialisasi,foto_kejadian[]}`, `data.rekomendasi[]` (fragmen HTML). **Tidak ada koordinat di contoh detail** |
| 26 | GET | `/api/v2/ground-movement/latest` | B | Tanggapan kejadian terkini | – | Sama seperti #25 |
| 27 | GET | `/api/v2/ground-movement/filter` | B | Cari laporan | `start_date`, `end_date`, `search`, `province_id`, `city_id`, `page` | Sama seperti #24 |

### 5.8 Geohazard API › Gempa Bumi

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 28 | GET | `/api/v2/earthquake-tsunami` | B | Daftar kajian gempa (gempa dirasakan dan gempa >5,0) | `page` | `data[].id`, `judul`, `deskripsi` (HTML), `rekomendasi` (HTML), `date`/`local_datetime` (WIB), `time_zone`, **`magnitude`=5.5**, **`kedalaman`=130.0**, **`latitude`=-7.08, `longitude`=130.07**, `lokasi`, `kota_terdekat`, `intensitas` (MMI, bisa null), **`berpotensi_tsunami`** (boolean), `url`, `thumbnail` (peta) |
| 29 | GET | `/api/v2/earthquake-tsunami/:id` | B | Satu kajian gempa | path `id` (UUID) | Sama seperti satu item #28 |
| 30 | GET | `/api/v2/earthquake-tsunami/latest` | B | Kajian gempa terkini | – | Sama seperti satu item #28 |
| 31 | GET | `/api/v2/earthquake-tsunami/filter` | B | Cari kajian gempa | `start_date`, `end_date` (WIB), `search` (wilayah), `page` | Sama seperti #28 |

### 5.9 Geohazard API › Geohazard Dashboard & Wilayah Administratif

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 32 | GET | `/api/v2/geohazard-dashboard/gunung-api` | B | Jumlah gunung per level (sama dengan #5) | – | `latest[].level/status/jumlah/daftar_gunungapi[]` |
| 33 | GET | `/api/v2/geohazard-dashboard/rektek` | B | Rekomendasi teknis terkini dari 3 domain (judul saja) | – | `lapsus.{date,context,url}`, `gerakan-tanah.{...}`, `analisis-geologi.{...}` (kunci memakai tanda hubung) |
| 34 | GET | `/api/v2/geohazard-dashboard/statistics` | B | Jumlah VAR/VEN/VONA dalam N hari terakhir | `period` (hari, default 1) | `var`=127, `ven`=15, `vona`=11 |
| 35 | GET | `/api/v2/area/provinces` | B | Daftar provinsi | – | `data[].{id,name}` (38) |
| 36 | GET | `/api/v2/area/provinces/:province_id/cities` | B | Daftar kabupaten/kota | path `province_id` | `data[].{id,name}` |
| 37 | GET | `/api/v2/area/cities/:city_id/districts` | B | Daftar kecamatan | path `city_id` | `data[].{id,name}`. **Tidak ada level desa/kelurahan** |

### 5.10 Geospatial API (publik, tanpa token)

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 38 | GET | `/api/public/geohazard/my-location` | – | Cek **point-in-polygon**: zona bahaya di satu koordinat | `lat` (wajib, -11,5 s.d. 6,5), `lng` (wajib, 94,5 s.d. 141,5). Di luar rentang → 400 | `data.provinsi`="JAWA TENGAH", `kab_kota`="MAGELANG", **`volcano`** = KRB gunung api: `namobj`="MERAPI", **`indga`=3** (level KRB 1–3, makin tinggi makin berbahaya), `remark` (deskripsi zona), `volcano_advisory` (overlay pemodelan non-KRB, contoh "Pemodelan Lahar"; null di contoh), `ground_movement.{unsur:"Tinggi",keterangan,wilayah,zona}`, `earthquake.{kelas:"Kawasan Rawan Bencana Gempabumi Rendah",namobj,krbid}`, `tsunami` (unsur/wilayah/tahun; null di contoh). Field null artinya titik berada di luar zona tersebut |
| 39 | GET | `/api/public/geohazard/map-layer/wms` | – | Proxy WMS GeoServer (`GetMap`, `GetFeatureInfo`, `GetLegendGraphic`) → **gambar tile/legenda** | `service=WMS`, `request=GetMap`\|`GetFeatureInfo`\|`GetLegendGraphic`, `layers=pmbgi:<nama_layer>`, `version=1.1.1` (wajib), `srs`, `tiled=true` (wajib untuk GetMap), `bbox`, `width`, `height`, `format=image/png` | Byte gambar. Publik tanpa token; bisa dipanggil langsung dari `L.tileLayer.wms` di Leaflet tanpa proxy backend. Sudah menerapkan GeoWebCache (`gwc`), tanpa rate limit per kredensial, namun dilarang menarik tile massal (risiko blokir IP oleh CSIRT Task Force ESDM). |
| 40 | GET | `/api/public/geohazard/map-layer/layers` | – | Daftar workspace GeoServer | – | `data.workspaces`=["pmbgi","stakeholder_pvmbg"], `data.layers`=[] (`GetCapabilities` & layer tanpa workspace ditolak `403`). **Daftar layer resmi workspace `pmbgi` (diumumkan panitia 11 Des 2026):** `pmbgi:KRB_GA_2023_KSP` (KRB Gunungapi), `pmbgi:ga_rek` (Peta Zona Rekomendasi Gunungapi), `pmbgi:zkgt_indonesia`, `pmbgi:krb_gempa_bumi_indonesia`, `pmbgi:krb_tsunami_indonesia`, `pmbgi:peta_potensi_tsunami_indonesia`, `pmbgi:prakiraan_{year}_{month}` (`month` tanpa leading 0, mis. `1`..`12`). |

### 5.11 Common Alerting Protocol (CAP), XML (publik, tanpa token)

| # | Method | Path | Auth | Fungsi | Parameter utama | Field respons utama / contoh |
|---|---|---|---|---|---|---|
| 41 | GET | `/api/public/cap/vona/:noticeNumber` | – | VONA dalam CAP v1.2 XML | path `noticeNumber` | `identifier`, `sent`, `info.{event:"Volcanic Ash",severity,headline,description}`, `parameter` (notice_number, aviation_color_code, ash_height_m, ...), **`area.circle`** = `-8.108000,112.920000 10`. Cache publik 6 jam |
| 42 | GET | `/api/public/cap/vona/latest/:smithsonianId` | – | VONA terkini satu gunung (CAP XML) | path `smithsonianId` | Sama seperti #41. Cache publik 30 detik |
| 43 | GET | `/api/public/cap/ven/:uuid` | – | Kejadian letusan (CAP XML) | path `uuid` (= `id` di #12) | `info.event`="Volcanic Eruption", `headline`="Ibu — Volcanic Eruption — Level II (Waspada)", **`info.instruction`** (teks rekomendasi, memuat "radius 2 km ... 3.5 km"), parameter `alert_level`, **`area.polygon`** (2 poligon, 17 titik masing-masing). Cache publik 6 jam |
| 44 | GET | `/api/public/cap/feed` | – | Feed Atom berisi VONA dan VEN terbaru | – | `entry.{id,title,updated,link,summary}`. Cache publik 30 detik |

(Nomor 1–44 sesuai jumlah request di koleksi Postman.)

---

## 6. Relevan untuk LOREK

### 6.1 Koordinat gunung api dan level status (I–IV)

**Ada.**
- `GET /api/v2/volcano/list` memberikan **`ga_lat_gapi`, `ga_lon_gapi`**, dan **`ga_status`** (1 = terendah, 4 = tertinggi), ditambah `since.date` (tanggal level ditetapkan) dan `smithsonian_id`. Contoh Merapi: `ga_code`="MER", -7,542 / 110,442, `ga_status`=3, `since.date`="2026-07-15". Isi contoh: 69 gunung. Jateng + DIY: Dieng (DIE), Slamet (SLA), Sundoro (SUN), Sumbing (SBG), dan Merapi (MER, provinsi "Daerah Istimewa Yogyakarta dan Jawa Tengah").
- `GET /api/v2/volcano/list/status-date` memberi label resmi per level ("Level III (Siaga)") beserta tanggal berlakunya. Pakai label ini supaya sesuai istilah resmi MAGMA (F-04). Di contoh: Merapi Level III (Siaga), Slamet Level II, Dieng/Sundoro/Sumbing Level I.
- `GET /api/v2/volcano/var` juga memuat `gunung_api.status` dan `gunung_api.koordinat.latitude/longitude`. Kejadian letusan (`/api/v2/volcano/ven`) memuat `latitude/longitude` dan `tingkat_aktivitas` (teks).
- Fallback daftar manual gunung api (±5–7 gunung Jateng) **tidak diperlukan lagi**.

### 6.2 Radius rekomendasi resmi PVMBG (km) atau teks rekomendasi

- **Tidak ada field angka radius (km) di dokumentasi.** Tidak ada field seperti `radius_km`.
- **Teks rekomendasi ada** di:
  - `laporan_terakhir.rekomendasi` pada `GET /api/v2/volcano/var` (dan varian VAR lain)
  - `rekomendasi` pada `GET /api/v2/volcano/ven` (dan varian VEN lain)
  - `info.instruction` pada CAP `GET /api/public/cap/ven/:uuid`
- Di dalam teks itu sering ada angka radius, tetapi **formatnya bebas**. Contoh dari respons VAR:
  - Slamet: "tidak berada/beraktivitas dalam radius 2 km dari kawah puncak G. Slamet"
  - Sundoro: "dalam radius 250 m"
  - Dieng: "radius 200 meter dari pusat Kawah Sileri", dengan beberapa kawah
  - Ili Lewotolok: "radius 2 km dan 3 km sektor selatan dan tenggara"
- **Merapi (contoh VAR 5 Des 2026) tidak memakai satu radius melingkar.** Teksnya per sektor dan per sungai: "Sungai Boyong sejauh maksimal 5 km, Sungai Bedog, Krasak, Bebeng sejauh maksimal 7 km ... Sungai Woro sejauh maksimal 3 km dan Sungai Gendol 5 km. Sedangkan lontaran material vulkanik ... dapat menjangkau radius 3 km dari puncak."
- Kesimpulan: opsi "radius rekomendasi resmi PVMBG" di LOREK **tidak bisa diambil langsung sebagai angka**. Caranya bisa berupa menampilkan teks `rekomendasi` apa adanya, lalu mengekstrak angka dengan parsing teks. Untuk Merapi, satu lingkaran tidak mewakili rekomendasi sektoral. Perlu keputusan tim.

### 6.3 KRB, titik evakuasi, penilaian keamanan

- **KRB sebagai data zona per titik: ada**, lewat `GET /api/public/geohazard/my-location?lat=&lng=` (publik). Field `volcano.indga` adalah **level KRB gunung api (1–3)**, `volcano.namobj` nama gunung, `volcano.remark` deskripsi zona. Contoh titik di Magelang: `namobj`="MERAPI", `indga`=3, remark "sering terlanda aliran awan panas, aliran lava, guguran batu pijar, gas beracun, dan lontaran batu pijar". Ada juga `ground_movement.unsur` (kerentanan gerakan tanah), `earthquake.kelas` (KRB gempabumi), dan `tsunami`.
  - Artinya, LOREK bisa mengecek **tiap desa atau titik evakuasi berada di KRB level berapa** dengan satu panggilan per titik. Hasilnya bisa di-cache permanen karena KRB statis. Batasnya 60 permintaan/detik per IP.
  - Aturan wording F-16 tetap berlaku: tampilkan sebagai "berada di KRB III Gunung Merapi (PVMBG)", bukan "aman/tidak aman".
  - `volcano_advisory` adalah overlay pemodelan (contoh "Pemodelan Lahar"). Dokumentasi melarang menampilkannya sebagai level KRB.
- **Overlay peta KRB & Zona Rekomendasi resmi PVMBG (WMS):** nama layer resmi workspace `pmbgi` sudah diumumkan panitia (11 Des 2026): **`pmbgi:KRB_GA_2023_KSP`** (KRB Gunungapi) dan **`pmbgi:ga_rek`** (Peta Zona Rekomendasi Gunungapi), ditambah `pmbgi:zkgt_indonesia`, `pmbgi:krb_gempa_bumi_indonesia`, `pmbgi:krb_tsunami_indonesia`, `pmbgi:peta_potensi_tsunami_indonesia`, dan `pmbgi:prakiraan_{year}_{month}`. Endpoint WMS (`/api/public/geohazard/map-layer/wms`) bersifat **publik tanpa token**, mendukung `GetMap`, `GetFeatureInfo`, dan `GetLegendGraphic`, serta dipanggil langsung dari `L.tileLayer.wms` di Leaflet (jangan pre-fetch massal dari server; set **default OFF** di UI agar patuh KTK Bagian 3.4 & Bagian 10.1 dan terhindar dari blokir IP CSIRT ESDM). Tidak ada endpoint vektor GeoJSON/WFS.
- **CAP `area`**: CAP VEN contoh (G. Ibu) memuat 2 `area.polygon`, dan CAP VONA memuat `area.circle` "... 10". **Dokumentasi tidak menjelaskan** apa yang digambarkan poligon/lingkaran itu, juga tidak menjelaskan satuan angka 10. Jangan dipakai sebagai KRB atau radius resmi sebelum dikonfirmasi.
- **Data titik evakuasi: tidak ada di dokumentasi.**
- **Penilaian keamanan daerah atau titik evakuasi: tidak ada di dokumentasi.** Tidak ada endpoint yang menilai suatu lokasi "aman". Yang mendekati hanya zona KRB per titik dari `my-location`, dan itu zona bahaya statis, bukan penilaian keamanan.

### 6.4 Jenis kejadian dan koordinatnya

| Jenis | Endpoint | Koordinat |
|---|---|---|
| Gunung api: status/level | `/api/v2/volcano/list`, `/api/v2/volcano/list/status(-date)` | Ada (`ga_lat_gapi`, `ga_lon_gapi`) |
| Gunung api: laporan aktivitas (VAR) | `/api/v2/volcano/var...` | Ada (`gunung_api.koordinat.latitude/longitude`) |
| Gunung api: letusan (VEN) | `/api/v2/volcano/ven...` | Ada (`latitude`, `longitude`) |
| Gunung api: VONA (abu untuk penerbangan) | `/api/v2/volcano/vona...` | Ada (`volcano_information.latitude/longitude`; `location` dalam DMS) |
| Gempa bumi (kajian gempa dirasakan / >5,0) | `/api/v2/earthquake-tsunami...` | Ada (`latitude`, `longitude`), plus `magnitude`, `kedalaman`, `intensitas` |
| Tsunami | Tidak ada endpoint tsunami tersendiri. Hanya flag **`berpotensi_tsunami`** pada kajian gempa, dan zona KRB tsunami per titik di `my-location` | – |
| Gerakan tanah / longsor (tanggapan kejadian) | `/api/v2/ground-movement...` | Ada di daftar (`latitude`, `longitude`, bisa null). Contoh detail (`/{id}`, `/latest`) tidak memuat koordinat |

### 6.5 Dampak ke asumsi PRD dan celah yang masih perlu fallback

| Topik | Isi dokumentasi | Dampak ke PRD |
|---|---|---|
| Masa pakai token | Token berlaku selama masa langganan app_id (`expired_at`), bukan ±1 jam. **Login berhasil dibatasi 1 kali per jam** | Asumsi "token ±1 jam" di PRD Bagian 17 no. 11 **berubah**. Simpan token di PostgreSQL dan pakai terus sampai mendekati `expired_at` atau sampai dapat 401. Login ulang paling cepat 1 jam sekali. Keputusan PRD menyimpan token di DB (bukan memori function) sudah tepat untuk Vercel |
| Format login | `POST /api/login/stakeholder?app_id=...&secret_key=...`, kredensial di **query string** | Backend harus memanggil dari server saja. Jangan log URL lengkap, karena secret bisa ikut tercatat di log |
| Batas permintaan | 60/menit dan 5.000/hari per app_id. `my-location` publik 60/detik per IP | Cache TTL 1–2 menit sudah aman. Contoh hitungan: 2 endpoint MAGMA tiap 2 menit ≈ 1.440/hari, masih jauh di bawah 5.000 |
| Caching sisi server MAGMA | Beberapa respons `/api/v2` membawa `Cache-Control: no-cache, no-store`. CAP/WMS publik di-cache 30 detik–1 jam–6 jam | Cache tetap tanggung jawab LOREK (PostgreSQL) |
| Koordinat gunung api | Ada di `/api/v2/volcano/list` | Fallback daftar manual gunung tidak diperlukan |
| Koordinat episentrum gempa | Ada di `/api/v2/earthquake-tsunami` | Sesuai asumsi PRD |
| Radius resmi PVMBG | **Tidak ada field angka.** Hanya teks `rekomendasi` yang kadang memuat radius, dan untuk Merapi berupa jarak per sektor/sungai | Opsi radius resmi di PRD **belum bisa otomatis**. Tampilkan teks rekomendasi apa adanya. Parsing angka opsional, dan untuk Merapi satu lingkaran tidak mewakili. Butuh keputusan tim |
| KRB | Ada per titik lewat `my-location` (`volcano.indga` 1–3). Tidak ada vektor poligon | Bisa dipakai sebagai indikator "zona KRB" untuk desa/titik evakuasi tanpa istilah aman. Overlay peta warna WMS resmi (`pmbgi:KRB_GA_2023_KSP` & `pmbgi:ga_rek`) dipanggil langsung dari Leaflet (default OFF) |
| Titik evakuasi | Tidak ada di dokumentasi | Tetap dari OSM/TEA/BPBD lewat admin seperti rencana |
| Data desa | Wilayah administratif API hanya sampai **kecamatan** (`/api/v2/area/.../districts`) | Desa tetap dari OSM seperti rencana |
| CAP poligon/lingkaran | Ada di contoh, arti dan satuannya tidak dijelaskan | Jangan dipakai sebelum dikonfirmasi |
| Gerakan tanah, tsunami | Ada (lihat 6.4) | Di luar cakupan awal PRD (opsional) |
| Paginasi & view count | 15 item/halaman. Beberapa detail menaikkan `hit` | Ambil halaman pertama saja untuk data terkini. Hindari memanggil detail yang menaikkan hit |

**Celah yang masih perlu fallback atau konfirmasi:**
1. Angka radius rekomendasi resmi (tidak ada field khusus; untuk Merapi rekomendasinya sektoral).
2. Data titik evakuasi (tidak ada di API MAGMA).
3. ~~Poligon KRB vektor atau nama layer WMS KRB~~ *(Terpecahkan 11 Des 2026: layer resmi `pmbgi:KRB_GA_2023_KSP` & `pmbgi:ga_rek` sudah diumumkan panitia untuk dipakai langsung lewat `L.tileLayer.wms` di Leaflet).*
4. Arti `area.polygon` dan `area.circle` di CAP.
5. Ketidaksesuaian `X-RateLimit-Limit: 90` di satu contoh vs 60/menit di teks.
