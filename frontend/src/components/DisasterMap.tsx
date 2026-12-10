import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type {
  DisasterEvent,
  EvacuationPoint,
  Village,
} from '../types/lorek';

interface DisasterMapProps {
  events: DisasterEvent[];
  selectedEvent: DisasterEvent | null;
  villages: Village[];
  evacuationPoints: EvacuationPoint[];
  radiusKm: number;
  isOfficialRadius: boolean;
  onSelectEvent: (ev: DisasterEvent) => void;
  onSelectVillage?: (v: Village) => void;
}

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

function createEvacIcon(): L.DivIcon {
  return L.divIcon({
    className: '',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    html: `<svg width="22" height="22" viewBox="0 0 22 22" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="16" height="16" rx="4" fill="#0F766E" stroke="#FFFFFF" stroke-width="1.5"/>
      <path d="M11 7v8M7 11h8" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
    </svg>`,
  });
}

export function DisasterMap({
  events,
  selectedEvent,
  villages,
  evacuationPoints,
  radiusKm,
  isOfficialRadius,
  onSelectEvent,
  onSelectVillage,
}: DisasterMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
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

    return () => {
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
      const isSelected = selectedEvent?.id === ev.id;
      if (ev.type === 'earthquake') {
        const marker = L.circleMarker([ev.lat, ev.lon], {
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
      } else {
        const color = getVolcanoColor(ev.status_level);
        const marker = L.marker([ev.lat, ev.lon], {
          pane: 'eventsPane',
          icon: createVolcanoIcon(color, isSelected),
        });
        marker.bindTooltip(`${ev.title} (${ev.status_level ?? '-'})`, {
          direction: 'top',
        });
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

    if (selectedEvent) {
      L.circle([selectedEvent.lat, selectedEvent.lon], {
        pane: 'radiusPane',
        radius: radiusKm * 1000,
        color: isOfficialRadius ? '#C2410C' : '#1D4ED8',
        weight: 2,
        dashArray: isOfficialRadius ? undefined : '6 6',
        fillColor: isOfficialRadius ? '#C2410C' : '#1D4ED8',
        fillOpacity: 0.08,
        interactive: false,
      }).addTo(groups.radius);
    }

    villages.forEach((v) => {
      const marker = L.circleMarker([v.centroid_lat, v.centroid_lon], {
        pane: 'villagesPane',
        radius: 5,
        fillColor: '#1D4ED8',
        color: '#FFFFFF',
        weight: 1.5,
        fillOpacity: 0.85,
      });
      marker.bindTooltip(
        `${v.name}, ${v.kecamatan} (${v.distance_km ?? '-'} km)`,
        { direction: 'top' }
      );
      if (onSelectVillage) {
        marker.on('click', () => onSelectVillage(v));
      }
      marker.addTo(groups.villages);
    });

    evacuationPoints.forEach((ev) => {
      const marker = L.marker([ev.lat, ev.lon], {
        pane: 'evacPane',
        icon: createEvacIcon(),
      });
      marker.bindTooltip(
        `${ev.name} (${ev.type}) — ${ev.distance_km ?? '-'} km`,
        { direction: 'top' }
      );
      marker.addTo(groups.evac);
    });
  }, [selectedEvent, villages, evacuationPoints, radiusKm, isOfficialRadius, onSelectVillage]);

  const flyTo = (center: [number, number], zoom: number) => {
    mapRef.current?.setView(center, zoom, { animate: true });
  };

  return (
    <div className="map-container-wrap">
      <div
        ref={containerRef}
        style={{ width: '100%', height: '100%' }}
        aria-label="Peta interaktif kejadian kebencanaan dan titik evakuasi"
      />

      {/* Kontrol Reset View */}
      <div
        style={{
          position: 'absolute',
          top: '12px',
          right: '12px',
          zIndex: 500,
          display: 'flex',
          gap: '6px',
        }}
      >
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

      {/* Legenda Ringkas */}
      <div
        style={{
          position: 'absolute',
          bottom: '16px',
          left: '12px',
          zIndex: 500,
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-default)',
          borderRadius: '8px',
          padding: '8px 12px',
          fontSize: '11px',
          color: 'var(--text-secondary)',
          boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '12px',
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

