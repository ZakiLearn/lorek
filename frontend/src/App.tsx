import { useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ComplianceFooter } from './components/ComplianceFooter';
import { DisasterMap } from './components/DisasterMap';
import { SidebarPanel } from './components/SidebarPanel';
import { TopBar } from './components/TopBar';
import { useEvents } from './hooks/useEvents';
import { useNearbyAnalysis } from './hooks/useNearbyAnalysis';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminPanelPage } from './pages/AdminPanelPage';
import type {
  DisasterEvent,
  EvacuationPoint,
  Village,
} from './types/lorek';

function DashboardPage() {
  const { data: eventsData, isLoading: eventsLoading, refetch } = useEvents();
  const [selectedEvent, setSelectedEvent] = useState<DisasterEvent | null>(null);
  const [selectedVillage, setSelectedVillage] = useState<Village | null>(null);
  const [selectedEvacPoint, setSelectedEvacPoint] =
    useState<EvacuationPoint | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(10);

  const normalizedEvents = useMemo<DisasterEvent[]>(() => {
    if (!eventsData) return [];
    const quakes: DisasterEvent[] = (eventsData.earthquakes ?? []).map((eq) => ({
      id: eq.id,
      type: 'earthquake',
      title: eq.wilayah_teks || `Gempa M${eq.magnitudo ?? '-'}`,
      lintang: eq.lintang,
      bujur: eq.bujur,
      occurred_at: eq.terjadi_pada,
      in_coverage_area: eq.in_coverage_area,
      magnitudo: eq.magnitudo,
      kedalaman_km: eq.kedalaman_km,
      wilayah_teks: eq.wilayah_teks,
      berpotensi_tsunami: eq.berpotensi_tsunami,
    }));
    const volcanoes: DisasterEvent[] = (eventsData.volcanoes ?? []).map((v) => ({
      id: v.id,
      type: 'volcano',
      title: v.nama_gunung,
      lintang: v.lintang,
      bujur: v.bujur,
      occurred_at: v.diperbarui_pada || v.tanggal_laporan || '-',
      in_coverage_area: v.in_coverage_area,
      ga_status: v.ga_status,
      status_resmi: v.status_resmi,
      rekomendasi_resmi: v.rekomendasi_resmi,
      tanggal_laporan: v.tanggal_laporan,
      catatan_sektoral: v.catatan_sektoral,
    }));
    const groundMovements: DisasterEvent[] = (
      eventsData.ground_movements ?? []
    ).map((gm) => ({
      id: gm.id,
      type: 'ground_movement',
      title: gm.judul,
      lintang: gm.lintang ?? null,
      bujur: gm.bujur ?? null,
      occurred_at: gm.terjadi_pada,
      in_coverage_area: gm.in_coverage_area,
      provinsi: gm.provinsi,
      kabupaten_kota: gm.kabupaten_kota,
      deskripsi: gm.deskripsi,
      rekomendasi: gm.rekomendasi,
    }));
    return [...quakes, ...volcanoes, ...groundMovements];
  }, [eventsData]);

  const handleSelectEvent = (ev: DisasterEvent) => {
    if (selectedEvent?.id === ev.id) {
      setSelectedEvent(null);
      setSelectedVillage(null);
      setSelectedEvacPoint(null);
      return;
    }
    setSelectedEvent(ev);
    setSelectedVillage(null);
    setSelectedEvacPoint(null);
    setRadiusKm(10);
  };

  const handleSelectVillage = (v: Village | null) => {
    if (v && selectedVillage?.kode === v.kode) {
      setSelectedVillage(null);
      return;
    }
    setSelectedVillage(v);
  };

  const handleSelectEvacPoint = (ep: EvacuationPoint | null) => {
    if (ep && selectedEvacPoint?.id === ep.id) {
      setSelectedEvacPoint(null);
      return;
    }
    setSelectedEvacPoint(ep);
  };

  const handleClearSelection = () => {
    setSelectedEvent(null);
    setSelectedVillage(null);
    setSelectedEvacPoint(null);
  };

  const eventAnalysisParams = useMemo(() => {
    if (!selectedEvent) return null;
    if (selectedEvent.lintang == null || selectedEvent.bujur == null) return null;
    return {
      lat: selectedEvent.lintang,
      lon: selectedEvent.bujur,
      radius_km: radiusKm,
      in_coverage_area: selectedEvent.in_coverage_area,
    };
  }, [selectedEvent, radiusKm]);

  const villageEvacParams = useMemo(() => {
    if (!selectedEvent || !selectedVillage) return null;
    return {
      lat: selectedVillage.centroid_lat,
      lon: selectedVillage.centroid_lon,
      radius_km: radiusKm,
      in_coverage_area: selectedEvent.in_coverage_area,
    };
  }, [selectedEvent, selectedVillage, radiusKm]);

  const { data: eventAnalysis, isLoading: eventAnalysisLoading } =
    useNearbyAnalysis(eventAnalysisParams);
  const { data: villageAnalysis, isLoading: villageAnalysisLoading } =
    useNearbyAnalysis(villageEvacParams);

  // Keep village list locked to the selected event; only re-rank evacuation points when a village is clicked.
  const analysis = useMemo(() => {
    if (!eventAnalysis) return null;
    if (!selectedVillage || !villageAnalysis) return eventAnalysis;
    return {
      ...eventAnalysis,
      evacuation_points: villageAnalysis.evacuation_points,
    };
  }, [eventAnalysis, selectedVillage, villageAnalysis]);

  const analysisLoading = eventAnalysisLoading || villageAnalysisLoading;

  return (
    <div className="app-shell">
      <TopBar
        updatedAt={eventsData?.fetched_at}
        isStale={eventsData?.is_stale}
        isLoading={eventsLoading}
        onRefresh={refetch}
      />

      <main className="main-workspace">
        <DisasterMap
          events={normalizedEvents}
          selectedEvent={selectedEvent}
          selectedVillage={selectedVillage}
          selectedEvacPoint={selectedEvacPoint}
          villages={analysis?.villages ?? []}
          evacuationPoints={analysis?.evacuation_points ?? []}
          radiusKm={radiusKm}
          onSelectEvent={handleSelectEvent}
          onSelectVillage={handleSelectVillage}
          onSelectEvacPoint={handleSelectEvacPoint}
        />

        <SidebarPanel
          events={normalizedEvents}
          vonas={eventsData?.vonas ?? []}
          isEventsLoading={eventsLoading}
          selectedEvent={selectedEvent}
          onSelectEvent={handleSelectEvent}
          onClearSelection={handleClearSelection}
          radiusKm={radiusKm}
          onChangeRadius={setRadiusKm}
          analysis={analysis}
          isAnalysisLoading={analysisLoading}
          selectedVillage={selectedVillage}
          onSelectVillage={handleSelectVillage}
          selectedEvacPoint={selectedEvacPoint}
          onSelectEvacPoint={handleSelectEvacPoint}
        />
      </main>

      <ComplianceFooter />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<AdminPanelPage />} />
      </Routes>
    </BrowserRouter>
  );
}
