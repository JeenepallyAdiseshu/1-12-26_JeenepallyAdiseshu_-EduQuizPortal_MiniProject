import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import { Brand } from '../components/Brand';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function AuthPage({ initialMode = 'login' }) {
  const navigate = useNavigate();
  const { session, profile, signIn, signUpStudent, requestPasswordReset, isConfigured } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState(initialMode); // 'login' | 'register' | 'forgot'
  const [portalTab, setPortalTab] = useState('student'); // 'student' | 'admin'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    if (session && profile) {
      navigate(profile.role === 'admin' ? '/admin/dashboard' : '/student/dashboard', {
        replace: true,
      });
    }
  }, [session, profile, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'forgot') {
      setSubmitting(true);
      try {
        await requestPasswordReset(cleanEmail);
        setInfo(
          'Password reset link sent! Check your email inbox (and spam folder) to set a new password.'
        );
        notify('Password reset instructions sent.');
      } catch (err) {
        setError(err?.message || 'Unable to send password reset email.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setError('Please enter your full name (at least 2 characters).');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const data = await signUpStudent(fullName, cleanEmail, password);
        if (data?.session) {
          notify('Welcome to EduQuiz! Your student account is ready.');
          navigate('/student/dashboard');
        } else {
          setInfo(
            'Account created! Please check your email to confirm your address before signing in.'
          );
          notify('Account created. Check your email for verification.');
        }
      } catch (err) {
        setError(err?.message || 'Registration failed. Please try again.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login
    setSubmitting(true);
    try {
      const loaded = await signIn(cleanEmail, password, portalTab);
      notify(`Welcome back, ${loaded?.full_name || 'User'}!`);
      navigate(loaded?.role === 'admin' ? '/admin/dashboard' : '/student/dashboard');
    } catch (err) {
      setError(err?.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-screen">
      <section className="auth-art">
        <Brand light to="/" />
        <div className="auth-copy">
          <span className="eyebrow light">SECURE ACADEMIC WORKSPACE</span>
          <h1>Every question brings you closer to mastery.</h1>
          <p>
            Access timed assessments, instant feedback, performance analytics, and your Gemini AI
            Learning Assistant — secured with Supabase Authentication.
          </p>
          <ul>
            <li>
              <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              Automated evaluation & detailed answer explanations
            </li>
            <li>
              <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              Role-based Student and Administrator portals
            </li>
            <li>
              <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginRight: 8 }} />
              Real-time analytics & AI study assistance
            </li>
          </ul>
        </div>
        <div style={{ fontSize: 13, color: '#e4e0ff' }}>
          © 2026 EduQuiz Portal · Smart Learning. Smarter Assessments.
        </div>
      </section>

      <section className="auth-side">
        <div className="auth-card">
          <div style={{ marginBottom: 20 }}>
            <Link to="/" className="text-link">
              ← Back to Home
            </Link>
          </div>

          <span className="eyebrow">
            {mode === 'register'
              ? 'STUDENT REGISTRATION'
              : mode === 'forgot'
                ? 'ACCOUNT RECOVERY'
                : 'SIGN IN'}
          </span>
          <h2 style={{ fontSize: 28, margin: '6px 0 6px' }}>
            {mode === 'register'
              ? 'Create your student account'
              : mode === 'forgot'
                ? 'Reset your password'
                : 'Welcome back to EduQuiz'}
          </h2>
          <p style={{ fontSize: 14, color: 'var(--text-muted)', marginBottom: 18 }}>
            {mode === 'register'
              ? 'Public registration creates a Student account secured by Supabase.'
              : mode === 'forgot'
                ? 'Enter your registered email to receive a password reset link.'
                : 'Choose your portal and enter your credentials.'}
          </p>

          {!isConfigured && (
            <div className="form-error" style={{ marginBottom: 16 }}>
              Supabase environment variables are not configured yet. Add{' '}
              <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in{' '}
              <code>frontend/.env</code>.
            </div>
          )}

          {mode === 'login' && (
            <div className="auth-tabs" role="tablist">
              <button
                type="button"
                className={`auth-tab ${portalTab === 'student' ? 'active' : ''}`}
                onClick={() => {
                  setPortalTab('student');
                  setError('');
                }}
              >
                Student Login
              </button>
              <button
                type="button"
                className={`auth-tab ${portalTab === 'admin' ? 'active' : ''}`}
                onClick={() => {
                  setPortalTab('admin');
                  setError('');
                }}
              >
                <ShieldCheck size={14} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                Admin Login
              </button>
            </div>
          )}

          {error && (
            <div className="form-error" style={{ marginBottom: 14 }}>
              {error}
            </div>
          )}
          {info && (
            <div className="form-info" style={{ marginBottom: 14 }}>
              {info}
            </div>
          )}

          <form className="form-grid" style={{ gridTemplateColumns: '1fr' }} onSubmit={handleSubmit}>
            {mode === 'register' && (
              <label className="field">
                <span className="field-label">Full Name</span>
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Ananya Reddy"
                  required
                />
              </label>
            )}

            <label className="field">
              <span className="field-label">Email Address</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            {mode !== 'forgot' && (
              <label className="field">
                <span className="field-label">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  required
                />
              </label>
            )}

            {mode === 'register' && (
              <label className="field">
                <span className="field-label">Confirm Password</span>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  minLength={6}
                  required
                />
              </label>
            )}

            {mode === 'login' && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setInfo('');
                  }}
                >
                  <KeyRound size={13} />
                  Forgot password?
                </button>
              </div>
            )}

            <button type="submit" className="btn primary lg full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" /> Please wait...
                </>
              ) : mode === 'register' ? (
                <>
                  Create Student Account <ArrowRight size={16} />
                </>
              ) : mode === 'forgot' ? (
                <>
                  Send Reset Link <ArrowRight size={16} />
                </>
              ) : (
                <>
                  Sign In {portalTab === 'admin' ? 'as Admin' : ''} <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div
            style={{
              textAlign: 'center',
              marginTop: 20,
              fontSize: 13,
              color: 'var(--text-muted)',
            }}
          >
            {mode === 'register' ? (
              <>
                Already have an account?{' '}
                <Link to="/login" className="text-link">
                  Sign in
                </Link>
              </>
            ) : mode === 'forgot' ? (
              <>
                Remembered your password?{' '}
                <button
                  type="button"
                  className="text-link"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfo('');
                  }}
                >
                  Back to sign in
                </button>
              </>
            ) : (
              <>
                New student to EduQuiz?{' '}
                <Link to="/register" className="text-link">
                  Create an account
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
