import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';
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

export function AdminPanelPage() {
  const navigate = useNavigate();
  const [token] = useState<string | null>(() =>
    localStorage.getItem(ADMIN_TOKEN_KEY)
  );
  const [points, setPoints] = useState<AdminEvacuationPoint[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!token) {
      navigate('/admin/login', { replace: true });
    }
  }, [token, navigate]);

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

  const handleLogout = () => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    navigate('/admin/login');
  };

  const handleEdit = (pt: AdminEvacuationPoint) => {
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
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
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
        await apiClient.updateEvacuationPoint(token, editingId, payload);
      } else {
        await apiClient.createEvacuationPoint(token, payload);
      }
      handleCancelEdit();
      await loadPoints();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan titik evakuasi.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string, nama: string) => {
    if (!token) return;
    if (!window.confirm(`Hapus titik evakuasi "${nama}"?`)) return;
    setError(null);
    try {
      await apiClient.deleteEvacuationPoint(token, id);
      await loadPoints();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menghapus titik evakuasi.'
      );
    }
  };

  if (!token) return null;

  return (
    <div style={{ padding: '24px', maxWidth: '1040px', margin: '0 auto' }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '24px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <Link
            to="/"
            style={{
              fontSize: '13px',
              color: 'var(--accent-primary)',
              fontWeight: 500,
              textDecoration: 'none',
            }}
          >
            &larr; Kembali ke Peta Utama
          </Link>
          <h1 style={{ fontSize: '20px', fontWeight: 600, marginTop: '6px' }}>
            Panel Admin — Titik Evakuasi
          </h1>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          style={{
            padding: '8px 14px',
            borderRadius: '6px',
            border: '1px solid #d1d5db',
            backgroundColor: '#ffffff',
            fontSize: '13px',
            cursor: 'pointer',
          }}
        >
          Keluar
        </button>
      </header>

      {error && (
        <div
          role="alert"
          style={{
            padding: '10px 12px',
            marginBottom: '16px',
            borderRadius: '6px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontSize: '13px',
          }}
        >
          {error}
        </div>
      )}

      <section
        style={{
          padding: '16px',
          borderRadius: '8px',
          border: '1px solid #e5e7eb',
          marginBottom: '24px',
          backgroundColor: '#f9fafb',
        }}
      >
        <h2 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '12px' }}>
          {editingId ? 'Ubah Titik Evakuasi' : 'Tambah Titik Evakuasi'}
        </h2>
        <form
          onSubmit={handleSubmit}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px',
          }}
        >
          <input
            type="text"
            required
            placeholder="Nama lokasi"
            value={form.nama}
            onChange={(e) => setForm({ ...form, nama: e.target.value })}
            style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
          />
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
          <input
            type="number"
            step="any"
            required
            placeholder="Lintang (mis. -7.54)"
            value={form.lintang}
            onChange={(e) => setForm({ ...form, lintang: e.target.value })}
            style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
          />
          <input
            type="number"
            step="any"
            required
            placeholder="Bujur (mis. 110.44)"
            value={form.bujur}
            onChange={(e) => setForm({ ...form, bujur: e.target.value })}
            style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
          />
          <input
            type="text"
            placeholder="Alamat (opsional)"
            value={form.alamat}
            onChange={(e) => setForm({ ...form, alamat: e.target.value })}
            style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
          />
          <input
            type="number"
            min="0"
            placeholder="Kapasitas (opsional)"
            value={form.kapasitas}
            onChange={(e) => setForm({ ...form, kapasitas: e.target.value })}
            style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
          />
          <input
            type="text"
            required
            placeholder="Sumber data"
            value={form.sumber}
            onChange={(e) => setForm({ ...form, sumber: e.target.value })}
            style={{ padding: '8px', borderRadius: '6px', border: '1px solid #d1d5db' }}
          />
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
            }}
          >
            <input
              type="checkbox"
              checked={form.lokasi_perkiraan}
              onChange={(e) =>
                setForm({ ...form, lokasi_perkiraan: e.target.checked })
              }
            />
            Lokasi perkiraan
          </label>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <button
              type="submit"
              disabled={isSaving}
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
              {isSaving
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan'
                  : 'Tambah Titik'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                style={{
                  padding: '8px 12px',
                  borderRadius: '6px',
                  border: '1px solid #d1d5db',
                  backgroundColor: '#ffffff',
                  fontSize: '13px',
                  cursor: 'pointer',
                }}
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h2 style={{ fontSize: '15px', fontWeight: 600, marginBottom: '12px' }}>
          Daftar Titik Evakuasi ({points.length})
        </h2>
        {isLoading ? (
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Memuat data...
          </p>
        ) : points.length === 0 ? (
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
            Belum ada titik evakuasi.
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
                    borderBottom: '1px solid #e5e7eb',
                    textAlign: 'left',
                  }}
                >
                  <th style={{ padding: '8px' }}>Nama</th>
                  <th style={{ padding: '8px' }}>Jenis</th>
                  <th style={{ padding: '8px' }}>Koordinat</th>
                  <th style={{ padding: '8px' }}>Sumber</th>
                  <th style={{ padding: '8px' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {points.map((pt) => (
                  <tr
                    key={pt.id}
                    style={{ borderBottom: '1px solid #f3f4f6' }}
                  >
                    <td style={{ padding: '8px', fontWeight: 500 }}>{pt.nama}</td>
                    <td style={{ padding: '8px' }}>{pt.jenis}</td>
                    <td style={{ padding: '8px' }}>
                      {pt.lintang.toFixed(4)}, {pt.bujur.toFixed(4)}
                    </td>
                    <td style={{ padding: '8px' }}>{pt.sumber}</td>
                    <td style={{ padding: '8px', display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => handleEdit(pt)}
                        style={{
                          padding: '4px 8px',
                          borderRadius: '4px',
                          border: '1px solid #d1d5db',
                          backgroundColor: '#ffffff',
                          cursor: 'pointer',
                          fontSize: '12px',
                        }}
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(pt.id, pt.nama)}
                        style={{
                          padding: '4px 8px',
                          borderRadius: '4px',
                          border: '1px solid #fecaca',
                          backgroundColor: '#fef2f2',
                          color: '#991b1b',
                          cursor: 'pointer',
                          fontSize: '12px',
                        }}
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

