import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../api/client';
import type { NearbyAnalysisResponse } from '../types/lorek';

interface NearbyParams {
  lat: number;
  lon: number;
  radius_km: number;
  is_official_radius?: boolean;
  in_coverage_area?: boolean;
}

export function useNearbyAnalysis(params: NearbyParams | null) {
  const [data, setData] = useState<NearbyAnalysisResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const runFetch = useCallback(async (target: NearbyParams) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setIsLoading(true);
    setError(null);
    try {
      const res = await apiClient.getNearbyAnalysis(target, controller.signal);
      setData(res);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError((err as Error).message || 'Gagal menganalisis wilayah sekitar.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!params) {
      setData(null);
      return;
    }
    runFetch(params);
    return () => controllerRef.current?.abort();
  }, [
    params?.lat,
    params?.lon,
    params?.radius_km,
    params?.is_official_radius,
    params?.in_coverage_area,
    runFetch,
  ]);

  return {
    data,
    isLoading,
    error,
    refetch: () => {
      if (params) runFetch(params);
    },
  };
}

