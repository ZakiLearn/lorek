import type {
  AdminEvacuationPoint,
  AuthToken,
  EvacuationPointCreate,
  EvacuationPointUpdate,
  EventsResponse,
  NearbyAnalysisResponse,
} from '../types/lorek';

const CACHE_TTL_MS = 60_000; // 60 detik (patuh KTK: wajib cache & tanpa polling < 3 detik)
const EVENTS_STORAGE_KEY = 'lorek_events_cache_v1';

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
}

function readSessionCache<T>(key: string): CacheEntry<T> | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry<T>;
    return isFresh(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeSessionCache<T>(key: string, entry: CacheEntry<T>): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

let eventsCache: CacheEntry<EventsResponse> | null = readSessionCache<EventsResponse>(
  EVENTS_STORAGE_KEY
);
let evacPointsCache: CacheEntry<AdminEvacuationPoint[]> | null = null;
const nearbyCache = new Map<string, CacheEntry<NearbyAnalysisResponse>>();

function isFresh<T>(entry: CacheEntry<T> | null | undefined): entry is CacheEntry<T> {
  return Boolean(entry && Date.now() - entry.fetchedAt < CACHE_TTL_MS);
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  async getEvents(signal?: AbortSignal, force = false): Promise<EventsResponse> {
    if (!force && isFresh(eventsCache)) {
      return eventsCache.data;
    }
    const data = await fetchJson<EventsResponse>('/api/v1/events', { signal });
    eventsCache = { data, fetchedAt: Date.now() };
    writeSessionCache(EVENTS_STORAGE_KEY, eventsCache);
    return data;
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
    const key = `${params.lat.toFixed(5)},${params.lon.toFixed(5)},${params.radius_km}`;
    const cached = nearbyCache.get(key);
    if (isFresh(cached)) {
      return cached.data;
    }
    const qs = new URLSearchParams({
      lat: String(params.lat),
      lon: String(params.lon),
      radius_km: String(params.radius_km),
    });
    const data = await fetchJson<NearbyAnalysisResponse>(
      `/api/v1/analysis/nearby?${qs}`,
      { signal }
    );
    nearbyCache.set(key, { data, fetchedAt: Date.now() });
    return data;
  },

  async getEvacuationPoints(
    signal?: AbortSignal
  ): Promise<AdminEvacuationPoint[]> {
    if (isFresh(evacPointsCache)) {
      return evacPointsCache.data;
    }
    const data = await fetchJson<AdminEvacuationPoint[]>(
      '/api/v1/evacuation-points',
      { signal }
    );
    evacPointsCache = { data, fetchedAt: Date.now() };
    return data;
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
    return this.getEvacuationPoints(signal);
  },

  async createEvacuationPoint(
    token: string,
    payload: EvacuationPointCreate
  ): Promise<AdminEvacuationPoint> {
    const created = await fetchJson<AdminEvacuationPoint>(
      '/api/v1/admin/evacuation-points',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );
    if (evacPointsCache) {
      evacPointsCache = {
        data: [created, ...evacPointsCache.data],
        fetchedAt: Date.now(),
      };
    }
    nearbyCache.clear();
    return created;
  },

  async updateEvacuationPoint(
    token: string,
    id: string,
    payload: EvacuationPointUpdate
  ): Promise<AdminEvacuationPoint> {
    const updated = await fetchJson<AdminEvacuationPoint>(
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
    if (evacPointsCache) {
      evacPointsCache = {
        data: evacPointsCache.data.map((item) =>
          item.id === id ? updated : item
        ),
        fetchedAt: Date.now(),
      };
    }
    nearbyCache.clear();
    return updated;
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
    if (evacPointsCache) {
      evacPointsCache = {
        data: evacPointsCache.data.filter((item) => item.id !== id),
        fetchedAt: Date.now(),
      };
    }
    nearbyCache.clear();
  },
};
