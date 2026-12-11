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
import type { DisasterEvent, Village } from './types/lorek';

function DashboardPage() {
  const { data: eventsData, isLoading: eventsLoading, refetch } = useEvents();
  const [selectedEvent, setSelectedEvent] = useState<DisasterEvent | null>(null);
  const [selectedVillage, setSelectedVillage] = useState<Village | null>(null);
  const [radiusKm, setRadiusKm] = useState<number>(10);

  const handleSelectEvent = (ev: DisasterEvent) => {
    setSelectedEvent(ev);
    setSelectedVillage(null);
    if (ev.radius_rekomendasi_km) {
      setRadiusKm(ev.radius_rekomendasi_km);
    } else {
      setRadiusKm(10);
    }
  };

  const analysisParams = useMemo(() => {
    if (!selectedEvent) return null;
    const centerLat = selectedVillage
      ? selectedVillage.centroid_lat
      : selectedEvent.lat;
    const centerLon = selectedVillage
      ? selectedVillage.centroid_lon
      : selectedEvent.lon;
    return {
      lat: centerLat,
      lon: centerLon,
      radius_km: radiusKm,
      is_official_radius:
        selectedEvent.radius_rekomendasi_km !== null &&
        selectedEvent.radius_rekomendasi_km === radiusKm,
      in_coverage_area: selectedEvent.in_coverage_area,
    };
  }, [selectedEvent, selectedVillage, radiusKm]);

  const { data: analysis, isLoading: analysisLoading } =
    useNearbyAnalysis(analysisParams);

  const isOfficialRadius =
    selectedEvent?.radius_rekomendasi_km !== null &&
    selectedEvent?.radius_rekomendasi_km === radiusKm;

  return (
    <div className="app-shell">
      <TopBar
        updatedAt={eventsData?.updated_at}
        isStale={eventsData?.is_stale}
        isLoading={eventsLoading}
        onRefresh={refetch}
      />

      <main className="main-workspace">
        <DisasterMap
          events={eventsData?.events ?? []}
          selectedEvent={selectedEvent}
          villages={analysis?.villages ?? []}
          evacuationPoints={analysis?.evacuation_points ?? []}
          radiusKm={radiusKm}
          isOfficialRadius={Boolean(isOfficialRadius)}
          onSelectEvent={handleSelectEvent}
          onSelectVillage={setSelectedVillage}
        />

        <SidebarPanel
          events={eventsData?.events ?? []}
          selectedEvent={selectedEvent}
          onSelectEvent={handleSelectEvent}
          radiusKm={radiusKm}
          onChangeRadius={setRadiusKm}
          analysis={analysis}
          isAnalysisLoading={analysisLoading}
          selectedVillage={selectedVillage}
          onSelectVillage={setSelectedVillage}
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

