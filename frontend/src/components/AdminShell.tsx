import * as React from 'react';
import { applyTheme, getInitialTheme, type ThemeMode } from '../utils/theme';
import {
  ArrowUpRight,
  ChevronRight,
  ChevronsUpDown,
  LogOut,
  Map,
  MapPin,
  Moon,
  PanelLeft,
  Sun,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const adminShellStyles = `
  .admin-app-shell,
  .admin-app-shell *,
  .admin-app-shell *::before,
  .admin-app-shell *::after {
    box-sizing: border-box;
  }

  .admin-app-shell {
    --bg-main: #ffffff;
    --bg-sidebar: #ffffff;
    --bg-surface: #f4f4f5;
    --bg-hover: rgba(228, 228, 231, 0.6);
    --bg-active: #e4e4e7;
    --bg-dropdown: #ffffff;
    --bg-header: rgba(255, 255, 255, 0.9);
    --bg-logo: #18181b;
    --bg-danger-hover: #fef2f2;

    --bg-input: #ffffff;
    --border-input: #d4d4d8;
    --bg-btn-secondary: #ffffff;
    --border-btn-secondary: #d4d4d8;
    --bg-pill: #f4f4f5;
    --text-pill: #3f3f46;
    --bg-krb: #fef3c7;
    --text-krb: #92400e;
    --bg-danger-subtle: #fef2f2;
    --border-danger-subtle: #fecaca;
    --text-danger-subtle: #991b1b;
    --bg-success-subtle: #ecfdf5;
    --border-success-subtle: #a7f3d0;
    --text-success-subtle: #065f46;

    --text-primary: #18181b;
    --text-secondary: #52525b;
    --text-muted: #71717a;
    --text-danger: #dc2626;
    color-scheme: light;

    --border-color: #e4e4e7;
    --border-active: rgba(212, 212, 216, 0.85);
    --shadow-xs: 0 1px 2px rgba(0, 0, 0, 0.05);
    --shadow-lg: 0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.08);
    --ease-smooth: cubic-bezier(0.32, 0.72, 0, 1);

    display: flex;
    height: 100vh;
    overflow: hidden;
    width: 100%;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    background-color: var(--bg-main);
    color: var(--text-primary);
    -webkit-font-smoothing: antialiased;
  }

  .admin-app-shell[data-theme="dark"] {
    color-scheme: dark;
    --bg-main: #18181b;
    --bg-sidebar: #18181b;
    --bg-surface: rgba(9, 9, 11, 0.55);
    --bg-hover: rgba(39, 39, 42, 0.65);
    --bg-active: #27272a;
    --bg-dropdown: #1f1f23;
    --bg-header: rgba(24, 24, 27, 0.9);
    --bg-logo: #f4f4f5;
    --bg-danger-hover: rgba(127, 29, 29, 0.35);

    --bg-input: #27272a;
    --border-input: #3f3f46;
    --bg-btn-secondary: #27272a;
    --border-btn-secondary: #3f3f46;
    --bg-pill: #27272a;
    --text-pill: #e4e4e7;
    --bg-krb: rgba(217, 119, 6, 0.22);
    --text-krb: #fcd34d;
    --bg-danger-subtle: rgba(220, 38, 38, 0.16);
    --border-danger-subtle: rgba(248, 113, 113, 0.35);
    --text-danger-subtle: #fca5a5;
    --bg-success-subtle: rgba(16, 185, 129, 0.16);
    --border-success-subtle: rgba(52, 211, 153, 0.35);
    --text-success-subtle: #6ee7b7;

    --text-primary: #f4f4f5;
    --text-secondary: #a1a1aa;
    --text-muted: #a1a1aa;
    --text-danger: #f87171;
    color-scheme: dark;

    --border-color: #27272a;
    --border-active: #3f3f46;
    --shadow-xs: 0 1px 2px rgba(0, 0, 0, 0.35);
    --shadow-lg: 0 12px 28px -4px rgba(0, 0, 0, 0.55);
  }

  .admin-app-shell input:not([type="checkbox"]):not([type="radio"]),
  .admin-app-shell select,
  .admin-app-shell textarea {
    background-color: var(--bg-input);
    color: var(--text-primary);
    border-color: var(--border-input);
  }

  .admin-app-shell input::placeholder,
  .admin-app-shell textarea::placeholder {
    color: var(--text-muted);
  }

  .admin-desktop-sidebar {
    display: none;
    flex-shrink: 0;
    border-right: 1px solid var(--border-color);
    transition: width 300ms var(--ease-smooth), border-color 300ms ease;
    overflow: hidden;
  }

  .admin-desktop-sidebar.is-open {
    width: 256px;
  }

  .admin-desktop-sidebar.is-closed {
    width: 0;
    border-right-color: transparent;
  }

  .admin-desktop-sidebar-sticky {
    position: sticky;
    top: 0;
    height: 100vh;
    width: 256px;
  }

  .admin-mobile-drawer-root {
    position: fixed;
    inset: 0;
    z-index: 50;
  }

  .admin-mobile-backdrop {
    position: fixed;
    inset: 0;
    background-color: rgba(0, 0, 0, 0.45);
    backdrop-filter: blur(2px);
  }

  .admin-mobile-drawer-panel {
    position: fixed;
    top: 0;
    bottom: 0;
    left: 0;
    width: 288px;
    max-width: 85vw;
    border-right: 1px solid var(--border-color);
    box-shadow: var(--shadow-lg);
  }

  .admin-sidebar-inner {
    display: flex;
    flex-direction: column;
    height: 100%;
    background-color: var(--bg-sidebar);
  }

  .admin-sidebar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 12px 14px;
    border-bottom: 1px solid var(--border-color);
  }

  .admin-sidebar-logo {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: 8px 10px;
    border-radius: 6px;
  }

  .admin-logo-text {
    display: flex;
    flex-direction: column;
    gap: 3px;
    line-height: 1.2;
  }

  .admin-logo-title {
    font-size: 15px;
    font-weight: 600;
    letter-spacing: -0.01em;
    color: var(--text-primary);
  }

  .admin-logo-desc {
    font-size: 12px;
    color: var(--text-muted);
  }

  .admin-mobile-close-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 8px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .admin-sidebar-nav {
    flex: 1;
    overflow-y: auto;
    padding: 16px 12px 12px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .admin-nav-group-label {
    padding: 0 10px;
    margin-bottom: 6px;
    font-size: 12px;
    font-weight: 500;
    color: var(--text-muted);
  }

  .admin-nav-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .admin-nav-link {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px 10px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-secondary);
    font-size: 14px;
    font-family: inherit;
    text-align: left;
    cursor: pointer;
    transition: background-color 180ms ease, color 180ms ease;
  }

  .admin-nav-link:hover {
    background-color: var(--bg-hover);
    color: var(--text-primary);
  }

  .admin-nav-link.is-active {
    background-color: var(--bg-active);
    color: var(--text-primary);
    font-weight: 500;
    box-shadow: var(--shadow-xs), inset 0 0 0 1px var(--border-active);
  }

  .admin-sidebar-footer {
    border-top: 1px solid var(--border-color);
    padding: 8px;
  }

  .admin-user-menu-root {
    position: relative;
  }

  .admin-user-trigger {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    padding: 8px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--text-primary);
    font-family: inherit;
    text-align: left;
    cursor: pointer;
  }

  .admin-user-trigger:hover,
  .admin-user-trigger.is-open {
    background-color: var(--bg-hover);
  }

  .admin-avatar-box {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    flex-shrink: 0;
    border-radius: 8px;
    background-color: var(--bg-active);
    color: var(--text-primary);
    font-size: 12px;
    font-weight: 600;
  }

  .admin-user-info {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    line-height: 1.25;
  }

  .admin-user-name {
    font-size: 14px;
    font-weight: 500;
    color: var(--text-primary);
  }

  .admin-user-email {
    font-size: 12px;
    color: var(--text-muted);
  }

  .admin-user-dropdown {
    position: absolute;
    bottom: calc(100% + 8px);
    left: 0;
    z-index: 60;
    width: 100%;
    padding: 4px;
    border-radius: 10px;
    border: 1px solid var(--border-color);
    background-color: var(--bg-dropdown);
    box-shadow: var(--shadow-lg);
  }

  .admin-dropdown-item {
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    padding: 8px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-danger);
    font-size: 14px;
    font-family: inherit;
    text-align: left;
    cursor: pointer;
  }

  .admin-dropdown-item:hover {
    background-color: var(--bg-danger-hover);
  }

  .admin-main-inset {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    height: 100vh;
    overflow-y: auto;
  }

  .admin-top-header {
    position: sticky;
    top: 0;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 8px;
    height: 56px;
    flex-shrink: 0;
    padding: 0 16px;
    border-bottom: 1px solid var(--border-color);
    background-color: var(--bg-header);
    backdrop-filter: blur(6px);
  }

  .admin-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--text-secondary);
    cursor: pointer;
  }

  .admin-icon-btn:hover {
    background-color: var(--bg-hover);
    color: var(--text-primary);
  }

  .admin-header-separator {
    display: none;
    width: 1px;
    height: 16px;
    margin: 0 8px;
    background-color: var(--border-color);
  }

  .admin-breadcrumb-nav {
    display: none;
  }

  .admin-breadcrumb-list {
    display: flex;
    align-items: center;
    gap: 6px;
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 14px;
  }

  .admin-page-content {
    flex: 1;
    padding: 20px 24px;
  }

  @media (min-width: 768px) {
    .admin-app-shell input:not([type="checkbox"]):not([type="radio"]),
  .admin-app-shell select,
  .admin-app-shell textarea {
    background-color: var(--bg-input);
    color: var(--text-primary);
    border-color: var(--border-input);
  }

  .admin-app-shell input::placeholder,
  .admin-app-shell textarea::placeholder {
    color: var(--text-muted);
  }

  .admin-desktop-sidebar {
      display: block;
    }

    .admin-mobile-drawer-root,
    .admin-mobile-close-btn {
      display: none;
    }

    .admin-header-separator,
    .admin-breadcrumb-nav {
      display: block;
    }
  }
`;

interface AdminShellProps {
  onLogout: () => void;
  children: React.ReactNode;
}

export function AdminShell({ onLogout, children }: AdminShellProps) {
  const navigate = useNavigate();
  const [desktopOpen, setDesktopOpen] = React.useState(true);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [theme, setTheme] = React.useState<ThemeMode>(getInitialTheme);

  React.useEffect(() => {
    applyTheme(theme);
  }, [theme]);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!userMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen]);

  const handleToggleSidebar = () => {
    if (window.innerWidth < 768) {
      setMobileOpen((prev) => !prev);
    } else {
      setDesktopOpen((prev) => !prev);
    }
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="admin-sidebar-inner">
      <div className="admin-sidebar-header">
        <div className="admin-sidebar-logo">
          <div className="admin-logo-text">
            <span className="admin-logo-title">LOREK Admin</span>
            <span className="admin-logo-desc">Panel BPBD &amp; Relawan</span>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Tutup sidebar"
            className="admin-mobile-close-btn"
          >
            <X size={16} />
          </button>
        )}
      </div>

      <nav className="admin-sidebar-nav" aria-label="Navigasi Admin">
        <div>
          <div className="admin-nav-group-label">Operasional</div>
          <ul className="admin-nav-list">
            <li>
              <button
                type="button"
                className="admin-nav-link is-active"
                onClick={() => isMobile && setMobileOpen(false)}
              >
                <MapPin size={16} />
                <span>Titik Evakuasi</span>
              </button>
            </li>
            <li>
              <button
                type="button"
                className="admin-nav-link"
                onClick={() => navigate('/')}
              >
                <Map size={16} />
                <span>Peta Utama</span>
                <ArrowUpRight
                  size={14}
                  style={{ marginLeft: 'auto', opacity: 0.65 }}
                  aria-hidden="true"
                />
              </button>
            </li>
          </ul>
        </div>
      </nav>

      <div className="admin-sidebar-footer">
        <div ref={menuRef} className="admin-user-menu-root">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={userMenuOpen}
            onClick={() => setUserMenuOpen((prev) => !prev)}
            className={`admin-user-trigger ${userMenuOpen ? 'is-open' : ''}`}
          >
            <div className="admin-avatar-box">AD</div>
            <div className="admin-user-info">
              <span className="admin-user-name">Admin LOREK</span>
              <span className="admin-user-email">Sesi Aktif</span>
            </div>
            <ChevronsUpDown size={16} style={{ color: 'var(--text-muted)' }} />
          </button>

          {userMenuOpen && (
            <div role="menu" className="admin-user-dropdown">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setUserMenuOpen(false);
                  onLogout();
                }}
                className="admin-dropdown-item"
              >
                <LogOut size={16} />
                <span>Keluar</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <style>{adminShellStyles}</style>
      <div className="admin-app-shell" data-theme={theme}>
        <aside
          className={`admin-desktop-sidebar ${
            desktopOpen ? 'is-open' : 'is-closed'
          }`}
        >
          <div className="admin-desktop-sidebar-sticky">
            {renderSidebarContent(false)}
          </div>
        </aside>

        {mobileOpen && (
          <div className="admin-mobile-drawer-root">
            <div
              className="admin-mobile-backdrop"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="admin-mobile-drawer-panel">
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        <div className="admin-main-inset">
          <header className="admin-top-header">
            <button
              type="button"
              onClick={handleToggleSidebar}
              aria-label="Toggle sidebar"
              className="admin-icon-btn"
            >
              <PanelLeft size={16} />
            </button>

            <div className="admin-header-separator" />

            <nav aria-label="Breadcrumb" className="admin-breadcrumb-nav">
              <ol className="admin-breadcrumb-list">
                <li style={{ color: 'var(--text-muted)' }}>Operasional</li>
                <li
                  aria-hidden="true"
                  style={{ display: 'flex', color: 'var(--text-muted)' }}
                >
                  <ChevronRight size={14} />
                </li>
                <li style={{ fontWeight: 500 }}>Titik Evakuasi</li>
              </ol>
            </nav>

            <button
              type="button"
              onClick={() =>
                setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
              }
              aria-label="Toggle theme"
              title="Ganti tema terang/gelap"
              className="admin-icon-btn"
              style={{ marginLeft: 'auto' }}
            >
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </header>

          <main className="admin-page-content">{children}</main>
        </div>
      </div>
    </>
  );
}

