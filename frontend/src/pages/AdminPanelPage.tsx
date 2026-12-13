import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
import { AdminShell } from '../components/AdminShell';
import type {
  AdminEvacuationPoint,
  EvacuationJenis,
  EvacuationPointCreate,
} from '../types/lorek';
import { ADMIN_TOKEN_KEY } from './AdminLoginPage';

interface FormState {
  nama: string;
  jenis: EvacuationJenis;
  lintang: string;
  bujur: string;
  alamat: string;
  kapasitas: string;
  sumber: string;
  lisensi: string;
  lokasi_perkiraan: boolean;
}

const EMPTY_FORM: FormState = {
  nama: '',
  jenis: 'gedung_pengungsian',
  lintang: '',
  bujur: '',
  alamat: '',
  kapasitas: '',
  sumber: 'Input Admin BPBD',
  lisensi: 'Input admin',
  lokasi_perkiraan: false,
};

const JENIS_LABEL: Record<EvacuationJenis, string> = {
  gedung_pengungsian: 'Gedung Pengungsian',
  titik_kumpul: 'Titik Kumpul',
  lainnya: 'Lainnya',
};

const MODAL_BACKDROP_STYLE: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  backgroundColor: 'rgba(15, 23, 42, 0.55)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '12px',
  zIndex: 1000,
};

const MODAL_CARD_STYLE: React.CSSProperties = {
  width: '100%',
  maxWidth: '520px',
  backgroundColor: 'var(--bg-dropdown, #ffffff)',
  color: 'var(--text-primary, #111827)',
  border: '1px solid var(--border-color, #e5e7eb)',
  borderRadius: '10px',
  padding: '16px',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
  maxHeight: '85dvh',
  overflowY: 'auto',
};

const INPUT_STYLE: React.CSSProperties = {
  padding: '8px 10px',
  borderRadius: '6px',
  border: '1px solid var(--border-color, #d1d5db)',
  backgroundColor: 'var(--bg-main, #ffffff)',
  color: 'var(--text-primary, #111827)',
  fontSize: '13px',
};

