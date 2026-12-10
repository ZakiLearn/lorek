import { STATIC_EVAC_POINTS } from '../data/staticEvacPoints';
import { STATIC_EVENTS } from '../data/staticEvents';
import { STATIC_VILLAGES } from '../data/staticVillages';
import type {
  AuthToken,
  EvacuationPoint,
  EventsResponse,
  NearbyAnalysisResponse,
} from '../types/lorek';
import { haversineKm } from '../utils/haversine';

const EVAC_STORAGE_KEY = 'lorek_local_evac_points_v1';
const TOKEN_STORAGE_KEY = 'lorek_local_auth_token';

function loadEvacPoints(): EvacuationPoint[] {
  try {
    const raw = localStorage.getItem(EVAC_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw) as EvacuationPoint[];
    }
  } catch {
    // ignore storage errors
  }
  return [...STATIC_EVAC_POINTS];
}

function saveEvacPoints(points: EvacuationPoint[]): void {
  try {
    localStorage.setItem(EVAC_STORAGE_KEY, JSON.stringify(points));
  } catch {
    // ignore storage errors
  }
}

export const localService = {
  async getEvents(): Promise<EventsResponse> {
    return {
      source: 'MAGMA Indonesia, PVMBG (Simulasi Lokal)',
      updated_at: new Date().toISOString(),
      is_stale: false,
      events: STATIC_EVENTS,
    };
  },

  async getNearbyAnalysis(params: {
    lat: number;
    lon: number;
    radius_km: number;
    is_official_radius?: boolean;
    in_coverage_area?: boolean;
  }): Promise<NearbyAnalysisResponse> {
    const {
      lat,
      lon,
      radius_km,
      is_official_radius = false,
      in_coverage_area = true,
    } = params;

    const villages = in_coverage_area
      ? STATIC_VILLAGES.map((v) => ({
          ...v,
          distance_km: Number(
            haversineKm(lat, lon, v.centroid_lat, v.centroid_lon).toFixed(2)
          ),
        }))
          .filter((v) => (v.distance_km ?? 0) <= radius_km)
          .sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0))
      : [];

    const allEvac = loadEvacPoints();
    const evacuation_points = in_coverage_area
      ? allEvac
          .map((ev) => ({
            ...ev,
            distance_km: Number(haversineKm(lat, lon, ev.lat, ev.lon).toFixed(2)),
          }))
          .sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0))
          .slice(0, 15)
      : [];

    return {
      center_lat: lat,
      center_lon: lon,
      radius_km,
      is_official_radius,
      in_coverage_area,
      villages,
      evacuation_points,
    };
  },

  async getEvacuationPoints(): Promise<EvacuationPoint[]> {
    return loadEvacPoints();
  },

  async login(email: string, password: string): Promise<AuthToken> {
    if (email === 'admin@lorek.local' && password === 'admin123') {
      const token: AuthToken = {
        access_token: 'local-dev-token',
        token_type: 'bearer',
      };
      localStorage.setItem(TOKEN_STORAGE_KEY, token.access_token);
      return token;
    }
    throw new Error('Email atau kata sandi salah (gunakan admin@lorek.local / admin123).');
  },

  async createEvacuationPoint(
    payload: Omit<EvacuationPoint, 'id'>
  ): Promise<EvacuationPoint> {
    const list = loadEvacPoints();
    const created: EvacuationPoint = {
      ...payload,
      id: `ev-${Date.now()}`,
    };
    saveEvacPoints([created, ...list]);
    return created;
  },

  async updateEvacuationPoint(
    id: string,
    payload: Partial<Omit<EvacuationPoint, 'id'>>
  ): Promise<EvacuationPoint> {
    const list = loadEvacPoints();
    const idx = list.findIndex((item) => item.id === id);
    if (idx === -1) throw new Error('Titik evakuasi tidak ditemukan.');
    const updated = { ...list[idx], ...payload };
    list[idx] = updated;
    saveEvacPoints(list);
    return updated;
  },

  async deleteEvacuationPoint(id: string): Promise<void> {
    const list = loadEvacPoints().filter((item) => item.id !== id);
    saveEvacPoints(list);
  },
};

