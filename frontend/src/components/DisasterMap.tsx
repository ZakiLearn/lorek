import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type {
  DisasterEvent,
  EvacuationPoint,
  Village,
} from '../types/lorek';

interface DisasterMapProps {
  events: DisasterEvent[];
  selectedEvent: DisasterEvent | null;
  selectedVillage?: Village | null;
  selectedEvacPoint?: EvacuationPoint | null;
  villages: Village[];
  evacuationPoints: EvacuationPoint[];
  radiusKm: number;
  onSelectEvent: (ev: DisasterEvent) => void;
  onSelectVillage?: (v: Village) => void;
  onSelectEvacPoint?: (ep: EvacuationPoint) => void;
}

const PVMBG_WMS_URL =
  'https://vsi.esdm.go.id/data/api/public/geohazard/map-layer/wms';

const JATENG_DIY_CENTER: [number, number] = [-7.55, 110.25];
const JATENG_DIY_ZOOM = 9;
const INDONESIA_CENTER: [number, number] = [-2.5, 117.5];
const INDONESIA_ZOOM = 5;

function getVolcanoColor(status?: string): string {
  if (!status) return '#B45309';
  const lower = status.toLowerCase();
  if (lower.includes('awas') || lower.includes('iv')) return '#B91C1C';
  if (lower.includes('siaga') || lower.includes('iii')) return '#C2410C';
  if (lower.includes('waspada') || lower.includes('ii')) return '#B45309';
  return '#15803D';
}

function createVolcanoIcon(color: string, isSelected: boolean): L.DivIcon {
  const ring = isSelected
    ? '<circle cx="14" cy="14" r="13" fill="none" stroke="#1D4ED8" stroke-width="2.5"/>'
    : '';
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<svg width="28" height="28" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
      ${ring}
      <polygon points="14,5 23,22 5,22" fill="${color}" stroke="#FFFFFF" stroke-width="1.5"/>
    </svg>`,
  });
}

function createEvacIcon(isSelected = false): L.DivIcon {
  const ring = isSelected
    ? '<circle cx="13" cy="13" r="12" fill="none" stroke="#1D4ED8" stroke-width="2.5"/>'
    : '';
  return L.divIcon({
    className: '',
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    html: `<svg width="26" height="26" viewBox="0 0 26 26" xmlns="http://www.w3.org/2000/svg">
      ${ring}
      <rect x="5" y="5" width="16" height="16" rx="4" fill="#0F766E" stroke="#FFFFFF" stroke-width="1.5"/>
      <path d="M13 9v8M9 13h8" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
  });
}

