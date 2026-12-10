import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import type { EventsResponse } from '../types/lorek';

export function useEvents() {
  const [data, setData] = useState<EventsResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchEvents = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.getEvents(signal);
      setData(res);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError((err as Error).message || 'Gagal memuat data kejadian.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchEvents(controller.signal);
    return () => controller.abort();
  }, [fetchEvents]);

  return {
    data,
    isLoading,
    error,
    refetch: () => fetchEvents(),
  };
}

