"""Write verified factual evacuation locations from official BPBD/Perda PDFs (PRD §9.1.3a) to data-riset/bpbd_input.csv.

Every entry is extracted strictly from the official PDF tables inspected in data-riset/bpbd-pdfs/:
  - Pergub DIY No. 62 Tahun 2020, Tabel 5.6 (Sleman, DIY)
  - Perbup Klaten No. 34 Tahun 2019 (Klaten, Jateng)
  - Update Renkon 4.0 Erupsi Merapi BPBD Prov. Jateng 2021, Tabel 5 (Boyolali, Jateng)
  - Rencana Kontinjensi Erupsi Gunung Api Slamet BPBD Prov. Jateng 2021, Tabel 11-15 (Pemalang, Brebes, Banyumas, Tegal, Purbalingga)

No maps/images copied; coordinates are NOT guessed here (resolved via Nominatim OSM in scripts/geocode_bpbd.py).
"""

from __future__ import annotations

import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT_CSV = ROOT / "data-riset" / "bpbd_input.csv"

PERGUB_DIY_URL = "https://peraturan.bpk.go.id/Download/148090/Pergub%20DIY%20No.62%20Tahun%202020%20ttg%20Rencana%20Kontijensi%20Tingkat%20Provinsi%20Untuk%20Ancaman%20Erupsi%20Gunung%20Merapi.pdf"
PERBUP_KLATEN_URL = "https://peraturan.bpk.go.id/Download/188006/34.pdf"
RENKON_MERAPI_URL = "https://ppid.bpbd.jatengprov.go.id/wp-content/uploads/2023/01/UPDATE-RENKON-4.0-MERAPI-2018-TAHAP-FINAL-2021.pdf"
RENKON_SLAMET_URL = "https://ppid.jatengprov.go.id/wp-content/uploads/2022/08/3.-Rencana-Kontijensi-Erupsi-Gunung-Slamet-2021.pdf"

