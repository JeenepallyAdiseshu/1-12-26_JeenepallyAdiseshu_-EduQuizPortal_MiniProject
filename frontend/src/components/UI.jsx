import React from 'react';
import { Loader2 } from 'lucide-react';

export function getInitials(name = 'User') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'EQ'
  );
}

export function subjectSymbol(subject = '') {
  const map = {
    Python: 'Py',
    SQL: 'DB',
    Java: 'Jv',
    'Artificial Intelligence': 'AI',
    'Machine Learning': 'ML',
    'Computer Science': 'CS',
    'AI & ML': 'AI',
  };
  if (map[subject]) return map[subject];
  return subject.slice(0, 2).toUpperCase() || 'Q';
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDuration(seconds = 0) {
  const total = Math.max(0, Number(seconds) || 0);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs}s`;
}

export function Avatar({ name = 'User', size = 'md' }) {
  return <div className={`avatar ${size === 'lg' ? 'lg' : ''}`}>{getInitials(name)}</div>;
}

export function PageHead({ tag, title, desc, action }) {
  return (
    <div className="page-head">
      <div>
        {tag && <span className="eyebrow">{tag}</span>}
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  );
}

export function Panel({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={`panel ${className}`}>
      {(title || subtitle || action) && (
        <div className="panel-head">
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p>{subtitle}</p>}
          </div>
          {action && <div>{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function MetricCard({ label, value, sub = 'Live database record', icon }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{label}</span>
        {icon && <div className="metric-icon">{icon}</div>}
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-sub">{sub}</div>
    </div>
  );
}

export function EmptyState({ title, text, action }) {
  return (
    <div className="empty-state">
      <b>{title}</b>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function LoadingState({ text = 'Loading data...' }) {
  return (
    <div className="loading-box">
      <Loader2 size={20} className="spin" />
      <span>{text}</span>
    </div>
  );
}

export function ConfirmModal({ open, icon, title, message, confirmLabel = 'Confirm', danger = false, onCancel, onConfirm, loading = false }) {
  if (!open) return null;
  return (
    <div className="overlay" role="dialog" aria-modal="true">
      <div className="modal modal-center">
        {icon && <div className="modal-icon">{icon}</div>}
        <h2 style={{ fontSize: 20, marginBottom: 8 }}>{title}</h2>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>{message}</p>
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'danger' : 'primary'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