export function AdminPanelPage() {
  const navigate = useNavigate();
  const [token] = useState<string | null>(() =>
    localStorage.getItem(ADMIN_TOKEN_KEY)
  );
  const [points, setPoints] = useState<AdminEvacuationPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add / Edit modal state
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  // Delete confirmation modal state
  const [deleteTarget, setDeleteTarget] = useState<AdminEvacuationPoint | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Detail drawer state
  const [detailPoint, setDetailPoint] = useState<AdminEvacuationPoint | null>(
    null
  );

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [filterJenis, setFilterJenis] = useState<'all' | EvacuationJenis>('all');

  // Sorting & pagination
  const [sortBy, setSortBy] = useState<'nama' | 'jenis' | 'sumber'>('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  const namaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!token) {
      navigate('/admin/login', { replace: true });
    }
  }, [token, navigate]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Close modals/drawer on Escape key
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (deleteTarget && !isDeleting) {
        setDeleteTarget(null);
      } else if (isFormOpen && !isSaving) {
        setIsFormOpen(false);
        setEditingId(null);
        setForm(EMPTY_FORM);
      } else if (detailPoint) {
        setDetailPoint(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteTarget, isDeleting, isFormOpen, isSaving, detailPoint]);

  const loadPoints = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await apiClient.listAdminEvacuationPoints();
      setPoints(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memuat daftar titik evakuasi.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (token) {
      loadPoints();
    }
  }, [token, loadPoints]);

  const filteredPoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = points.filter((pt) => {
      if (filterJenis !== 'all' && pt.jenis !== filterJenis) return false;
      if (!q) return true;
      return (
        pt.nama.toLowerCase().includes(q) ||
        pt.sumber.toLowerCase().includes(q) ||
        (pt.alamat?.toLowerCase().includes(q) ?? false)
      );
    });
    return [...filtered].sort((a, b) => {
      const valA = (
        sortBy === 'jenis' ? JENIS_LABEL[a.jenis] ?? a.jenis : a[sortBy]
      ).toLowerCase();
      const valB = (
        sortBy === 'jenis' ? JENIS_LABEL[b.jenis] ?? b.jenis : b[sortBy]
      ).toLowerCase();
      const cmp = valA.localeCompare(valB, 'id');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [points, searchQuery, filterJenis, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredPoints.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paginatedPoints = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredPoints.slice(start, start + pageSize);
  }, [filteredPoints, currentPage, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, filterJenis, sortBy, sortDir, pageSize]);

  const handleSort = (col: 'nama' | 'jenis' | 'sumber') => {
    if (sortBy === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const allPageSelected =
    paginatedPoints.length > 0 &&
    paginatedPoints.every((pt) => selectedIds.has(pt.id));

  const toggleSelectPage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        paginatedPoints.forEach((pt) => next.delete(pt.id));
      } else {
        paginatedPoints.forEach((pt) => next.add(pt.id));
      }
      return next;
    });
  };

  const handleLogout = () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    navigate('/admin/login');
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setIsFormOpen(true);
    window.setTimeout(() => namaInputRef.current?.focus(), 50);
  };

  const openEditModal = (pt: AdminEvacuationPoint) => {
    setEditingId(pt.id);
    setForm({
      nama: pt.nama,
      jenis: pt.jenis,
      lintang: String(pt.lintang),
      bujur: String(pt.bujur),
      alamat: pt.alamat ?? '',
      kapasitas: pt.kapasitas != null ? String(pt.kapasitas) : '',
      sumber: pt.sumber,
      lisensi: pt.lisensi,
      lokasi_perkiraan: pt.lokasi_perkiraan,
    });
    setIsFormOpen(true);
    window.setTimeout(() => namaInputRef.current?.focus(), 50);
  };

  const closeFormModal = () => {
    if (isSaving) return;
    setIsFormOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setNotice(null);
    setIsSaving(true);

    const payload: EvacuationPointCreate = {
      nama: form.nama.trim(),
      jenis: form.jenis,
      lintang: Number(form.lintang),
      bujur: Number(form.bujur),
      alamat: form.alamat.trim() || null,
      kapasitas: form.kapasitas ? Number(form.kapasitas) : null,
      sumber: form.sumber.trim(),
      lisensi: form.lisensi.trim() || 'Input admin',
      lokasi_perkiraan: form.lokasi_perkiraan,
    };

    try {
      if (editingId) {
        const updated = await apiClient.updateEvacuationPoint(
          token,
          editingId,
          payload
        );
        setPoints((prev) =>
          prev.map((item) => (item.id === editingId ? updated : item))
        );
        setDetailPoint((prev) => (prev?.id === editingId ? updated : prev));
        setNotice(`Titik "${updated.nama}" berhasil diperbarui.`);
      } else {
        const created = await apiClient.createEvacuationPoint(token, payload);
        setPoints((prev) => [created, ...prev]);
        setNotice(`Titik "${created.nama}" berhasil ditambahkan.`);
      }
      setIsFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyimpan titik evakuasi.';
      if (msg.toLowerCase().includes('unauthorized')) {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        navigate('/admin/login', { replace: true });
        return;
      }
      setError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!token || !deleteTarget) return;
    setError(null);
    setNotice(null);
    setIsDeleting(true);
    const target = deleteTarget;
    try {
      await apiClient.deleteEvacuationPoint(token, target.id);
      setPoints((prev) => prev.filter((item) => item.id !== target.id));
      setSelectedIds((prev) => {
        if (!prev.has(target.id)) return prev;
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      setDetailPoint((prev) => (prev?.id === target.id ? null : prev));
      setDeleteTarget(null);
      setNotice(`Titik "${target.nama}" berhasil dihapus.`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghapus titik evakuasi.';
      if (msg.toLowerCase().includes('unauthorized')) {
        localStorage.removeItem(ADMIN_TOKEN_KEY);
        navigate('/admin/login', { replace: true });
        return;
      }
      setError(msg);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (!token || selectedIds.size === 0) return;
    setError(null);
    setNotice(null);
    setIsBulkDeleting(true);
    const ids = Array.from(selectedIds);
    const results = await Promise.allSettled(
      ids.map((id) => apiClient.deleteEvacuationPoint(token, id))
    );

    const deletedIds = new Set<string>();
    const failedMessages: string[] = [];
    let unauthorized = false;

    results.forEach((res, idx) => {
      if (res.status === 'fulfilled') {
        deletedIds.add(ids[idx]);
      } else {
        const msg =
          res.reason instanceof Error
            ? res.reason.message
            : 'Gagal menghapus titik.';
        if (msg.toLowerCase().includes('unauthorized')) {
          unauthorized = true;
        } else {
          failedMessages.push(msg);
        }
      }
    });

    if (deletedIds.size > 0) {
      setPoints((prev) => prev.filter((item) => !deletedIds.has(item.id)));
      setDetailPoint((prev) =>
        prev && deletedIds.has(prev.id) ? null : prev
      );
      setSelectedIds((prev) => {
        const next = new Set(prev);
        deletedIds.forEach((id) => next.delete(id));
        return next;
      });
    }

    setIsBulkDeleting(false);

    if (unauthorized) {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      navigate('/admin/login', { replace: true });
      return;
    }

    if (failedMessages.length > 0) {
      setError(
        `${deletedIds.size} titik terhapus, ${failedMessages.length} gagal: ${failedMessages[0]}`
      );
      setBulkDeleteOpen(false);
      return;
    }

    setBulkDeleteOpen(false);
    setNotice(`${deletedIds.size} titik evakuasi berhasil dihapus.`);
  };

  if (!token) return null;

  return (
    <AdminShell onLogout={handleLogout}>
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        <div
          style={{
            position: 'sticky',
            top: '56px',
            zIndex: 20,
            backgroundColor: 'var(--bg-main, #ffffff)',
            paddingTop: '4px',
            paddingBottom: '14px',
            marginBottom: '16px',
            borderBottom: '1px solid var(--border-color, #e5e7eb)',
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <h1
              style={{
                fontSize: '18px',
                fontWeight: 600,
                lineHeight: 1.4,
                letterSpacing: 'normal',
                margin: 0,
                color: 'var(--text-primary, #111827)',
              }}
            >
              Daftar Titik Evakuasi ({filteredPoints.length}
              {filteredPoints.length !== points.length
                ? ` dari ${points.length}`
                : ''}
              )
            </h1>

            <div
              style={{
                display: 'flex',
                gap: '8px',
                flexWrap: 'wrap',
                alignItems: 'center',
              }}
            >
              <input
                type="search"
                placeholder="Cari nama, alamat, atau sumber..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-strong, #d1d5db)',
                  backgroundColor: 'var(--bg-surface, #ffffff)',
                  color: 'var(--text-primary, #111827)',
                  fontSize: '13px',
                  minWidth: '220px',
                }}
              />
              <select
                value={filterJenis}
                onChange={(e) =>
                  setFilterJenis(e.target.value as 'all' | EvacuationJenis)
                }
                style={{
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: '1px solid var(--border-strong, #d1d5db)',
                  backgroundColor: 'var(--bg-surface, #ffffff)',
                  color: 'var(--text-primary, #111827)',
                  fontSize: '13px',
                }}
              >
                <option value="all">Semua Jenis</option>
                <option value="gedung_pengungsian">Gedung Pengungsian</option>
                <option value="titik_kumpul">Titik Kumpul</option>
                <option value="lainnya">Lainnya</option>
              </select>
              <button
                type="button"
                onClick={openCreateModal}
                style={{
                  padding: '8px 14px',
                  borderRadius: '6px',
                  border: 'none',
                  backgroundColor: 'var(--accent-primary, #1d4ed8)',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                + Tambah Titik
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            style={{
              padding: '10px 12px',
              marginBottom: '16px',
              borderRadius: '6px',
              backgroundColor: 'var(--bg-danger-subtle, #fef2f2)',
              border: '1px solid var(--border-danger-subtle, #fecaca)',
              color: 'var(--text-danger-subtle, #991b1b)',
              fontSize: '13px',
            }}
          >
            {error}
          </div>
        )}

        {notice && (
          <div
            role="status"
            style={{
              padding: '10px 12px',
              marginBottom: '16px',
              borderRadius: '6px',
              backgroundColor: 'var(--bg-success-subtle, #ecfdf5)',
              border: '1px solid var(--border-success-subtle, #a7f3d0)',
              color: 'var(--text-success-subtle, #065f46)',
              fontSize: '13px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-success-subtle, #065f46)',
                cursor: 'pointer',
                fontSize: '14px',
                fontWeight: 600,
              }}
            >
              &times;
            </button>
          </div>
        )}

        <section>

          {isLoading ? (
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              Memuat data...
            </p>
          ) : filteredPoints.length === 0 ? (
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
              {points.length === 0
                ? 'Belum ada titik evakuasi.'
                : 'Tidak ada titik evakuasi yang cocok dengan pencarian.'}
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table
                style={{
                  width: '100%',
                  borderCollapse: 'collapse',
                  fontSize: '13px',
                }}
              >
                <thead>
                  <tr
                    style={{
                      borderBottom: '1px solid var(--border-color, #e5e7eb)',
                      textAlign: 'left',
                    }}
                  >
                    <th
                      onClick={toggleSelectPage}
                      style={{
                        padding: 0,
                        width: '44px',
                        height: '44px',
                        textAlign: 'center',
                        cursor: 'pointer',
                      }}
                      title="Pilih semua di halaman ini"
                    >
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        onChange={toggleSelectPage}
                        onClick={(e) => e.stopPropagation()}
                        aria-label="Pilih semua di halaman ini"
                        style={{
                          width: '16px',
                          height: '16px',
                          cursor: 'pointer',
                          verticalAlign: 'middle',
                        }}
                      />
                    </th>
                    <th
                      onClick={() => handleSort('nama')}
                      style={{ padding: '8px', cursor: 'pointer', userSelect: 'none' }}
                    >
                      Lokasi {sortBy === 'nama' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th
                      onClick={() => handleSort('jenis')}
                      style={{ padding: '8px', cursor: 'pointer', userSelect: 'none' }}
                    >
                      Jenis {sortBy === 'jenis' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                    <th style={{ padding: '8px' }}>Zona KRB</th>
                    <th style={{ padding: '8px', textAlign: 'right' }}>Kapasitas</th>
                    <th style={{ padding: '8px' }}>Koordinat</th>
                    <th
                      onClick={() => handleSort('sumber')}
                      style={{ padding: '8px', cursor: 'pointer', userSelect: 'none' }}
                    >
                      Sumber {sortBy === 'sumber' ? (sortDir === 'asc' ? '↑' : '↓') : ''}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedPoints.map((pt, idx) => (
                    <tr
                      key={pt.id}
                      onClick={() => setDetailPoint(pt)}
                      style={{
                        borderBottom: '1px solid var(--border-color, #f3f4f6)',
                        cursor: 'pointer',
                        backgroundColor:
                          detailPoint?.id === pt.id
                            ? 'var(--bg-active, #f0f9ff)'
                            : selectedIds.has(pt.id)
                              ? 'var(--bg-hover, #eff6ff)'
                              : idx % 2 === 1
                                ? 'var(--bg-surface, #f8fafc)'
                                : 'var(--bg-main, #ffffff)',
                      }}
                    >
                      <td
                        style={{
                          padding: 0,
                          width: '44px',
                          textAlign: 'center',
                          cursor: 'pointer',
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSelectRow(pt.id);
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={selectedIds.has(pt.id)}
                          onChange={() => toggleSelectRow(pt.id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Pilih ${pt.nama}`}
                          style={{
                            width: '16px',
                            height: '16px',
                            cursor: 'pointer',
                            verticalAlign: 'middle',
                          }}
                        />
                      </td>
                      <td style={{ padding: '8px', maxWidth: '240px' }}>
                        <div style={{ fontWeight: 500 }}>{pt.nama}</div>
                        {pt.alamat && (
                          <div
                            style={{
                              fontSize: '12px',
                              color: 'var(--text-muted, #6b7280)',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {pt.alamat}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderRadius: '999px',
                            backgroundColor: 'var(--bg-pill, #f3f4f6)',
                            color: 'var(--text-pill, #374151)',
                            fontSize: '12px',
                          }}
                        >
                          {JENIS_LABEL[pt.jenis] ?? pt.jenis}
                        </span>
                      </td>
                      <td style={{ padding: '8px', whiteSpace: 'nowrap' }}>
                        {pt.krb_level != null ? (
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--bg-krb, #fef3c7)',
                              color: 'var(--text-krb, #92400e)',
                              fontSize: '12px',
                            }}
                          >
                            {pt.krb_label}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted, #9ca3af)' }}>-</span>
                        )}
                      </td>
                      <td
                        style={{
                          padding: '8px',
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {pt.kapasitas != null ? pt.kapasitas.toLocaleString('id-ID') : '-'}
                      </td>
                      <td
                        style={{
                          padding: '8px',
                          fontFamily: 'monospace',
                          fontSize: '12px',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {pt.lintang.toFixed(4)}, {pt.bujur.toFixed(4)}
                      </td>
                      <td
                        style={{
                          padding: '8px',
                          maxWidth: '200px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={pt.sumber}
                      >
                        {pt.sumber}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && filteredPoints.length > 0 && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                marginTop: '14px',
                fontSize: '13px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span>Tampilkan</span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  style={{
                    padding: '4px 8px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-input, #d1d5db)',
                    fontSize: '13px',
                  }}
                >
                  <option value={15}>15</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
                <span>per halaman</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-btn-secondary, #d1d5db)',
                    backgroundColor: 'var(--bg-btn-secondary, #ffffff)',
                    color: 'var(--text-primary, #111827)',
                    cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                    opacity: currentPage <= 1 ? 0.5 : 1,
                  }}
                >
                  Sebelumnya
                </button>
                <span>
                  Halaman {currentPage} dari {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-btn-secondary, #d1d5db)',
                    backgroundColor: 'var(--bg-btn-secondary, #ffffff)',
                    color: 'var(--text-primary, #111827)',
                    cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                    opacity: currentPage >= totalPages ? 0.5 : 1,
                  }}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Floating Bulk Action Bar */}
        {selectedIds.size >= 1 && (
          <div
            style={{
              position: 'fixed',
              bottom: '24px',
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#1e293b',
              color: '#ffffff',
              padding: '10px 16px',
              borderRadius: '10px',
              boxShadow: '0 10px 25px rgba(0, 0, 0, 0.25)',
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              zIndex: 900,
              fontSize: '13px',
            }}
          >
            <span style={{ fontWeight: 500 }}>
              {selectedIds.size} titik dipilih
            </span>
            {selectedIds.size === 1 && (
              <button
                type="button"
                onClick={() => {
                  const singleId = Array.from(selectedIds)[0];
                  const pt = points.find((item) => item.id === singleId);
                  if (pt) openEditModal(pt);
                }}
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  border: '1px solid #64748b',
                  backgroundColor: '#334155',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 500,
                  cursor: 'pointer',
                }}
              >
                Ubah
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (selectedIds.size === 1) {
                  const singleId = Array.from(selectedIds)[0];
                  const pt = points.find((item) => item.id === singleId);
                  if (pt) {
                    setDeleteTarget(pt);
                    return;
                  }
                }
                setBulkDeleteOpen(true);
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: '#dc2626',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              {selectedIds.size === 1 ? 'Hapus' : 'Hapus Terpilih'}
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              style={{
                padding: '6px 10px',
                borderRadius: '6px',
                border: '1px solid #475569',
                backgroundColor: 'transparent',
                color: '#e2e8f0',
                fontSize: '12px',
                cursor: 'pointer',
              }}
            >
              Batal
            </button>
          </div>
        )}

        {/* Modal Konfirmasi Hapus Massal */}
        {bulkDeleteOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-delete-modal-title"
            style={MODAL_BACKDROP_STYLE}
            onClick={() => !isBulkDeleting && setBulkDeleteOpen(false)}
          >
            <div
              style={{ ...MODAL_CARD_STYLE, maxWidth: '400px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2
                id="bulk-delete-modal-title"
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  lineHeight: 1.4,
                  letterSpacing: 'normal',
                  margin: '0 0 8px',
                  color: 'var(--text-primary, #111827)',
                }}
              >
                Konfirmasi Hapus Massal
              </h2>
              <p
                style={{
                  fontSize: '13px',
                  color: 'var(--text-secondary, #374151)',
                  margin: '0 0 18px',
                  lineHeight: 1.5,
                }}
              >
                Apakah Anda yakin ingin menghapus{' '}
                <strong>{selectedIds.size} titik evakuasi</strong> yang dipilih?
                Tindakan ini tidak dapat dibatalkan.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  disabled={isBulkDeleting}
                  onClick={() => setBulkDeleteOpen(false)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-btn-secondary, #d1d5db)',
                    backgroundColor: 'var(--bg-btn-secondary, #ffffff)',
                    color: 'var(--text-primary, #111827)',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isBulkDeleting}
                  onClick={handleBulkDeleteConfirm}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: isBulkDeleting ? 'not-allowed' : 'pointer',
                    opacity: isBulkDeleting ? 0.7 : 1,
                  }}
                >
                  {isBulkDeleting ? 'Menghapus...' : 'Hapus Semua'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Right Slide-Over Detail Drawer */}
        {detailPoint && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-drawer-title"
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.3)',
              display: 'flex',
              justifyContent: 'flex-end',
              zIndex: 950,
            }}
            onClick={() => setDetailPoint(null)}
          >
            <aside
              style={{
                width: '400px',
                maxWidth: '100vw',
                height: '100%',
                backgroundColor: 'var(--bg-dropdown, #ffffff)',
                color: 'var(--text-primary, #111827)',
                borderLeft: '1px solid var(--border-color, #e5e7eb)',
                boxShadow: '-8px 0 24px rgba(0, 0, 0, 0.18)',
                display: 'flex',
                flexDirection: 'column',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                style={{
                  padding: '18px 20px',
                  borderBottom: '1px solid var(--border-color, #e5e7eb)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '12px',
                }}
              >
                <div>
                  <h2
                    id="detail-drawer-title"
                    style={{
                      fontSize: '16px',
                      fontWeight: 600,
                      lineHeight: 1.4,
                      letterSpacing: 'normal',
                      margin: '0 0 8px',
                      color: 'var(--text-primary, #111827)',
                    }}
                  >
                    {detailPoint.nama}
                  </h2>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '2px 8px',
                      borderRadius: '999px',
                      backgroundColor: 'var(--bg-pill, #f3f4f6)',
                      color: 'var(--text-pill, #374151)',
                      fontSize: '12px',
                    }}
                  >
                    {JENIS_LABEL[detailPoint.jenis] ?? detailPoint.jenis}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailPoint(null)}
                  aria-label="Tutup detail"
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '20px',
                    cursor: 'pointer',
                    color: 'var(--text-muted, #6b7280)',
                    lineHeight: 1,
                  }}
                >
                  &times;
                </button>
              </div>

              <div
                style={{
                  padding: '18px 20px',
                  overflowY: 'auto',
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '14px',
                  fontSize: '13px',
                }}
              >
                <div>
                  <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                    Alamat
                  </div>
                  <div>{detailPoint.alamat || '-'}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                      Zona KRB
                    </div>
                    <div>{detailPoint.krb_label || '-'}</div>
                  </div>
                  <div>
                    <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                      Kapasitas
                    </div>
                    <div>
                      {detailPoint.kapasitas != null
                        ? detailPoint.kapasitas.toLocaleString('id-ID')
                        : '-'}
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                    Koordinat
                  </div>
                  <div style={{ fontFamily: 'monospace', fontSize: '12px' }}>
                    {detailPoint.lintang}, {detailPoint.bujur}
                    {detailPoint.lokasi_perkiraan && (
                      <span style={{ color: 'var(--text-krb, #b45309)', fontFamily: 'inherit', marginLeft: '6px' }}>
                        (Lokasi perkiraan)
                      </span>
                    )}
                  </div>
                </div>

                <hr style={{ border: 'none', borderTop: '1px solid var(--border-color, #f3f4f6)', margin: '4px 0' }} />

                <div>
                  <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                    Sumber
                  </div>
                  <div>{detailPoint.sumber}</div>
                </div>

                <div>
                  <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                    URL Sumber
                  </div>
                  {detailPoint.sumber_url ? (
                    <a
                      href={detailPoint.sumber_url}
                      target="_blank"
                      rel="noreferrer"
                      style={{ color: 'var(--accent-primary, #1d4ed8)', wordBreak: 'break-all' }}
                    >
                      {detailPoint.sumber_url}
                    </a>
                  ) : (
                    <span>-</span>
                  )}
                </div>

                <div>
                  <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                    Lisensi
                  </div>
                  <div>{detailPoint.lisensi || '-'}</div>
                </div>

                <div>
                  <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                    Kode Desa
                  </div>
                  <div>{detailPoint.desa_kode || '-'}</div>
                </div>

                <div>
                  <div style={{ color: 'var(--text-muted, #6b7280)', fontSize: '12px', marginBottom: '2px' }}>
                    Terakhir Diperbarui
                  </div>
                  <div>
                    {detailPoint.updated_at
                      ? new Date(detailPoint.updated_at).toLocaleString('id-ID')
                      : '-'}
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '14px 20px',
                  borderTop: '1px solid var(--border-color, #e5e7eb)',
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '8px',
                }}
              >
                <button
                  type="button"
                  onClick={() => openEditModal(detailPoint)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-btn-secondary, #d1d5db)',
                    backgroundColor: 'var(--bg-btn-secondary, #ffffff)',
                    color: 'var(--text-primary, #111827)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(detailPoint)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Hapus
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Modal Tambah / Ubah Titik Evakuasi */}
        {isFormOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="form-modal-title"
            style={MODAL_BACKDROP_STYLE}
            onClick={closeFormModal}
          >
            <div style={MODAL_CARD_STYLE} onClick={(e) => e.stopPropagation()}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '16px',
                }}
              >
                <h2
                  id="form-modal-title"
                  style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    lineHeight: 1.4,
                    letterSpacing: 'normal',
                    margin: 0,
                    color: 'var(--text-primary, #111827)',
                  }}
                >
                  {editingId ? 'Ubah Titik Evakuasi' : 'Tambah Titik Evakuasi'}
                </h2>
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={isSaving}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '18px',
                    cursor: 'pointer',
                    color: '#6b7280',
                  }}
                >
                  &times;
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
              >
                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                  <span style={{ fontWeight: 500 }}>Nama Lokasi</span>
                  <input
                    ref={namaInputRef}
                    type="text"
                    required
                    placeholder="Contoh: Balai Desa Umbulharjo"
                    value={form.nama}
                    onChange={(e) => setForm({ ...form, nama: e.target.value })}
                    style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                  <span style={{ fontWeight: 500 }}>Jenis</span>
                  <select
                    value={form.jenis}
                    onChange={(e) =>
                      setForm({ ...form, jenis: e.target.value as EvacuationJenis })
                    }
                    style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
                  >
                    <option value="gedung_pengungsian">Gedung Pengungsian</option>
                    <option value="titik_kumpul">Titik Kumpul</option>
                    <option value="lainnya">Lainnya</option>
                  </select>
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                    <span style={{ fontWeight: 500 }}>Lintang</span>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="-7.5400"
                      value={form.lintang}
                      onChange={(e) => setForm({ ...form, lintang: e.target.value })}
                      style={INPUT_STYLE}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                    <span style={{ fontWeight: 500 }}>Bujur</span>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder="110.4400"
                      value={form.bujur}
                      onChange={(e) => setForm({ ...form, bujur: e.target.value })}
                      style={INPUT_STYLE}
                    />
                  </label>
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                  <span style={{ fontWeight: 500 }}>Alamat (opsional)</span>
                  <input
                    type="text"
                    placeholder="Alamat lengkap"
                    value={form.alamat}
                    onChange={(e) => setForm({ ...form, alamat: e.target.value })}
                    style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
                  />
                </label>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                    <span style={{ fontWeight: 500 }}>Kapasitas (opsional)</span>
                    <input
                      type="number"
                      min="0"
                      placeholder="0"
                      value={form.kapasitas}
                      onChange={(e) => setForm({ ...form, kapasitas: e.target.value })}
                      style={INPUT_STYLE}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '13px' }}>
                    <span style={{ fontWeight: 500 }}>Sumber Data</span>
                    <input
                      type="text"
                      required
                      value={form.sumber}
                      onChange={(e) => setForm({ ...form, sumber: e.target.value })}
                      style={INPUT_STYLE}
                    />
                  </label>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' }}>
                  <input
                    type="checkbox"
                    checked={form.lokasi_perkiraan}
                    onChange={(e) =>
                      setForm({ ...form, lokasi_perkiraan: e.target.checked })
                    }
                  />
                  Lokasi perkiraan
                </label>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '8px',
                    marginTop: '8px',
                  }}
                >
                  <button
                    type="button"
                    onClick={closeFormModal}
                    disabled={isSaving}
                    style={{
                      padding: '8px 14px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-btn-secondary, #d1d5db)',
                      backgroundColor: 'var(--bg-btn-secondary, #ffffff)',
                      color: 'var(--text-primary, #111827)',
                      fontSize: '13px',
                      cursor: 'pointer',
                    }}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: 'var(--accent-primary, #1d4ed8)',
                      color: '#ffffff',
                      fontSize: '13px',
                      fontWeight: 500,
                      cursor: isSaving ? 'not-allowed' : 'pointer',
                      opacity: isSaving ? 0.7 : 1,
                    }}
                  >
                    {isSaving
                      ? 'Menyimpan...'
                      : editingId
                        ? 'Simpan Perubahan'
                        : 'Tambah Titik'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal Konfirmasi Hapus */}
        {deleteTarget && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-modal-title"
            style={MODAL_BACKDROP_STYLE}
            onClick={() => !isDeleting && setDeleteTarget(null)}
          >
            <div
              style={{ ...MODAL_CARD_STYLE, maxWidth: '400px' }}
              onClick={(e) => e.stopPropagation()}
            >
              <h2
                id="delete-modal-title"
                style={{
                  fontSize: '16px',
                  fontWeight: 600,
                  lineHeight: 1.4,
                  letterSpacing: 'normal',
                  margin: '0 0 8px',
                  color: 'var(--text-primary, #111827)',
                }}
              >
                Konfirmasi Hapus
              </h2>
              <p
                style={{
                  fontSize: '13px',
                  color: 'var(--text-secondary, #374151)',
                  margin: '0 0 18px',
                  lineHeight: 1.5,
                }}
              >
                Apakah Anda yakin ingin menghapus titik evakuasi{' '}
                <strong>{deleteTarget.nama}</strong>? Tindakan ini tidak dapat
                dibatalkan.
              </p>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: '1px solid var(--border-btn-secondary, #d1d5db)',
                    backgroundColor: 'var(--bg-btn-secondary, #ffffff)',
                    color: 'var(--text-primary, #111827)',
                    fontSize: '13px',
                    cursor: 'pointer',
                  }}
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: '#dc2626',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: isDeleting ? 'not-allowed' : 'pointer',
                    opacity: isDeleting ? 0.7 : 1,
                  }}
                >
                  {isDeleting ? 'Menghapus...' : 'Hapus'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
