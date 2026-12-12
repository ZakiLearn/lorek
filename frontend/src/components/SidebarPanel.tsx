import { useState } from 'react';
import type {
  DisasterEvent,
  EvacuationPoint,
  NearbyAnalysisResponse,
  Village,
  VonaNotice,
} from '../types/lorek';

interface SidebarPanelProps {
  events: DisasterEvent[];
  vonas: VonaNotice[];
  selectedEvent: DisasterEvent | null;
  onSelectEvent: (ev: DisasterEvent) => void;
  radiusKm: number;
  onChangeRadius: (km: number) => void;
  analysis: NearbyAnalysisResponse | null;
  isAnalysisLoading: boolean;
  selectedVillage: Village | null;
  onSelectVillage: (v: Village | null) => void;
}

const USER_RADII = [5, 10, 15, 20];

function getStatusBadgeStyle(status?: string) {
  const s = (status ?? '').toLowerCase();
  if (s.includes('awas') || s.includes('iv')) {
    return {
      color: 'var(--status-awas-text)',
      background: 'var(--status-awas-bg)',
      border: '1px solid var(--status-awas-border)',
    };
  }
  if (s.includes('siaga') || s.includes('iii')) {
    return {
      color: 'var(--status-siaga-text)',
      background: 'var(--status-siaga-bg)',
      border: '1px solid var(--status-siaga-border)',
    };
  }
  if (s.includes('waspada') || s.includes('ii')) {
    return {
      color: 'var(--status-waspada-text)',
      background: 'var(--status-waspada-bg)',
      border: '1px solid var(--status-waspada-border)',
    };
  }
  return {
    color: 'var(--status-normal-text)',
    background: 'var(--status-normal-bg)',
    border: '1px solid var(--status-normal-border)',
  };
}

