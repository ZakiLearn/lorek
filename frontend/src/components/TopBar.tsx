import { Moon, RefreshCw, ShieldAlert, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { applyTheme, getInitialTheme, type ThemeMode } from '../utils/theme';

interface TopBarProps {
  updatedAt?: string;
  isStale?: boolean;
  isLoading?: boolean;
  onRefresh: () => void;
}

function formatWib(iso?: string): string {
  if (!iso) return '-';
  try {
    return (
      new Date(iso).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB'
    );
  } catch {
    return iso;
  }
}

export function TopBar({
  updatedAt,
  isStale,
  isLoading,
  onRefresh,
}: TopBarProps) {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  return (
    <header
      style={{
        background: 'var(--bg-surface)',
        borderBottom: '1px solid var(--border-default)',
        padding: '10px 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span
          style={{
            fontSize: '15px',
            fontWeight: 600,
            letterSpacing: '-0.01em',
            color: 'var(--text-primary)',
          }}
        >
          LOREK
        </span>
        <span
          className="topbar-subtitle"
          style={{
            fontSize: '12px',
            color: 'var(--text-secondary)',
            borderLeft: '1px solid var(--border-default)',
            paddingLeft: '10px',
          }}
        >
          Lokasi &amp; Rekomendasi Evakuasi Kebencanaan
        </span>
      </div>

      <div className="topbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {isStale && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              padding: '4px 10px',
              borderRadius: '6px',
              background: '#FFFBEB',
              color: '#92400E',
              border: '1px solid #F59E0B',
            }}
          >
            <ShieldAlert size={14} />
            Data tersimpan per {formatWib(updatedAt)}, bukan data terkini
          </span>
        )}

        <span
          className="tabular-nums topbar-updated"
          style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            whiteSpace: 'nowrap',
          }}
        >
          Pembaruan: {formatWib(updatedAt)}
        </span>

        <div className="topbar-btn-group" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          <button
            type="button"
            className="topbar-refresh-btn"
            onClick={onRefresh}
            disabled={isLoading}
            aria-label="Muat ulang data kejadian"
            title="Muat Ulang"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 10px',
              minHeight: '32px',
              fontSize: '12px',
              fontWeight: 500,
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
              borderRadius: '6px',
              cursor: isLoading ? 'wait' : 'pointer',
            }}
          >
            <RefreshCw size={14} />
            <span className="topbar-refresh-text">Muat Ulang</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'light' ? 'Aktifkan mode gelap' : 'Aktifkan mode terang'
            }
            title={theme === 'light' ? 'Mode Gelap' : 'Mode Terang'}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '32px',
              height: '32px',
              background: 'var(--bg-surface)',
              color: 'var(--text-primary)',
              border: '1px solid var(--border-strong)',
              borderRadius: '6px',
              cursor: 'pointer',
            }}
          >
            {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>

          <Link
            to={
              typeof window !== 'undefined' &&
              localStorage.getItem('lorek_admin_token')
                ? '/admin'
                : '/admin/login'
            }
            style={{
              fontSize: '12px',
              fontWeight: 500,
              color: 'var(--accent-primary)',
              textDecoration: 'none',
              padding: '6px 8px',
            }}
          >
            Admin
          </Link>
        </div>
      </div>
    </header>
  );
}

