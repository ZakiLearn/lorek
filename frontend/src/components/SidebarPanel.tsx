import { useState } from 'react';
import type {
  DisasterEvent,
  EvacuationPoint,
  NearbyAnalysisResponse,
  Village,
} from '../types/lorek';

interface SidebarPanelProps {
  events: DisasterEvent[];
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

export function SidebarPanel({
  events,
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

  const officialRadius = selectedEvent?.radius_rekomendasi_km ?? null;
  const isOfficial = officialRadius !== null && radiusKm === officialRadius;

  const villages: Village[] = analysis?.villages ?? [];
  const evacPoints: EvacuationPoint[] = analysis?.evacuation_points ?? [];

  return (
    <aside className="sidebar-panel" aria-label="Panel informasi kejadian dan analisis">
      {/* Daftar Kejadian */}
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid var(--border-default)',
          maxHeight: '38%',
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            fontSize: '11px',
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.04em',
            color: 'var(--text-muted)',
            marginBottom: '8px',
          }}
        >
          Kejadian Terkini ({events.length})
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {events.map((ev) => {
            const isSelected = selectedEvent?.id === ev.id;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => {
                  onSelectVillage(null);
                  onSelectEvent(ev);
                }}
                style={{
                  textAlign: 'left',
                  padding: '10px 12px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-default)',
                  borderLeft: isSelected
                    ? '3px solid var(--accent-primary)'
                    : '1px solid var(--border-default)',
                  background: isSelected ? '#EFF6FF' : 'var(--bg-surface)',
                  cursor: 'pointer',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <span
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                    }}
                  >
                    {ev.title}
                  </span>
                  {ev.type === 'volcano' && ev.status_level && (
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 500,
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        whiteSpace: 'nowrap',
                        ...getStatusBadgeStyle(ev.status_level),
                      }}
                    >
                      {ev.status_level}
                    </span>
                  )}
                  {ev.type === 'earthquake' && ev.magnitude !== undefined && (
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        color: 'var(--status-awas-text)',
                        background: 'var(--status-awas-bg)',
                        border: '1px solid var(--status-awas-border)',
                      }}
                    >
                      M {ev.magnitude.toFixed(1)}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    fontSize: '12px',
                    color: 'var(--text-secondary)',
                    marginTop: '4px',
                  }}
                >
                  {ev.type === 'earthquake'
                    ? `${ev.region ?? ''} · Kedalaman ${ev.depth_km ?? '-'} km`
                    : `Koordinat: ${ev.lat.toFixed(3)}, ${ev.lon.toFixed(3)}`}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Panel Analisis Sekitar */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
        }}
      >
        {!selectedEvent ? (
          <div
            style={{
              margin: '16px',
              padding: '20px',
              border: '1px dashed var(--border-strong)',
              borderRadius: '8px',
              textAlign: 'center',
              fontSize: '13px',
              color: 'var(--text-secondary)',
            }}
          >
            Pilih kejadian di peta atau daftar untuk melihat desa dan titik
            evakuasi di sekitarnya.
          </div>
        ) : (
          <>
            {/* Kontrol Radius */}
            <div
              style={{
                padding: '12px 16px',
                borderBottom: '1px solid var(--border-default)',
                background: 'var(--bg-subtle)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '6px',
                }}
              >
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    color: 'var(--text-muted)',
                  }}
                >
                  Radius Analisis
                </span>
                <span
                  style={{
                    fontSize: '11px',
                    color: isOfficial ? '#C2410C' : 'var(--text-secondary)',
                    fontWeight: 500,
                  }}
                >
                  {isOfficial
                    ? 'Radius rekomendasi resmi PVMBG'
                    : 'Radius analisis pengguna, bukan rekomendasi resmi'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {officialRadius !== null && (
                  <button
                    type="button"
                    onClick={() => onChangeRadius(officialRadius)}
                    className="tabular-nums"
                    style={{
                      padding: '5px 10px',
                      fontSize: '12px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      cursor: 'pointer',
                      border:
                        radiusKm === officialRadius
                          ? '1px solid #C2410C'
                          : '1px solid var(--border-strong)',
                      background:
                        radiusKm === officialRadius
                          ? '#FFEDD5'
                          : 'var(--bg-surface)',
                      color:
                        radiusKm === officialRadius
                          ? '#C2410C'
                          : 'var(--text-primary)',
                    }}
                  >
                    {officialRadius} km (Resmi)
                  </button>
                )}
                {USER_RADII.map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => onChangeRadius(km)}
                    className="tabular-nums"
                    style={{
                      padding: '5px 10px',
                      fontSize: '12px',
                      fontWeight: 500,
                      borderRadius: '6px',
                      cursor: 'pointer',
                      border:
                        radiusKm === km && !isOfficial
                          ? '1px solid var(--accent-primary)'
                          : '1px solid var(--border-strong)',
                      background:
                        radiusKm === km && !isOfficial
                          ? '#EFF6FF'
                          : 'var(--bg-surface)',
                      color:
                        radiusKm === km && !isOfficial
                          ? 'var(--accent-primary)'
                          : 'var(--text-primary)',
                    }}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            </div>

            {!selectedEvent.in_coverage_area ? (
              <div
                style={{
                  margin: '16px',
                  padding: '16px',
                  border: '1px dashed var(--border-strong)',
                  borderRadius: '8px',
                  fontSize: '13px',
                  color: 'var(--text-secondary)',
                }}
              >
                Data desa belum tersedia untuk wilayah ini (cakupan desa saat
                ini mencakup Jawa Tengah &amp; DI Yogyakarta).
              </div>
            ) : (
              <>
                {/* Tab Desa / Titik Evakuasi */}
                <div
                  style={{
                    display: 'flex',
                    borderBottom: '1px solid var(--border-default)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTab('villages')}
                    style={{
                      flex: 1,
                      padding: '10px',
                      fontSize: '12px',
                      fontWeight: 600,
                      border: 'none',
                      borderBottom:
                        activeTab === 'villages'
                          ? '2px solid var(--accent-primary)'
                          : '2px solid transparent',
                      background: 'var(--bg-surface)',
                      color:
                        activeTab === 'villages'
                          ? 'var(--accent-primary)'
                          : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    Daftar Desa ({villages.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('evac')}
                    style={{
                      flex: 1,
                      padding: '10px',
                      fontSize: '12px',
                      fontWeight: 600,
                      border: 'none',
                      borderBottom:
                        activeTab === 'evac'
                          ? '2px solid var(--accent-evac)'
                          : '2px solid transparent',
                      background: 'var(--bg-surface)',
                      color:
                        activeTab === 'evac'
                          ? 'var(--accent-evac)'
                          : 'var(--text-secondary)',
                      cursor: 'pointer',
                    }}
                  >
                    Titik Evakuasi ({evacPoints.length})
                  </button>
                </div>

                <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px' }}>
                  {selectedVillage && (
                    <div
                      style={{
                        marginBottom: '10px',
                        padding: '8px 10px',
                        borderRadius: '6px',
                        background: '#EFF6FF',
                        border: '1px solid #BFDBFE',
                        fontSize: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <span>
                        Titik evakuasi dari: <strong>{selectedVillage.name}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectVillage(null)}
                        style={{
                          fontSize: '11px',
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--accent-primary)',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
                        Reset ke Kejadian
                      </button>
                    </div>
                  )}

                  {isAnalysisLoading ? (
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      Memuat analisis wilayah...
                    </div>
                  ) : activeTab === 'villages' ? (
                    villages.length === 0 ? (
                      <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                        Tidak ada desa dalam radius {radiusKm} km.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {villages.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              onSelectVillage(v);
                              setActiveTab('evac');
                            }}
                            style={{
                              textAlign: 'left',
                              padding: '10px 12px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-default)',
                              background: 'var(--bg-surface)',
                              cursor: 'pointer',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: '13px', fontWeight: 500 }}>
                                {v.name}
                              </div>
                              <div
                                style={{
                                  fontSize: '12px',
                                  color: 'var(--text-secondary)',
                                }}
                              >
                                Kec. {v.kecamatan}, {v.kabupaten}
                              </div>
                            </div>
                            <span
                              className="tabular-nums"
                              style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                color: 'var(--accent-primary)',
                              }}
                            >
                              {v.distance_km} km
                            </span>
                          </button>
                        ))}
                      </div>
                    )
                  ) : evacPoints.length === 0 ? (
                    <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                      Belum ada titik evakuasi tercatat di sekitar lokasi ini.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {evacPoints.map((ev) => (
                        <div
                          key={ev.id}
                          style={{
                            padding: '10px 12px',
                            borderRadius: '6px',
                            border: '1px solid var(--border-default)',
                            background: 'var(--bg-surface)',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'flex-start',
                              gap: '8px',
                            }}
                          >
                            <span style={{ fontSize: '13px', fontWeight: 600 }}>
                              {ev.name}
                            </span>
                            <span
                              className="tabular-nums"
                              style={{
                                fontSize: '12px',
                                fontWeight: 600,
                                color: 'var(--accent-evac)',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {ev.distance_km} km
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: '12px',
                              color: 'var(--text-secondary)',
                              marginTop: '2px',
                            }}
                          >
                            {ev.type} &middot; {ev.source}
                          </div>
                          {ev.lokasi_perkiraan && (
                            <span
                              style={{
                                display: 'inline-block',
                                marginTop: '6px',
                                fontSize: '11px',
                                padding: '2px 8px',
                                borderRadius: '9999px',
                                background: '#FEF3C7',
                                color: '#92400E',
                                border: '1px solid #FDE68A',
                              }}
                            >
                              Perkiraan lokasi, dari nama tempat
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