function exportVillagesCsv(villages: Village[], radiusKm: number) {
  const headers = [
    'Kode Desa',
    'Nama Desa',
    'Kecamatan',
    'Kabupaten',
    'Provinsi',
    'Jarak (km)',
    'Status KRB',
  ];
  const rows = villages.map((v) => [
    v.kode,
    v.nama,
    v.kecamatan,
    v.kabupaten,
    v.provinsi,
    String(v.distance_km),
    v.krb_label,
  ]);
  const csv = [headers, ...rows]
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `desa-sekitar-${radiusKm}km.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function SidebarPanel({
  events,
  vonas,
  selectedEvent,
  onSelectEvent,
  radiusKm,
  onChangeRadius,
  analysis,
  isAnalysisLoading,
  selectedVillage,
  onSelectVillage,
}: SidebarPanelProps) {
  const [activeTab, setActiveTab] = useState<'villages' | 'evac'>('villages');
  const [filterType, setFilterType] = useState<
    'all' | 'earthquake' | 'volcano' | 'ground_movement'
  >('all');

  const filteredEvents = events.filter((ev) =>
    filterType === 'all' ? true : ev.type === filterType
  );

  return (
    <aside className="sidebar-panel" aria-label="Panel Kejadian dan Analisis">
      {/* Daftar Kejadian */}
      <div className="sidebar-section">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '8px',
          }}
        >
          <span className="section-title">Kejadian Terbaru ({filteredEvents.length})</span>
          <select
            aria-label="Filter jenis kejadian"
            value={filterType}
            onChange={(e) =>
              setFilterType(
                e.target.value as 'all' | 'earthquake' | 'volcano' | 'ground_movement'
              )
            }
            style={{
              fontSize: '11px',
              padding: '3px 6px',
              borderRadius: '4px',
              border: '1px solid var(--border-default)',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            <option value="all">Semua</option>
            <option value="earthquake">Gempa</option>
            <option value="volcano">Gunung Api</option>
            <option value="ground_movement">Gerakan Tanah</option>
          </select>
        </div>

        <div className="event-list">
          {filteredEvents.map((ev) => {
            const isSelected = selectedEvent?.id === ev.id;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => onSelectEvent(ev)}
                className={`event-card ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="event-card-header">
                  <span className="event-title">{ev.title}</span>
                  {ev.type === 'volcano' && ev.status_resmi && (
                    <span
                      className="status-badge"
                      style={getStatusBadgeStyle(ev.status_resmi)}
                    >
                      {ev.status_resmi}
                    </span>
                  )}
                  {ev.type === 'earthquake' && ev.magnitudo != null && (
                    <span className="mag-badge">M {ev.magnitudo}</span>
                  )}
                </div>

                <div className="event-meta">
                  <span>{ev.occurred_at}</span>
                  {ev.berpotensi_tsunami && (
                    <span style={{ color: '#b91c1c', fontWeight: 600 }}>
                      Berpotensi Tsunami
                    </span>
                  )}
                  {!ev.in_coverage_area && (
                    <span style={{ color: 'var(--text-muted)' }}>
                      Luar Jateng/DIY
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {vonas.length > 0 && (
          <div style={{ marginTop: '10px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            <strong>VONA Terbaru:</strong> {vonas[0].volcano_name} ({vonas[0].cu_code}) —{' '}
            {vonas[0].issued_utc}
          </div>
        )}
      </div>

      {/* Detail Kejadian & Kontrol Radius */}
      {selectedEvent && (
        <div className="sidebar-section">
          <div className="section-title" style={{ marginBottom: '6px' }}>
            Detail &amp; Radius Analisis
          </div>

          {selectedEvent.type === 'volcano' && (
            <div style={{ fontSize: '12px', marginBottom: '10px', lineHeight: 1.45 }}>
              {selectedEvent.tanggal_laporan && (
                <div style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                  Laporan: {selectedEvent.tanggal_laporan}
                </div>
              )}
              {selectedEvent.rekomendasi_resmi && (
                <p style={{ margin: '4px 0', color: 'var(--text-primary)' }}>
                  <strong>Rekomendasi PVMBG:</strong> {selectedEvent.rekomendasi_resmi}
                </p>
              )}
              {selectedEvent.catatan_sektoral && (
                <p style={{ margin: '4px 0', color: 'var(--text-secondary)', fontSize: '11px' }}>
                  <strong>Catatan Sektoral:</strong> {selectedEvent.catatan_sektoral}
                </p>
              )}
            </div>
          )}

          {selectedEvent.type === 'ground_movement' && selectedEvent.deskripsi && (
            <p style={{ fontSize: '12px', margin: '0 0 8px', color: 'var(--text-secondary)' }}>
              {selectedEvent.deskripsi}
            </p>
          )}

          {selectedEvent.lintang == null || selectedEvent.bujur == null ? (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Koordinat tidak tersedia untuk analisis radius spasial.
            </p>
          ) : (
            <>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                {USER_RADII.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => onChangeRadius(km)}
                    className={`radius-btn ${radiusKm === km ? 'is-active' : ''}`}
                  >
                    {km} km
                  </button>
                ))}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {analysis?.query.radius_label ??
                  'Radius analisis pengguna, bukan radius rekomendasi resmi PVMBG'}
              </div>
            </>
          )}
        </div>
      )}

      {/* Hasil Analisis Desa & Titik Evakuasi */}
      {selectedEvent && selectedEvent.lintang != null && (
        <div className="sidebar-section" style={{ flex: 1, minHeight: 0 }}>
          <div style={{ display: 'flex', gap: '6px', marginBottom: '10px' }}>
            <button
              type="button"
              onClick={() => setActiveTab('villages')}
              className={`tab-btn ${activeTab === 'villages' ? 'is-active' : ''}`}
            >
              Desa ({analysis?.villages.length ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('evac')}
              className={`tab-btn ${activeTab === 'evac' ? 'is-active' : ''}`}
            >
              Titik Evakuasi ({analysis?.evacuation_points.length ?? 0})
            </button>
          </div>

          {isAnalysisLoading ? (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Menganalisis wilayah sekitar...
            </p>
          ) : !analysis ? null : activeTab === 'villages' ? (
            <div>
              {analysis.villages.length > 0 && (
                <div style={{ marginBottom: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    {analysis.krb_source}
                  </span>
                  <button
                    type="button"
                    onClick={() => exportVillagesCsv(analysis.villages, radiusKm)}
                    style={{
                      fontSize: '11px',
                      padding: '4px 8px',
                      borderRadius: '4px',
                      border: '1px solid var(--border-strong)',
                      background: 'var(--bg-surface)',
                      cursor: 'pointer',
                    }}
                  >
                    Ekspor CSV
                  </button>
                </div>
              )}

              {analysis.villages.length === 0 ? (
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {analysis.in_coverage_area
                    ? 'Tidak ada desa dalam radius ini.'
                    : 'Kejadian di luar cakupan data desa Jateng & DIY.'}
                </p>
              ) : (
                <div className="result-list">
                  {analysis.villages.map((v) => (
                    <button
                      key={v.kode}
                      type="button"
                      onClick={() => onSelectVillage(v)}
                      className={`result-item ${
                        selectedVillage?.kode === v.kode ? 'is-selected' : ''
                      }`}
                    >
                      <div style={{ fontWeight: 600, fontSize: '12px' }}>
                        {v.nama} ({v.distance_km} km)
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                        {v.kecamatan}, {v.kabupaten}, {v.provinsi}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        {v.krb_label}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="result-list">
              {analysis.evacuation_points.length === 0 ? (
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Tidak ada titik evakuasi dalam radius ini.
                </p>
              ) : (
                analysis.evacuation_points.map((ep: EvacuationPoint) => (
                  <div key={ep.id} className="result-item">
                    <div style={{ fontWeight: 600, fontSize: '12px' }}>
                      {ep.nama} ({ep.distance_km} km)
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {ep.jenis} &middot; {ep.krb_label}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Sumber: {ep.sumber}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