export function DisasterMap({
  events,
  selectedEvent,
  selectedVillage,
  selectedEvacPoint,
  villages,
  evacuationPoints,
  radiusKm,
  onSelectEvent,
  onSelectVillage,
  onSelectEvacPoint,
}: DisasterMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [showKrbWms, setShowKrbWms] = useState(false);
  const [showRekWms, setShowRekWms] = useState(false);
  const [layerMenuOpen, setLayerMenuOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth > 768
  );
  const wmsLayersRef = useRef<{
    krb: L.TileLayer.WMS | null;
    rek: L.TileLayer.WMS | null;
  }>({ krb: null, rek: null });
  const layersRef = useRef<{
    radius: L.LayerGroup;
    villages: L.LayerGroup;
    evac: L.LayerGroup;
    events: L.LayerGroup;
  } | null>(null);

  // Init map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: JATENG_DIY_CENTER,
      zoom: JATENG_DIY_ZOOM,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const radiusPane = map.createPane('radiusPane');
    radiusPane.style.zIndex = '410';
    radiusPane.style.pointerEvents = 'none';

    const villagesPane = map.createPane('villagesPane');
    villagesPane.style.zIndex = '420';

    const evacPane = map.createPane('evacPane');
    evacPane.style.zIndex = '430';

    const eventsPane = map.createPane('eventsPane');
    eventsPane.style.zIndex = '440';

    layersRef.current = {
      radius: L.layerGroup().addTo(map),
      villages: L.layerGroup().addTo(map),
      evac: L.layerGroup().addTo(map),
      events: L.layerGroup().addTo(map),
    };

    mapRef.current = map;

    const handleResize = () => map.invalidateSize();
    window.addEventListener('resize', handleResize);
    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Render events
  useEffect(() => {
    const groups = layersRef.current;
    if (!groups) return;
    groups.events.clearLayers();

    events.forEach((ev) => {
      if (ev.lintang == null || ev.bujur == null) return;
      const isSelected = selectedEvent?.id === ev.id;
      if (ev.type === 'earthquake') {
        const marker = L.circleMarker([ev.lintang, ev.bujur], {
          pane: 'eventsPane',
          radius: isSelected ? 10 : 8,
          fillColor: '#B91C1C',
          color: isSelected ? '#1D4ED8' : '#FFFFFF',
          weight: isSelected ? 3 : 2,
          fillOpacity: 0.9,
        });
        marker.bindTooltip(`${ev.title}`, { direction: 'top' });
        marker.on('click', () => onSelectEvent(ev));
        marker.addTo(groups.events);
      } else if (ev.type === 'volcano') {
        const color = getVolcanoColor(ev.status_resmi);
        const marker = L.marker([ev.lintang, ev.bujur], {
          pane: 'eventsPane',
          icon: createVolcanoIcon(color, isSelected),
        });
        marker.bindTooltip(`${ev.title} (${ev.status_resmi ?? '-'})`, {
          direction: 'top',
        });
        marker.on('click', () => onSelectEvent(ev));
        marker.addTo(groups.events);
      } else {
        const marker = L.circleMarker([ev.lintang, ev.bujur], {
          pane: 'eventsPane',
          radius: isSelected ? 9 : 7,
          fillColor: '#7C3AED',
          color: isSelected ? '#1D4ED8' : '#FFFFFF',
          weight: isSelected ? 3 : 2,
          fillOpacity: 0.9,
        });
        marker.bindTooltip(`${ev.title}`, { direction: 'top' });
        marker.on('click', () => onSelectEvent(ev));
        marker.addTo(groups.events);
      }
    });
  }, [events, selectedEvent, onSelectEvent]);

  // Render radius + villages + evac points
  useEffect(() => {
    const groups = layersRef.current;
    const map = mapRef.current;
    if (!groups || !map) return;

    groups.radius.clearLayers();
    groups.villages.clearLayers();
    groups.evac.clearLayers();

    if (
      selectedEvent &&
      selectedEvent.lintang != null &&
      selectedEvent.bujur != null
    ) {
      map.setView(
        [selectedEvent.lintang, selectedEvent.bujur],
        Math.max(map.getZoom(), 10),
        { animate: true }
      );
      L.circle([selectedEvent.lintang, selectedEvent.bujur], {
        pane: 'radiusPane',
        radius: radiusKm * 1000,
        color: '#1D4ED8',
        weight: 2,
        dashArray: '6 6',
        fillColor: '#1D4ED8',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(groups.radius);
    }

    villages.forEach((v) => {
      const isSelected = selectedVillage?.kode === v.kode;
      const marker = L.circleMarker([v.centroid_lat, v.centroid_lon], {
        pane: 'villagesPane',
        radius: isSelected ? 8 : 5,
        fillColor: isSelected ? '#F59E0B' : '#1D4ED8',
        color: '#FFFFFF',
        weight: isSelected ? 2.5 : 1.5,
        fillOpacity: 0.9,
      });
      marker.bindTooltip(
        `${v.nama}, ${v.kecamatan} (${v.distance_km ?? '-'} km)`,
        { direction: 'top' }
      );
      if (onSelectVillage) {
        marker.on('click', () => onSelectVillage(v));
      }
      marker.addTo(groups.villages);
      if (isSelected) {
        marker.openTooltip();
      }
    });

    evacuationPoints.forEach((ev) => {
      const isSelected = selectedEvacPoint?.id === ev.id;
      const marker = L.marker([ev.lintang, ev.bujur], {
        pane: 'evacPane',
        icon: createEvacIcon(isSelected),
      });
      marker.bindTooltip(
        `${ev.nama} (${ev.jenis}) | ${ev.distance_km ?? '-'} km`,
        { direction: 'top' }
      );
      if (onSelectEvacPoint) {
        marker.on('click', () => onSelectEvacPoint(ev));
      }
      marker.addTo(groups.evac);
      if (isSelected) {
        marker.openTooltip();
      }
    });

    // Dashed straight-line distance connectors (Haversine visual, not road routing)
    if (
      selectedEvent &&
      selectedEvent.lintang != null &&
      selectedEvent.bujur != null &&
      selectedVillage
    ) {
      L.polyline(
        [
          [selectedEvent.lintang, selectedEvent.bujur],
          [selectedVillage.centroid_lat, selectedVillage.centroid_lon],
        ],
        {
          pane: 'radiusPane',
          color: '#F59E0B',
          weight: 2.5,
          dashArray: '6 6',
          opacity: 0.9,
        }
      )
        .bindTooltip(
          `${selectedVillage.distance_km ?? '-'} km (jarak garis lurus)`,
          { sticky: true }
        )
        .addTo(groups.radius);
    }

    if (selectedEvacPoint) {
      const origin: [number, number] | null = selectedVillage
        ? [selectedVillage.centroid_lat, selectedVillage.centroid_lon]
        : selectedEvent &&
            selectedEvent.lintang != null &&
            selectedEvent.bujur != null
          ? [selectedEvent.lintang, selectedEvent.bujur]
          : null;

      if (origin) {
        L.polyline(
          [origin, [selectedEvacPoint.lintang, selectedEvacPoint.bujur]],
          {
            pane: 'radiusPane',
            color: '#0F766E',
            weight: 2.5,
            dashArray: '6 6',
            opacity: 0.95,
          }
        )
          .bindTooltip(
            `${selectedEvacPoint.distance_km ?? '-'} km (jarak garis lurus)`,
            { sticky: true }
          )
          .addTo(groups.radius);
      }
    }
  }, [
    selectedEvent,
    selectedVillage,
    selectedEvacPoint,
    villages,
    evacuationPoints,
    radiusKm,
    onSelectVillage,
    onSelectEvacPoint,
  ]);

  // Auto-focus map when user clicks a village card
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedVillage) return;
    map.flyTo(
      [selectedVillage.centroid_lat, selectedVillage.centroid_lon],
      Math.max(map.getZoom(), 13),
      { animate: true, duration: 0.6 }
    );
  }, [selectedVillage]);

  // Auto-focus map when user clicks an evacuation point card
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedEvacPoint) return;
    map.flyTo(
      [selectedEvacPoint.lintang, selectedEvacPoint.bujur],
      Math.max(map.getZoom(), 14),
      { animate: true, duration: 0.6 }
    );
  }, [selectedEvacPoint]);

  // Toggle PVMBG WMS Layers (default OFF)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (showKrbWms) {
      if (!wmsLayersRef.current.krb) {
        wmsLayersRef.current.krb = L.tileLayer.wms(PVMBG_WMS_URL, {
          layers: 'pmbgi:KRB_GA_2023_KSP',
          format: 'image/png',
          transparent: true,
          version: '1.1.1',
          tiled: true,
          opacity: 0.65,
          attribution: 'PVMBG, Badan Geologi',
        } as L.WMSOptions);
      }
      wmsLayersRef.current.krb.addTo(map);
    } else if (wmsLayersRef.current.krb) {
      map.removeLayer(wmsLayersRef.current.krb);
    }

    if (showRekWms) {
      if (!wmsLayersRef.current.rek) {
        wmsLayersRef.current.rek = L.tileLayer.wms(PVMBG_WMS_URL, {
          layers: 'pmbgi:ga_rek',
          format: 'image/png',
          transparent: true,
          version: '1.1.1',
          tiled: true,
          opacity: 0.65,
          attribution: 'PVMBG, Badan Geologi',
        } as L.WMSOptions);
      }
      wmsLayersRef.current.rek.addTo(map);
    } else if (wmsLayersRef.current.rek) {
      map.removeLayer(wmsLayersRef.current.rek);
    }
  }, [showKrbWms, showRekWms]);

  const flyTo = (center: [number, number], zoom: number) => {
    mapRef.current?.setView(center, zoom, { animate: true });
  };

  return (
    <div className="map-container-wrap">
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%', minHeight: '320px' }}
        aria-label="Peta interaktif kejadian kebencanaan dan titik evakuasi"
      />

      {/* Kontrol Reset View & Toggle Layer WMS PVMBG */}
      <div
        style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          zIndex: 500,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            type="button"
            onClick={() => flyTo(JATENG_DIY_CENTER, JATENG_DIY_ZOOM)}
            style={{
              padding: '6px 10px',
              fontSize: '12px',
              fontWeight: 500,
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
              borderRadius: '6px',
              boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
              cursor: 'pointer',
            }}
          >
            Jateng &amp; DIY
          </button>
          <button
            type="button"
            onClick={() => flyTo(INDONESIA_CENTER, INDONESIA_ZOOM)}
            style={{
              padding: '6px 10px',
              fontSize: '12px',
              fontWeight: 500,
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
              borderRadius: '6px',
              boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
              cursor: 'pointer',
            }}
          >
            Se-Indonesia
          </button>
        </div>

        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: '8px',
            padding: '6px 10px',
            fontSize: '11px',
            color: 'var(--text-primary)',
            boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          <button
            type="button"
            onClick={() => setLayerMenuOpen((prev) => !prev)}
            style={{
              background: 'none',
              border: 'none',
              padding: 0,
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--text-secondary)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '6px',
            }}
          >
            <span>Layer PVMBG</span>
            <span>{layerMenuOpen ? '▴' : '▾'}</span>
          </button>
          {layerMenuOpen && (
            <>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showKrbWms}
                  onChange={(e) => setShowKrbWms(e.target.checked)}
                />
                <span>KRB Gunungapi (WMS)</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showRekWms}
                  onChange={(e) => setShowRekWms(e.target.checked)}
                />
                <span>Zona Rekomendasi (WMS)</span>
              </label>
            </>
          )}
        </div>
      </div>

      {/* Legenda Ringkas */}
      <div
        style={{
          position: 'absolute',
          bottom: '10px',
          left: '10px',
          zIndex: 500,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-default)',
          borderRadius: '8px',
          padding: '5px 10px',
          fontSize: '10.5px',
          color: 'var(--text-secondary)',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <span>&#9679; Gempa Bumi</span>
        <span>&#9650; Gunung Api</span>
        <span style={{ color: '#1D4ED8' }}>&#9679; Desa</span>
        <span style={{ color: '#0F766E' }}>&#9632; Titik Evakuasi</span>
      </div>
    </div>
  );
}

