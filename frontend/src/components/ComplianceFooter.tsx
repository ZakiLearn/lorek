export function ComplianceFooter() {
  return (
    <footer
      style={{
        background: 'var(--bg-surface)',
        borderTop: '1px solid var(--border-default)',
        padding: '8px 16px',
        fontSize: '11px',
        lineHeight: '15px',
        color: 'var(--text-secondary)',
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        gap: '8px',
      }}
    >
      <span>
        <strong>Sumber Data:</strong> MAGMA Indonesia, PVMBG &middot;{' '}
        <strong>Disclaimer:</strong> Aplikasi ini bukan kanal peringatan resmi
        PVMBG.
      </span>
      <span>
        &copy; OpenStreetMap contributors (ODbL 1.0) &middot; Geocoding &copy;
        OpenStreetMap contributors (ODbL), via Nominatim &middot; Sumber KRB:
        Badan Geologi/PVMBG via API MAGMA
      </span>
    </footer>
  );
}

