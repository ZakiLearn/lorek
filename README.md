# Dashboard Pendukung Keputusan BPBD & Relawan

Aplikasi web pendukung pengambilan keputusan untuk BPBD dan relawan dalam mitigasi bencana gempa bumi dan aktivitas gunung api, dibangun untuk **MAGMA API Hackathon 2026 (PVMBG)**.

> **Disclaimer:** Aplikasi ini **bukan kanal peringatan resmi PVMBG**. Seluruh data kejadian dan status aktivitas gunung api ditampilkan apa adanya dari **MAGMA Indonesia, PVMBG**.

## Fitur Utama

- **Peta Interaktif:** Menampilkan lokasi kejadian gempa bumi, status gunung api, batas desa, dan titik evakuasi menggunakan Leaflet + OpenStreetMap.
- **Daftar Desa Sekitar Kejadian:** Menyusun daftar desa dalam radius rekomendasi resmi PVMBG atau radius analisis pengguna.
- **Titik Evakuasi Terdekat:** Menampilkan gedung pengungsian dan titik kumpul terdekat dari kejadian atau desa yang dipilih.
- **Panel Admin:** Pengelolaan data titik evakuasi (CRUD) dengan autentikasi.

## Tech Stack

- **Frontend:** Web (Leaflet, OpenStreetMap)
- **Backend:** Python (FastAPI) + server-side adapter & cache untuk API MAGMA

## Cara Menjalankan

1. Salin `.env.example` menjadi `.env` dan isi kredensial yang diperlukan (App ID, Secret Key, dll).
2. Jalankan backend dan frontend sesuai konfigurasi masing-masing.

## Lisensi & Atribusi

- Data kebencanaan: **MAGMA Indonesia, PVMBG**
- Data peta: **© OpenStreetMap contributors**

