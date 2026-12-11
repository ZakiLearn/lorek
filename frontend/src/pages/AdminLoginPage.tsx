import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient } from '../api/client';

export const ADMIN_TOKEN_KEY = 'lorek_admin_token';

export function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res = await apiClient.login(email.trim(), password);
      localStorage.setItem(ADMIN_TOKEN_KEY, res.access_token);
      navigate('/admin');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Login gagal. Periksa email dan kata sandi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ padding: '40px 16px', maxWidth: '420px', margin: '0 auto' }}>
      <div style={{ marginBottom: '20px' }}>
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
      </div>

      <h1 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '6px' }}>
        Login Admin LOREK
      </h1>
      <p
        style={{
          fontSize: '13px',
          color: 'var(--text-secondary)',
          marginBottom: '20px',
        }}
      >
        Masuk untuk mengelola data titik evakuasi (BPBD &amp; relawan).
      </p>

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

      <form
        onSubmit={handleSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '13px', fontWeight: 500 }}>Email</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@lorek.id"
            style={{
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              fontSize: '14px',
            }}
          />
        </label>

        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '13px', fontWeight: 500 }}>Kata Sandi</span>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            style={{
              padding: '8px 10px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              fontSize: '14px',
            }}
          />
        </label>

        <button
          type="submit"
          disabled={isSubmitting}
          style={{
            marginTop: '6px',
            padding: '10px 14px',
            borderRadius: '6px',
            border: 'none',
            backgroundColor: 'var(--accent-primary, #1d4ed8)',
            color: '#ffffff',
            fontSize: '14px',
            fontWeight: 500,
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            opacity: isSubmitting ? 0.7 : 1,
          }}
        >
          {isSubmitting ? 'Memproses...' : 'Masuk'}
        </button>
      </form>
    </div>
  );
}