RECORDS: list[dict[str, str]] = [
    # --- Sleman (DIY): Pergub DIY No. 62 Tahun 2020, Tabel 5.6 ---
    *[
        {
            "nama": nama,
            "jenis": "gedung_pengungsian",
            "desa": desa,
            "kecamatan": kec,
            "kabupaten": "Sleman",
            "provinsi": "Daerah Istimewa Yogyakarta",
            "alamat": f"Desa {desa}, Kec. {kec}, Kab. Sleman, DIY",
            "kapasitas": kap,
            "sumber": "Pergub DIY No. 62 Tahun 2020, Tabel 5.6",
            "sumber_url": PERGUB_DIY_URL,
            "lisensi": "UU 28/2014 Pasal 42",
        }
        for nama, desa, kec, kap in [
            ("Barak I Soprayan", "Girikerto", "Turi", "900"),
            ("Barak II Tanggung", "Girikerto", "Turi", "300"),
            ("Barak III Aula Balai Desa Girikerto", "Girikerto", "Turi", "261"),
            ("Balai Desa Wonokerto", "Wonokerto", "Turi", "2994"),
            ("Barak Pengungsian Watuadeg", "Purwobinangun", "Pakem", "1889"),
            ("Barak Pandanpuro", "Hargobinangun", "Pakem", "4768"),
            ("Balai Desa Hargobinangun", "Hargobinangun", "Pakem", ""),
            ("Barak Disaster Oasis", "Hargobinangun", "Pakem", ""),
            ("Shelter ACT Hargobinangun", "Hargobinangun", "Pakem", ""),
            ("Huntap Plosokerep", "Umbulharjo", "Cangkringan", "300"),
            ("Barak Kedung Brayut", "Umbulharjo", "Cangkringan", "300"),
            ("Barak Umbulmartani", "Umbulmartani", "Ngemplak", "300"),
            ("Barak Kiyaran Wukirsari", "Wukirsari", "Cangkringan", "2604"),
            ("Barak Gayam", "Glagaharjo", "Cangkringan", "300"),
            ("Balai Desa Glagaharjo", "Glagaharjo", "Cangkringan", "600"),
            ("Barak Gedung Baru Glagaharjo", "Glagaharjo", "Cangkringan", "450"),
            ("Barak Koripan Sindumartani", "Sindumartani", "Ngemplak", "300"),
        ]
    ],
    # --- Klaten (Jateng): Perbup Klaten No. 34 Tahun 2019 & Renkon 4.0 Tabel 5 ---
    *[
        {
            "nama": nama,
            "jenis": "gedung_pengungsian",
            "desa": desa,
            "kecamatan": kec,
            "kabupaten": "Klaten",
            "provinsi": "Jawa Tengah",
            "alamat": f"{desa}, Kec. {kec}, Kab. Klaten, Jawa Tengah" if desa else f"Kec. {kec}, Kab. Klaten, Jawa Tengah",
            "kapasitas": kap,
            "sumber": "Perbup Klaten No. 34 Tahun 2019",
            "sumber_url": PERBUP_KLATEN_URL,
            "lisensi": "UU 28/2014 Pasal 42",
        }
        for nama, desa, kec, kap in [
            ("Shelter Kebondalem Lor", "Kebondalem Lor", "Prambanan", "1000"),
            ("Shelter Menden", "Menden", "Kebonarum", "1000"),
            ("Shelter Demak Ijo", "Demakijo", "Karangnongko", "1000"),
            ("Pendopo Kabupaten Klaten", "", "Klaten Tengah", "2000"),
            ("GOR Gelarsena Klaten", "", "Klaten Utara", "2000"),
            ("Komplek TNI Depo Wedi", "", "Wedi", "2000"),
        ]
    ],
    # --- Boyolali (Jateng): Update Renkon 4.0 Merapi BPBD Jateng 2021, Tabel 5 ---
    *[
        {
            "nama": nama,
            "jenis": jenis,
            "desa": "",
            "kecamatan": kec,
            "kabupaten": "Boyolali",
            "provinsi": "Jawa Tengah",
            "alamat": f"Kec. {kec}, Kab. Boyolali, Jawa Tengah",
            "kapasitas": "",
            "sumber": "Update Renkon 4.0 Merapi BPBD Prov. Jateng 2021, Tabel 5",
            "sumber_url": RENKON_MERAPI_URL,
            "lisensi": "Dokumen resmi BPBD Prov. Jateng",
        }
        for nama, jenis, kec in [
            ("Sirkuit Gokart Boyolali", "titik_kumpul", "Mojosongo"),
            ("Eks Gedung IPHI Boyolali", "gedung_pengungsian", "Boyolali"),
            ("Halaman BPBD Boyolali", "titik_kumpul", "Mojosongo"),
            ("Halaman Rumah Dinas Bupati Boyolali", "titik_kumpul", "Boyolali"),
            ("Gelanggang Anuraga Boyolali", "gedung_pengungsian", "Boyolali"),
            ("Gedung Mahesa Boyolali", "gedung_pengungsian", "Boyolali"),
            ("Alun-alun Lor Boyolali", "titik_kumpul", "Boyolali"),
            ("GOR Ponco Budoyo", "gedung_pengungsian", "Cepogo"),
            ("Alun-alun Selatan Boyolali", "titik_kumpul", "Mojosongo"),
        ]
    ],
    # --- Slamet (Pemalang, Brebes, Banyumas, Tegal, Purbalingga): Renkon Slamet 2021, Tabel 11-15 ---
    *[
        {
            "nama": nama,
            "jenis": jenis,
            "desa": desa,
            "kecamatan": kec,
            "kabupaten": kab,
            "provinsi": "Jawa Tengah",
            "alamat": f"Desa {desa}, Kec. {kec}, Kab. {kab}, Jawa Tengah" if desa else f"Kec. {kec}, Kab. {kab}, Jawa Tengah",
            "kapasitas": "",
            "sumber": "Renkon Erupsi Gunung Api Slamet BPBD Prov. Jateng 2021, Tabel 11-15",
            "sumber_url": RENKON_SLAMET_URL,
            "lisensi": "Dokumen resmi BPBD Prov. Jateng",
        }
        for nama, jenis, desa, kec, kab in [
            ("Balai Desa Karangreja", "gedung_pengungsian", "Karangreja", "Karangreja", "Purbalingga"),
            ("Rest Area Serang", "titik_kumpul", "Serang", "Karangreja", "Purbalingga"),
            ("Lapangan Desa Sangkanayu", "titik_kumpul", "Sangkanayu", "Mrebet", "Purbalingga"),
            ("SMKN 2 Mrebet", "gedung_pengungsian", "", "Mrebet", "Purbalingga"),
            ("Lapangan Desa Meri", "titik_kumpul", "Meri", "Kutasari", "Purbalingga"),
            ("Posko Evakuasi Kec. Bojongsari", "titik_kumpul", "", "Bojongsari", "Purbalingga"),
            ("Lokasi Evakuasi Desa Gombong", "titik_kumpul", "Gombong", "Belik", "Pemalang"),
            ("Lokasi Evakuasi Desa Beluk", "titik_kumpul", "Beluk", "Belik", "Pemalang"),
            ("Lokasi Evakuasi Desa Sima", "titik_kumpul", "Sima", "Moga", "Pemalang"),
            ("Lokasi Evakuasi Desa Walangsanga", "titik_kumpul", "Walangsanga", "Moga", "Pemalang"),
            ("Lokasi Evakuasi Desa Moga", "titik_kumpul", "Moga", "Moga", "Pemalang"),
            ("Lokasi Evakuasi Desa Cikendung", "titik_kumpul", "Cikendung", "Pulosari", "Pemalang"),
            ("Lokasi Evakuasi Desa Paguyangan", "titik_kumpul", "Paguyangan", "Paguyangan", "Brebes"),
            ("Lokasi Evakuasi Desa Buniwah", "titik_kumpul", "Buniwah", "Sirampog", "Brebes"),
            ("Lokasi Evakuasi Desa Karangnangka", "titik_kumpul", "Karangnangka", "Kedungbanteng", "Banyumas"),
            ("Lokasi Evakuasi Desa Rempoah", "titik_kumpul", "Rempoah", "Baturaden", "Banyumas"),
            ("Lokasi Evakuasi Desa Sumbang", "titik_kumpul", "Sumbang", "Sumbang", "Banyumas"),
            ("Lokasi Evakuasi Desa Banteran", "titik_kumpul", "Banteran", "Sumbang", "Banyumas"),
            ("Lokasi Evakuasi Desa Batumirah", "titik_kumpul", "Batumirah", "Bumijawa", "Tegal"),
            ("Lokasi Evakuasi Desa Tuwel", "titik_kumpul", "Tuwel", "Bojong", "Tegal"),
        ]
    ],
]


def main() -> None:
    OUT_CSV.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "nama",
        "jenis",
        "desa",
        "kecamatan",
        "kabupaten",
        "provinsi",
        "alamat",
        "kapasitas",
        "sumber",
        "sumber_url",
        "lisensi",
    ]
    with OUT_CSV.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(RECORDS)
    print(f"OK — menulis {len(RECORDS)} titik fakta BPBD ke {OUT_CSV}")


if __name__ == "__main__":
    main()
