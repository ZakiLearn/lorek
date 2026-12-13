# Panduan Kontribusi Tim: LOREK

Panduan singkat alur kerja Git dan keamanan untuk tim **LOREK** (**Ridwan** — Backend & Data, **Abyan** — Frontend & Peta).

## 1. Branch & Perlindungan `main`
- Branch `main` **selalu dalam keadaan bisa di-build** dan dilindungi (**dilarang push langsung ke `main`**).
- Buat satu branch per fitur kecil dengan prefiks: `feat/api-*`, `feat/ui-*`, `fix/*`, atau `docs/*`.

## 2. Alur Kerja Pull Request (PR)
`pull main` → `buat branch` → `commit` → `push` → `buka PR ke main` → `review singkat oleh rekan tim` → `squash merge`.
- **Kondisi mendesak:** Jika partner tidak bisa dihubungi, boleh *self-merge* setelah build lokal dan **preview deploy Vercel** lolos, disertai catatan singkat di deskripsi PR.
- Gunakan **preview deploy Vercel** per PR untuk menguji perubahan sebelum merge.

## 3. Format Commit
Gunakan **Conventional Commits** (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`) secara konsisten (bahasa Indonesia atau Inggris).

## 4. Sinkronisasi & Konflik
- Lakukan `rebase` atau `merge` dari `main` minimal di awal setiap sesi kerja dan sebelum membuka PR.
- Konflik diselesaikan oleh pemilik branch. Jika konflik menyentuh kontrak API ([docs/ARCHITECTURE.md](ARCHITECTURE.md) Bagian 4), wajib didiskusikan berdua sebelum merge.

## 5. Keamanan, Secret & File Besar
- **Dilarang keras** melakukan commit `.env`, kredensial MAGMA (`MAGMA_APP_ID`, `MAGMA_SECRET_KEY`), `DATABASE_URL`, `DIRECT_URL`, atau `JWT_SECRET`. Gunakan [.env.example](../.env.example) (placeholder saja); secret produksi hanya di **Environment Variables Vercel**.
- **Dilarang** commit `data-riset/` dan file `*.osm.pbf`.
- Jalankan `gitleaks` (pemindai secret) sebelum merge besar.

## 6. Checklist Singkat Sebelum Merge PR
- [ ] Build lokal lolos (`/api` & `/frontend`).
- [ ] Tidak ada kredensial/secret di diff maupun riwayat commit.
- [ ] Teks UI & disclaimer sesuai aturan (KTK Bagian 8 & F-16): tanpa kata *"aman"*, *"tidak aman"*, *"desa terdampak"*, tanpa perintah evakuasi, dan tanpa logo PVMBG/ESDM.
- [ ] Setiap sumber data/dataset baru dicatat sumber dan lisensinya.

## 7. Catatan Asisten AI (KTK Bagian 9)
Catat asisten AI yang digunakan beserta kegunaannya pada setiap fitur/PR agar mudah direkap ke [README.md](../README.md) sebelum pengumpulan.
