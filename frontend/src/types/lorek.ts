export type EventType = 'earthquake' | 'volcano' | 'ground_movement';

export interface EarthquakeEvent {
  id: string;
  terjadi_pada: string;
  lintang: number;
  bujur: number;
  magnitudo?: number | null;
  kedalaman_km?: number | null;
  intensitas?: string | null;
  berpotensi_tsunami: boolean;
  wilayah_teks?: string | null;
  in_coverage_area: boolean;
  sumber: string;
  diterbitkan_pada?: string | null;
}

export interface VolcanoStatus {
  id: string;
  code: string;
  nama_gunung: string;
  lintang: number;
  bujur: number;
  ga_status: number;
  status_resmi: string;
  rekomendasi_resmi?: string | null;
  tanggal_laporan?: string | null;
  catatan_sektoral?: string | null;
  in_coverage_area: boolean;
  diperbarui_pada?: string | null;
  sumber: string;
}

export interface GroundMovementEvent {
  id: string;
  judul: string;
  terjadi_pada: string;
  lintang?: number | null;
  bujur?: number | null;
  provinsi?: string | null;
  kabupaten_kota?: string | null;
  kecamatan?: string | null;
  kelurahan?: string | null;
  deskripsi?: string | null;
  rekomendasi?: string | null;
  in_coverage_area: boolean;
  sumber: string;
}

export interface VonaNotice {
  uuid: string;
  noticenumber: string;
  volcano_code: string;
  volcano_name: string;
  lintang?: number | null;
  bujur?: number | null;
  cu_code: string;
  issued_utc: string;
  description?: string | null;
  sumber: string;
}

export interface EventsResponse {
  source: string;
  disclaimer: string;
  fetched_at: string;
  is_stale: boolean;
  earthquakes: EarthquakeEvent[];
  volcanoes: VolcanoStatus[];
  ground_movements: GroundMovementEvent[];
  vonas: VonaNotice[];
}

export interface DisasterEvent {
  id: string;
  type: EventType;
  title: string;
  lintang: number | null;
  bujur: number | null;
  occurred_at: string;
  in_coverage_area: boolean;
  // Earthquake
  magnitudo?: number | null;
  kedalaman_km?: number | null;
  wilayah_teks?: string | null;
  berpotensi_tsunami?: boolean;
  // Volcano
  ga_status?: number;
  status_resmi?: string;
  rekomendasi_resmi?: string | null;
  tanggal_laporan?: string | null;
  catatan_sektoral?: string | null;
  // Ground movement
  provinsi?: string | null;
  kabupaten_kota?: string | null;
  deskripsi?: string | null;
  rekomendasi?: string | null;
}

export interface Village {
  kode: string;
  nama: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  centroid_lat: number;
  centroid_lon: number;
  distance_km: number;
  krb_level?: number | null;
  krb_gunung?: string | null;
  krb_label: string;
}

export type EvacuationJenis = 'gedung_pengungsian' | 'titik_kumpul' | 'lainnya';

export interface AdminEvacuationPoint {
  id: string;
  nama: string;
  jenis: EvacuationJenis;
  lintang: number;
  bujur: number;
  lokasi_perkiraan: boolean;
  alamat?: string | null;
  kapasitas?: number | null;
  sumber: string;
  sumber_url?: string | null;
  lisensi: string;
  krb_level?: number | null;
  krb_gunung?: string | null;
  krb_label: string;
  desa_kode?: string | null;
  updated_at?: string | null;
}

export interface EvacuationPoint extends AdminEvacuationPoint {
  distance_km: number;
}

export interface NearbyQuery {
  lat: number;
  lon: number;
  radius_km: number;
  radius_label: string;
}

export interface NearbyAnalysisResponse {
  query: NearbyQuery;
  krb_source: string;
  in_coverage_area: boolean;
  villages: Village[];
  evacuation_points: EvacuationPoint[];
}

export interface AuthToken {
  access_token: string;
  token_type: string;
}

export interface EvacuationPointCreate {
  nama: string;
  jenis: EvacuationJenis;
  lintang: number;
  bujur: number;
  lokasi_perkiraan?: boolean;
  desa_kode?: string | null;
  alamat?: string | null;
  kapasitas?: number | null;
  sumber: string;
  sumber_url?: string | null;
  lisensi?: string;
}

export type EvacuationPointUpdate = Partial<EvacuationPointCreate>;
