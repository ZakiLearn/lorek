import type {
  AuthToken,
  EvacuationPoint,
  EventsResponse,
  NearbyAnalysisResponse,
} from '../types/lorek';
import { localService } from './localService';

const DATA_SOURCE = import.meta.env.VITE_DATA_SOURCE ?? 'local';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  async getEvents(signal?: AbortSignal): Promise<EventsResponse> {
    if (DATA_SOURCE === 'local') {
      return localService.getEvents();
    }
    return fetchJson<EventsResponse>('/api/v1/events', { signal });
  },

  async getNearbyAnalysis(
    params: {
      lat: number;
      lon: number;
      radius_km: number;
      is_official_radius?: boolean;
      in_coverage_area?: boolean;
    },
    signal?: AbortSignal
  ): Promise<NearbyAnalysisResponse> {
    if (DATA_SOURCE === 'local') {
      return localService.getNearbyAnalysis(params);
    }
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lon: String(params.lon),
      radius_km: String(params.radius_km),
    });
    return fetchJson<NearbyAnalysisResponse>(`/api/v1/analysis/nearby?${qs}`, {
      signal,
    });
  },

  async getEvacuationPoints(signal?: AbortSignal): Promise<EvacuationPoint[]> {
    if (DATA_SOURCE === 'local') {
      return localService.getEvacuationPoints();
    }
    return fetchJson<EvacuationPoint[]>('/api/v1/evacuation-points', { signal });
  },

  async login(email: string, password: string): Promise<AuthToken> {
    if (DATA_SOURCE === 'local') {
      return localService.login(email, password);
    }
    const body = new URLSearchParams({ username: email, password });
    return fetchJson<AuthToken>('/api/v1/auth/jwt/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
  },
};

