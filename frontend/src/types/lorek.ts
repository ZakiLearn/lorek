export type EventType = 'earthquake' | 'volcano';

export interface DisasterEvent {
  id: string;
  type: EventType;
  title: string;
  lat: number;
  lon: number;
  occurred_at: string; // ISO string or WIB formatted
  in_coverage_area: boolean;
  // Earthquake specific
  magnitude?: number;
  depth_km?: number;
  region?: string;
  // Volcano specific
  status_level?: string; // Verbatim from MAGMA (e.g., "Level III (Siaga)")
  radius_rekomendasi_km?: number | null;
}

export interface EventsResponse {
  source: string;
  updated_at: string;
  is_stale: boolean;
  events: DisasterEvent[];
}

export interface Village {
  id: string;
  name: string;
  kecamatan: string;
  kabupaten: string;
  provinsi: string;
  centroid_lat: number;
  centroid_lon: number;
  distance_km?: number;
}

export interface EvacuationPoint {
  id: string;
  name: string;
  type: string; // e.g., "Gedung Pengungsian", "Titik Kumpul"
  lat: number;
  lon: number;
  address?: string;
  source: string;
  lokasi_perkiraan: boolean;
  distance_km?: number;
}

export interface NearbyAnalysisResponse {
  center_lat: number;
  center_lon: number;
  radius_km: number;
  is_official_radius: boolean;
  in_coverage_area: boolean;
  villages: Village[];
  evacuation_points: EvacuationPoint[];
}

export interface AuthToken {
  access_token: string;
  token_type: string;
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

export interface EvacuationPointCreate {
  nama: string;
  jenis: EvacuationJenis;
  lintang: number;
  bujur: number;
  lokasi_perkiraan?: boolean;
  alamat?: string | null;
  kapasitas?: number | null;
  sumber: string;
  sumber_url?: string | null;
  lisensi?: string;
}

export type EvacuationPointUpdate = Partial<EvacuationPointCreate>;


