import { ExternalLink, Loader2, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  DisasterEvent,
  EvacuationJenis,
  EvacuationPoint,
  EventType,
  NearbyAnalysisResponse,
  Village,
  VonaNotice,
} from '../types/lorek';

interface SidebarPanelProps {
  events: DisasterEvent[];
  vonas: VonaNotice[];
  isEventsLoading?: boolean;
  selectedEvent: DisasterEvent | null;
  onSelectEvent: (ev: DisasterEvent) => void;
  onClearSelection?: () => void;
  radiusKm: number;
  onChangeRadius: (km: number) => void;
  analysis: NearbyAnalysisResponse | null;
  isAnalysisLoading: boolean;
  selectedVillage: Village | null;
  onSelectVillage: (v: Village | null) => void;
  selectedEvacPoint?: EvacuationPoint | null;
  onSelectEvacPoint?: (ep: EvacuationPoint | null) => void;
}

const USER_RADII = [5, 10, 15, 20];

const EVENT_TYPE_OPTIONS: { value: 'all' | EventType; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'earthquake', label: 'Gempa' },
  { value: 'volcano', label: 'Gunung Api' },
  { value: 'ground_movement', label: 'Gerakan Tanah' },
];

const EVAC_TYPE_LABELS: Record<EvacuationJenis, string> = {
  gedung_pengungsian: 'Gedung Pengungsian',
  titik_kumpul: 'Titik Kumpul',
  lainnya: 'Lainnya',
};

function formatEvacJenis(jenis: EvacuationJenis): string {
  return EVAC_TYPE_LABELS[jenis] ?? jenis;
}

function parseNumberedRecommendation(text: string): string[] | null {
  const trimmed = text.trim();
  const parts = trimmed
    .split(/(?=(?:^|\s)\d+\.\s+)/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length < 2 || !parts.every((p) => /^\d+\.\s+/.test(p))) {
    return null;
  }

  return parts.map((p) => p.replace(/^\d+\.\s+/, ''));
}

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
}

function SearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
}: SearchInputProps) {
  return (
    <div className="panel-search-wrap">
      <Search size={14} className="panel-search-icon" aria-hidden="true" />
      <input
        type="search"
        className="panel-search-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
      />
      {value && (
        <button
          type="button"
          className="panel-search-clear"
          onClick={() => onChange('')}
          aria-label="Hapus pencarian"
          title="Hapus pencarian"
        >
          <X size={13} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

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
  isEventsLoading = false,
  selectedEvent,
  onSelectEvent,
  onClearSelection,
  radiusKm,
  onChangeRadius,
  analysis,
  isAnalysisLoading,
  selectedVillage,
  onSelectVillage,
  selectedEvacPoint,
  onSelectEvacPoint,
}: SidebarPanelProps) {
  const [activeTab, setActiveTab] = useState<'villages' | 'evac'>('villages');
  const [filterType, setFilterType] = useState<'all' | EventType>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const [eventQuery, setEventQuery] = useState('');
  const [coverageOnly, setCoverageOnly] = useState(false);

  const [villageQuery, setVillageQuery] = useState('');
  const [villageKrbFilter, setVillageKrbFilter] = useState<string>('all');
  const [evacQuery, setEvacQuery] = useState('');
  const [evacTypeFilter, setEvacTypeFilter] = useState<'all' | EvacuationJenis>(
    'all'
  );

  useEffect(() => {
    setVillageQuery('');
    setVillageKrbFilter('all');
    setEvacQuery('');
    setEvacTypeFilter('all');
  }, [selectedEvent?.id]);

  const scopedEvents = useMemo(
    () =>
      coverageOnly ? events.filter((ev) => ev.in_coverage_area) : events,
    [events, coverageOnly]
  );

  const eventTypeCounts = useMemo(() => {
    const counts: Record<'all' | EventType, number> = {
      all: scopedEvents.length,
      earthquake: 0,
      volcano: 0,
      ground_movement: 0,
    };
    for (const ev of scopedEvents) {
      counts[ev.type] += 1;
    }
    return counts;
  }, [scopedEvents]);

  const filteredEvents = useMemo(() => {
    const q = eventQuery.trim().toLowerCase();
    const severity = (ev: DisasterEvent): number => {
      if (ev.type === 'earthquake') return ev.magnitudo ?? -1;
      if (ev.type === 'volcano') return ev.ga_status ?? -1;
      return -1;
    };
    return scopedEvents
      .filter((ev) => {
        if (filterType !== 'all' && ev.type !== filterType) return false;
        if (!q) return true;
        const haystack = [
          ev.title,
          ev.wilayah_teks,
          ev.status_resmi,
          ev.provinsi,
          ev.kabupaten_kota,
          ev.occurred_at,
          ev.berpotensi_tsunami ? 'tsunami' : '',
          ev.in_coverage_area ? 'jateng diy' : 'luar jateng diy',
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice()
      .sort((a, b) => {
        if (sortBy === 'highest') {
          const diff = severity(b) - severity(a);
          return diff !== 0
            ? diff
            : (b.occurred_at || '').localeCompare(a.occurred_at || '');
        }
        if (sortBy === 'lowest') {
          const sa = severity(a);
          const sb = severity(b);
          if (sa < 0 && sb >= 0) return 1;
          if (sb < 0 && sa >= 0) return -1;
          const diff = sa - sb;
          return diff !== 0
            ? diff
            : (b.occurred_at || '').localeCompare(a.occurred_at || '');
        }
        return (b.occurred_at || '').localeCompare(a.occurred_at || '');
      });
  }, [scopedEvents, filterType, eventQuery, sortBy]);

  const hasActiveEventFilter =
    filterType !== 'all' || coverageOnly || eventQuery.trim() !== '';

  const resetEventFilters = () => {
    setFilterType('all');
    setCoverageOnly(false);
    setEventQuery('');
  };

  const villages = analysis?.villages ?? [];
  const evacuationPoints = analysis?.evacuation_points ?? [];

  const distinctKrbLabels = useMemo(() => {
    const seen = new Set<string>();
    for (const v of villages) {
      if (v.krb_label) seen.add(v.krb_label);
    }
    return Array.from(seen);
  }, [villages]);

  const filteredVillages = useMemo(() => {
    const q = villageQuery.trim().toLowerCase();
    return villages.filter((v) => {
      if (villageKrbFilter !== 'all' && v.krb_label !== villageKrbFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${v.nama} ${v.kecamatan} ${v.kabupaten} ${v.provinsi} ${v.krb_label}`
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [villages, villageQuery, villageKrbFilter]);

  const evacTypeCounts = useMemo(() => {
    const counts: Record<'all' | EvacuationJenis, number> = {
      all: evacuationPoints.length,
      gedung_pengungsian: 0,
      titik_kumpul: 0,
      lainnya: 0,
    };
    for (const ep of evacuationPoints) {
      counts[ep.jenis] = (counts[ep.jenis] ?? 0) + 1;
    }
    return counts;
  }, [evacuationPoints]);

  const filteredEvacPoints = useMemo(() => {
    const q = evacQuery.trim().toLowerCase();
    return evacuationPoints.filter((ep) => {
      if (evacTypeFilter !== 'all' && ep.jenis !== evacTypeFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${ep.nama} ${formatEvacJenis(ep.jenis)} ${ep.alamat ?? ''} ${ep.sumber} ${ep.krb_label}`
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [evacuationPoints, evacQuery, evacTypeFilter]);

  return (
    <aside className="sidebar-panel" aria-label="Panel Kejadian dan Analisis">
      {/* Daftar Kejadian */}
      <div className="sidebar-section">
        <div className="panel-section-header">
          <span className="section-title">
            Kejadian Terbaru{' '}
            <span className="section-count tabular-nums">
              ({filteredEvents.length}
              {hasActiveEventFilter ? `/${events.length}` : ''})
            </span>
          </span>
          <div
            className="scope-segmented"
            role="group"
            aria-label="Filter cakupan wilayah"
          >
            <button
              type="button"
              aria-pressed={!coverageOnly}
              onClick={() => setCoverageOnly(false)}
              className={`scope-segmented-btn ${!coverageOnly ? 'is-active' : ''}`}
            >
              Semua
            </button>
            <button
              type="button"
              aria-pressed={coverageOnly}
              onClick={() => setCoverageOnly(true)}
              className={`scope-segmented-btn ${coverageOnly ? 'is-active' : ''}`}
              title="Tampilkan hanya kejadian dalam cakupan analisis desa Jateng & DIY"
            >
              Jateng &amp; DIY
            </button>
          </div>
        </div>

        <div className="panel-controls-stack">
          <div className="panel-search-sort-row">
            <SearchInput
              value={eventQuery}
              onChange={setEventQuery}
              placeholder="Cari gunung, wilayah, atau status..."
              ariaLabel="Cari kejadian bencana"
            />
            <select
              aria-label="Urutkan kejadian"
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as 'newest' | 'highest' | 'lowest')
              }
              className="panel-sort-select"
            >
              <option value="newest">Terbaru</option>
              <option value="highest">Tertinggi</option>
              <option value="lowest">Terendah</option>
            </select>
          </div>

          <div
            className="filter-chips-grid"
            role="group"
            aria-label="Filter jenis kejadian"
          >
            {EVENT_TYPE_OPTIONS.map((opt) => {
              const isActive = filterType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setFilterType(opt.value)}
                  className={`filter-chip ${isActive ? 'is-active' : ''}`}
                >
                  {opt.label} ({eventTypeCounts[opt.value]})
                </button>
              );
            })}
          </div>
        </div>

        {isEventsLoading && events.length === 0 ? (
          <div className="sidebar-loading-wrap" role="status" aria-live="polite">
            <div className="sidebar-loading-header">
              <Loader2 size={14} className="lorek-spin" aria-hidden="true" />
              <span>Memuat data kejadian dari MAGMA Indonesia...</span>
            </div>
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="panel-empty-state">
            <p className="panel-empty-text">
              Tidak ada kejadian yang cocok dengan pencarian atau filter.
            </p>
            {hasActiveEventFilter && (
              <button
                type="button"
                className="panel-reset-btn"
                onClick={resetEventFilters}
              >
                Reset Filter
              </button>
            )}
          </div>
        ) : (
          <div
            className={`event-list ${selectedEvent ? 'is-compact' : ''}`}
          >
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
        )}

        {vonas.length > 0 && (
          <div style={{ marginTop: '10px', fontSize: '11px', color: 'var(--text-secondary)' }}>
            <strong>VONA Terbaru:</strong> {vonas[0].volcano_name} ({vonas[0].cu_code}) |{' '}
            {vonas[0].issued_utc}
          </div>
        )}
      </div>

      {/* Detail Kejadian & Kontrol Radius */}
      {selectedEvent && (
        <div className="sidebar-section">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '6px',
            }}
          >
            <span className="section-title">Detail &amp; Radius Analisis</span>
            {onClearSelection && (
              <button
                type="button"
                onClick={onClearSelection}
                className="panel-reset-btn"
                aria-label="Tutup detail kejadian dan bersihkan pilihan peta"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '2px 8px',
                  fontSize: '11px',
                }}
              >
                <X size={12} aria-hidden="true" />
                Tutup
              </button>
            )}
          </div>

          {selectedEvent.type === 'volcano' && (() => {
            const rawRec = selectedEvent.rekomendasi_resmi;
            const parsedItems = rawRec
              ? parseNumberedRecommendation(rawRec)
              : null;

            return (
              <div className="volcano-detail-block">
                {selectedEvent.tanggal_laporan && (
                  <div style={{ color: 'var(--text-muted)', fontSize: '12px' }}>
                    Laporan: {selectedEvent.tanggal_laporan}
                  </div>
                )}

                {rawRec && (
                  <div className="recommendation-box">
                    <div className="recommendation-heading">
                      Rekomendasi PVMBG
                    </div>

                    {parsedItems ? (
                      <ol className="recommendation-list">
                        {parsedItems.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ol>
                    ) : (
                      <p className="recommendation-paragraph">{rawRec}</p>
                    )}
                  </div>
                )}

                {selectedEvent.catatan_sektoral && (
                  <div className="sectoral-callout">
                    <strong>Catatan Sektoral:</strong>{' '}
                    {selectedEvent.catatan_sektoral}
                  </div>
                )}
              </div>
            );
          })()}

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
              Desa ({villages.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('evac')}
              className={`tab-btn ${activeTab === 'evac' ? 'is-active' : ''}`}
            >
              Titik Evakuasi ({evacuationPoints.length})
            </button>
          </div>

          {isAnalysisLoading ? (
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Menganalisis wilayah sekitar...
            </p>
          ) : !analysis ? null : activeTab === 'villages' ? (
            <div>
              {villages.length > 0 && (
                <>
                  <div className="panel-controls-stack">
                    <SearchInput
                      value={villageQuery}
                      onChange={setVillageQuery}
                      placeholder="Cari desa, kecamatan, atau kabupaten..."
                      ariaLabel="Cari desa dalam radius"
                    />

                    {distinctKrbLabels.length > 1 && (
                      <div
                        className="filter-chips-row"
                        role="group"
                        aria-label="Filter status KRB desa"
                      >
                        <button
                          type="button"
                          aria-pressed={villageKrbFilter === 'all'}
                          onClick={() => setVillageKrbFilter('all')}
                          className={`filter-chip ${
                            villageKrbFilter === 'all' ? 'is-active' : ''
                          }`}
                        >
                          Semua KRB
                        </button>
                        {distinctKrbLabels.map((label) => (
                          <button
                            key={label}
                            type="button"
                            aria-pressed={villageKrbFilter === label}
                            onClick={() => setVillageKrbFilter(label)}
                            className={`filter-chip ${
                              villageKrbFilter === label ? 'is-active' : ''
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      marginBottom: '8px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      {filteredVillages.length !== villages.length
                        ? `Menampilkan ${filteredVillages.length} dari ${villages.length} desa · `
                        : ''}
                      {analysis.krb_source}
                    </span>
                    <button
                      type="button"
                      onClick={() => exportVillagesCsv(filteredVillages, radiusKm)}
                      disabled={filteredVillages.length === 0}
                      style={{
                        fontSize: '11px',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        border: '1px solid var(--border-strong)',
                        background: 'var(--bg-surface)',
                        cursor:
                          filteredVillages.length === 0 ? 'not-allowed' : 'pointer',
                        opacity: filteredVillages.length === 0 ? 0.5 : 1,
                        flexShrink: 0,
                      }}
                    >
                      Ekspor CSV
                    </button>
                  </div>
                </>
              )}

              {villages.length === 0 ? (
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {analysis.in_coverage_area
                    ? 'Tidak ada desa dalam radius ini.'
                    : 'Kejadian di luar cakupan data desa Jateng & DIY.'}
                </p>
              ) : filteredVillages.length === 0 ? (
                <div className="panel-empty-state">
                  <p className="panel-empty-text">
                    Tidak ada desa yang cocok dengan pencarian atau filter KRB.
                  </p>
                  <button
                    type="button"
                    className="panel-reset-btn"
                    onClick={() => {
                      setVillageQuery('');
                      setVillageKrbFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="result-list">
                  {filteredVillages.map((v) => (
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
            <div>
              {evacuationPoints.length > 0 && (
                <div className="panel-controls-stack">
                  <SearchInput
                    value={evacQuery}
                    onChange={setEvacQuery}
                    placeholder="Cari nama, alamat, atau sumber..."
                    ariaLabel="Cari titik evakuasi"
                  />

                  <div
                    className="filter-chips-row"
                    role="group"
                    aria-label="Filter jenis titik evakuasi"
                  >
                    <button
                      type="button"
                      aria-pressed={evacTypeFilter === 'all'}
                      onClick={() => setEvacTypeFilter('all')}
                      className={`filter-chip ${
                        evacTypeFilter === 'all' ? 'is-active' : ''
                      }`}
                    >
                      Semua ({evacTypeCounts.all})
                    </button>
                    {(
                      ['gedung_pengungsian', 'titik_kumpul', 'lainnya'] as EvacuationJenis[]
                    )
                      .filter((jenis) => evacTypeCounts[jenis] > 0)
                      .map((jenis) => (
                        <button
                          key={jenis}
                          type="button"
                          aria-pressed={evacTypeFilter === jenis}
                          onClick={() => setEvacTypeFilter(jenis)}
                          className={`filter-chip ${
                            evacTypeFilter === jenis ? 'is-active' : ''
                          }`}
                        >
                          {formatEvacJenis(jenis)} ({evacTypeCounts[jenis]})
                        </button>
                      ))}
                  </div>
                </div>
              )}

              {evacuationPoints.length === 0 ? (
                <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  Tidak ada titik evakuasi dalam radius ini.
                </p>
              ) : filteredEvacPoints.length === 0 ? (
                <div className="panel-empty-state">
                  <p className="panel-empty-text">
                    Tidak ada titik evakuasi yang cocok dengan pencarian atau filter.
                  </p>
                  <button
                    type="button"
                    className="panel-reset-btn"
                    onClick={() => {
                      setEvacQuery('');
                      setEvacTypeFilter('all');
                    }}
                  >
                    Reset Filter
                  </button>
                </div>
              ) : (
                <div className="result-list">
                  {filteredEvacPoints.map((ep: EvacuationPoint) => {
                    const isSelected = selectedEvacPoint?.id === ep.id;
                    const osmUrl = `https://www.openstreetmap.org/?mlat=${ep.lintang}&mlon=${ep.bujur}#map=16/${ep.lintang}/${ep.bujur}`;
                    return (
                      <div
                        key={ep.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectEvacPoint?.(ep)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectEvacPoint?.(ep);
                          }
                        }}
                        className={`result-item ${isSelected ? 'is-selected' : ''}`}
                      >
                        <div style={{ fontWeight: 600, fontSize: '12px' }}>
                          {ep.nama} ({ep.distance_km} km)
                        </div>
                        <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                          {formatEvacJenis(ep.jenis)} &middot; {ep.krb_label}
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '8px',
                            marginTop: '4px',
                          }}
                        >
                          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                            Sumber: {ep.sumber}
                          </span>
                          <a
                            href={osmUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="osm-link-btn"
                          >
                            Buka di OSM
                            <ExternalLink size={11} aria-hidden="true" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
