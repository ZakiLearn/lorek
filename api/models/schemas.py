from typing import Literal

from pydantic import BaseModel, Field

MAGMA_SOURCE = "MAGMA Indonesia, PVMBG"
OFFICIAL_DISCLAIMER = "Aplikasi ini bukan kanal peringatan resmi PVMBG."
RADIUS_LABEL = "Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG"
KRB_SOURCE = "Sumber KRB: Badan Geologi/PVMBG via API MAGMA"


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    magma_mode: Literal["mock", "live"]
    db_connected: bool


class EarthquakeEvent(BaseModel):
    id: str
    terjadi_pada: str
    lintang: float
    bujur: float
    magnitudo: float | None = None
    kedalaman_km: float | None = None
    intensitas: str | None = None
    berpotensi_tsunami: bool = False
    wilayah_teks: str | None = None
    in_coverage_area: bool
    sumber: str = MAGMA_SOURCE
    diterbitkan_pada: str | None = None


class VolcanoStatus(BaseModel):
    id: str
    code: str
    nama_gunung: str
    lintang: float
    bujur: float
    ga_status: int
    status_resmi: str
    rekomendasi_resmi: str | None = None
    tanggal_laporan: str | None = None
    catatan_sektoral: str | None = None
    in_coverage_area: bool
    diperbarui_pada: str | None = None
    sumber: str = MAGMA_SOURCE


class GroundMovementEvent(BaseModel):
    id: str
    judul: str
    terjadi_pada: str
    lintang: float | None = None
    bujur: float | None = None
    provinsi: str | None = None
    kabupaten_kota: str | None = None
    kecamatan: str | None = None
    kelurahan: str | None = None
    deskripsi: str | None = None
    rekomendasi: str | None = None
    in_coverage_area: bool
    sumber: str = MAGMA_SOURCE


class VonaNotice(BaseModel):
    uuid: str
    noticenumber: str
    volcano_code: str
    volcano_name: str
    lintang: float | None = None
    bujur: float | None = None
    cu_code: str
    issued_utc: str
    description: str | None = None
    sumber: str = MAGMA_SOURCE


class EventsResponse(BaseModel):
    source: str = MAGMA_SOURCE
    disclaimer: str = OFFICIAL_DISCLAIMER
    fetched_at: str
    is_stale: bool = False
    earthquakes: list[EarthquakeEvent] = Field(default_factory=list)
    volcanoes: list[VolcanoStatus] = Field(default_factory=list)
    ground_movements: list[GroundMovementEvent] = Field(default_factory=list)
    vonas: list[VonaNotice] = Field(default_factory=list)


class VillageNearby(BaseModel):
    kode: str
    nama: str
    kecamatan: str
    kabupaten: str
    provinsi: str
    centroid_lat: float
    centroid_lon: float
    distance_km: float
    krb_level: int | None = None
    krb_gunung: str | None = None
    krb_label: str


class VillageRef(BaseModel):
    kode: str
    nama: str
    kecamatan: str
    kabupaten: str
    provinsi: str


class EvacuationPointOut(BaseModel):
    id: str
    nama: str
    jenis: str
    lintang: float
    bujur: float
    lokasi_perkiraan: bool = False
    desa_kode: str | None = None
    alamat: str | None = None
    kapasitas: int | None = None
    sumber: str
    sumber_url: str | None = None
    lisensi: str
    krb_level: int | None = None
    krb_gunung: str | None = None
    krb_label: str
    updated_at: str | None = None


class EvacuationPointNearby(EvacuationPointOut):
    distance_km: float


EvacuationJenis = Literal["gedung_pengungsian", "titik_kumpul", "lainnya"]


class EvacuationPointCreate(BaseModel):
    nama: str = Field(..., min_length=1, max_length=200)
    jenis: EvacuationJenis
    lintang: float = Field(..., ge=-90.0, le=90.0)
    bujur: float = Field(..., ge=-180.0, le=180.0)
    lokasi_perkiraan: bool = False
    desa_kode: str | None = Field(default=None, max_length=64)
    alamat: str | None = Field(default=None, max_length=500)
    kapasitas: int | None = Field(default=None, ge=0)
    sumber: str = Field(..., min_length=1, max_length=300)
    sumber_url: str | None = Field(default=None, max_length=500)
    lisensi: str = Field(default="Input admin", min_length=1, max_length=120)


class EvacuationPointUpdate(BaseModel):
    nama: str | None = Field(default=None, min_length=1, max_length=200)
    jenis: EvacuationJenis | None = None
    lintang: float | None = Field(default=None, ge=-90.0, le=90.0)
    bujur: float | None = Field(default=None, ge=-180.0, le=180.0)
    lokasi_perkiraan: bool | None = None
    desa_kode: str | None = Field(default=None, max_length=64)
    alamat: str | None = Field(default=None, max_length=500)
    kapasitas: int | None = Field(default=None, ge=0)
    sumber: str | None = Field(default=None, min_length=1, max_length=300)
    sumber_url: str | None = Field(default=None, max_length=500)
    lisensi: str | None = Field(default=None, min_length=1, max_length=120)


class NearbyQuery(BaseModel):
    lat: float
    lon: float
    radius_km: float
    radius_label: str = RADIUS_LABEL


class NearbyAnalysisResponse(BaseModel):
    query: NearbyQuery
    krb_source: str = KRB_SOURCE
    in_coverage_area: bool
    villages: list[VillageNearby] = Field(default_factory=list)
    evacuation_points: list[EvacuationPointNearby] = Field(default_factory=list)
