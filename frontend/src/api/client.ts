import type {
  AdminEvacuationPoint,
  AuthToken,
  EvacuationPoint,
  EvacuationPointCreate,
  EvacuationPointUpdate,
  EventsResponse,
  NearbyAnalysisResponse,
} from '../types/lorek';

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
    return fetchJson<EvacuationPoint[]>('/api/v1/evacuation-points', { signal });
  },

  async login(email: string, password: string): Promise<AuthToken> {
    const body = new URLSearchParams({ username: email, password });
    return fetchJson<AuthToken>('/api/v1/auth/jwt/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
  },

  async listAdminEvacuationPoints(
    signal?: AbortSignal
  ): Promise<AdminEvacuationPoint[]> {
    return fetchJson<AdminEvacuationPoint[]>('/api/v1/evacuation-points', {
      signal,
    });
  },

  async createEvacuationPoint(
    token: string,
    payload: EvacuationPointCreate
  ): Promise<AdminEvacuationPoint> {
    return fetchJson<AdminEvacuationPoint>('/api/v1/admin/evacuation-points', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
  },

  async updateEvacuationPoint(
    token: string,
    id: string,
    payload: EvacuationPointUpdate
  ): Promise<AdminEvacuationPoint> {
    return fetchJson<AdminEvacuationPoint>(
      `/api/v1/admin/evacuation-points/${id}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );
  },

  async deleteEvacuationPoint(token: string, id: string): Promise<void> {
    const res = await fetch(`/api/v1/admin/evacuation-points/${id}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(text || `HTTP ${res.status}`);
    }
  },
};

