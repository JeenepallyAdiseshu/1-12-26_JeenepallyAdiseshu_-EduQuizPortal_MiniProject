import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Loader2 } from 'lucide-react';
import { Brand } from '../components/Brand';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const { updatePassword } = useAuth();
  const { notify } = useToast();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await updatePassword(password);
      notify('Password updated successfully! Please sign in.');
      navigate('/login');
    } catch (err) {
      setError(
        err?.message ||
          'Unable to update password. Please request a fresh password reset email.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
        background: 'var(--bg)',
      }}
    >
      <div className="panel" style={{ width: 'min(100%, 440px)', padding: 30 }}>
        <div style={{ marginBottom: 20 }}>
          <Brand to="/" />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
          <KeyRound size={20} color="var(--primary)" />
          <h1 style={{ fontSize: 22 }}>Set New Password</h1>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>
          Enter your new password below to regain access to your EduQuiz account.
        </p>

        {error && (
          <div className="form-error" style={{ marginBottom: 14 }}>
            {error}
          </div>
        )}

        <form className="form-grid" style={{ gridTemplateColumns: '1fr' }} onSubmit={handleSubmit}>
          <label className="field">
            <span className="field-label">New Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
              placeholder="Minimum 6 characters"
            />
          </label>
          <label className="field">
            <span className="field-label">Confirm Password</span>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={6}
              required
              placeholder="Re-enter new password"
            />
          </label>
          <button type="submit" className="btn primary lg full" disabled={loading}>
            {loading ? (
              <>
                <Loader2 size={16} className="spin" /> Updating...
              </>
            ) : (
              'Update Password'
            )}
          </button>
        </form>

        <div style={{ marginTop: 18, textAlign: 'center' }}>
          <Link to="/login" className="text-link">
            Return to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
