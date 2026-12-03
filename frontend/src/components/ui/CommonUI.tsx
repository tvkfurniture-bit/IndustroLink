import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  Mail,
  Share2,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
  X
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { readFileAsBase64 } from '../../services/apiClient';
import { VerificationStatus, Vertical } from '../../types';

export const VerificationBadge: React.FC<{ status?: VerificationStatus | string }> = ({ status }) => {
  if (status === 'VERIFIED') {
    return (
      <span className="badge badge-verified" title="KYC & Compliance Verified OEM">
        <ShieldCheck size={13} /> Verified OEM
      </span>
    );
  }
  if (status === 'PENDING' || status === 'REVIEW_REQUIRED') {
    return (
      <span className="badge badge-pending">
        <AlertTriangle size={13} /> {status === 'PENDING' ? 'Verification Pending' : 'Review Required'}
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="badge badge-danger">
        <ShieldAlert size={13} /> Rejected
      </span>
    );
  }
  return <span className="badge badge-neutral">Unverified</span>;
};

export const StatusBadge: React.FC<{ status?: string }> = ({ status }) => {
  const s = String(status || 'UNKNOWN').toUpperCase();
  let cls = 'badge-neutral';
  if (['OPEN', 'ACTIVE', 'AWARDED', 'PAID', 'APPROVED', 'RESOLVED', 'SENT', 'SUCCESS'].includes(s)) {
    cls = 'badge-verified';
  } else if (['EVALUATION', 'PENDING', 'PENDING_VERIFY', 'REVISED', 'QUOTED'].includes(s)) {
    cls = 'badge-info';
  } else if (['DRAFT', 'UNPAID'].includes(s)) {
    cls = 'badge-pending';
  } else if (['CANCELLED', 'REJECTED', 'SUSPENDED', 'EXPIRED', 'VOID', 'FAILED', 'ERROR'].includes(s)) {
    cls = 'badge-danger';
  }
  return <span className={`badge ${cls}`}>{s.replace(/_/g, ' ')}</span>;
};

export const CategorySchematicSvg: React.FC<{ category: Vertical; className?: string }> = ({ category }) => {
  if (category === 'CONSTRUCTION') {
    return (
      <svg viewBox="0 0 120 72" width="120" height="72" aria-hidden="true">
        <rect width="120" height="72" rx="8" fill="#EFF6FF" />
        <path d="M22 52h76M32 52V24l28-10 28 10v28" stroke="#1D4ED8" strokeWidth="2.5" fill="none" />
        <circle cx="60" cy="34" r="7" stroke="#0F172A" strokeWidth="2.5" fill="#FFFFFF" />
        <path d="M46 52V38h28v14" stroke="#64748B" strokeWidth="2" fill="none" />
      </svg>
    );
  }
  if (category === 'ELECTRICAL') {
    return (
      <svg viewBox="0 0 120 72" width="120" height="72" aria-hidden="true">
        <rect width="120" height="72" rx="8" fill="#ECFDF5" />
        <rect x="26" y="14" width="68" height="44" rx="4" stroke="#059669" strokeWidth="2.5" fill="#FFFFFF" />
        <path d="M62 22l-10 15h9l-4 13 12-16h-9l2-12z" fill="#059669" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 72" width="120" height="72" aria-hidden="true">
      <rect width="120" height="72" rx="8" fill="#F1F5F9" />
      <circle cx="48" cy="36" r="15" stroke="#0F172A" strokeWidth="3" strokeDasharray="6 4" fill="#FFFFFF" />
      <circle cx="48" cy="36" r="5" fill="#1D4ED8" />
      <circle cx="78" cy="40" r="11" stroke="#1D4ED8" strokeWidth="2.5" strokeDasharray="5 3" fill="#FFFFFF" />
    </svg>
  );
};

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '36px 16px', color: 'var(--text-secondary)' }}>
    <Loader2 size={20} style={{ animation: 'spin 1s linear infinite' }} />
    <span className="text-sm">{label}</span>
    <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="card" style={{ textAlign: 'center', padding: '42px 24px' }}>
    <h3 style={{ marginBottom: 8 }}>{title}</h3>
    <p className="text-sm text-muted" style={{ maxWidth: 460, margin: '0 auto 18px' }}>
      {description}
    </p>
    {actionLabel && onAction && (
      <button type="button" className="btn btn-primary" onClick={onAction}>
        {actionLabel}
      </button>
    )}
  </div>
);

export const AlertBanner: React.FC<{
  type?: 'info' | 'success' | 'warning' | 'error';
  children: React.ReactNode;
}> = ({ type = 'info', children }) => {
  const Icon = type === 'success' ? CheckCircle2 : type === 'warning' || type === 'error' ? AlertTriangle : Info;
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      <Icon size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
};

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  busy = false,
  onConfirm,
  onCancel
}) => {
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
      <div className="modal-panel">
        <h3 id="confirm-modal-title">{title}</h3>
        <p className="text-sm" style={{ marginTop: 8, marginBottom: 20 }}>
          {message}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export const ShareWidget: React.FC<{ title: string; url?: string }> = ({ title, url }) => {
  const { showToast } = useAuth();
  const targetUrl = url || window.location.href;
  const encodedUrl = encodeURIComponent(targetUrl);
  const encodedText = encodeURIComponent(`${title} — Verified Industrial Procurement on IndustroLink™`);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(targetUrl);
      showToast('Shareable link copied to clipboard.', 'success');
    } catch {
      showToast('Copy failed. Select the URL from your browser bar.', 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <span className="text-xs text-muted" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
        <Share2 size={13} /> Share:
      </span>
      <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
        <Copy size={13} /> Copy Link
      </button>
      <a
        className="btn btn-outline btn-sm"
        href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`}
        target="_blank"
        rel="noreferrer"
      >
        WhatsApp
      </a>
      <a
        className="btn btn-outline btn-sm"
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noreferrer"
      >
        LinkedIn
      </a>
      <a
        className="btn btn-outline btn-sm"
        href={`mailto:?subject=${encodedText}&body=${encodedUrl}`}
      >
        <Mail size={13} /> Email
      </a>
    </div>
  );
};

export const FileUploadBox: React.FC<{
  label: string;
  accept?: string;
  onFileReady: (fileData: { fileName: string; mimeType: string; base64Data: string }) => void;
}> = ({ label, accept = '.pdf,.png,.jpg,.jpeg,.csv', onFileReady }) => {
  const [status, setStatus] = useState<string>('');
  const [err, setErr] = useState<string>('');

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    try {
      const encoded = await readFileAsBase64(file);
      setStatus(`Ready: ${encoded.fileName} (${Math.round(file.size / 1024)} KB)`);
      onFileReady(encoded);
    } catch (error) {
      setStatus('');
      setErr(error instanceof Error ? error.message : 'Unable to read file.');
    }
  };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '12px 14px',
          border: '1px dashed var(--border-strong)',
          borderRadius: 'var(--radius-sm)',
          cursor: 'pointer',
          background: 'var(--bg-subtle)'
        }}
      >
        <UploadCloud size={18} color="var(--brand-primary)" />
        <span className="text-sm">Choose file (PDF, PNG, JPG, CSV — max 4 MB)</span>
        <input type="file" accept={accept} onChange={handleChange} style={{ display: 'none' }} />
      </label>
      {status && <span className="text-xs" style={{ color: 'var(--success)' }}>{status}</span>}
      {err && <span className="text-xs" style={{ color: 'var(--danger)' }}>{err}</span>}
    </div>
  );
};

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useAuth();
  if (toasts.length === 0) return null;
  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast-item ${t.type}`}>
          <span>{t.message}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => dismissToast(t.id)}
            style={{ background: 'transparent', border: 'none', color: '#ffffff', cursor: 'pointer', padding: 2 }}
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
};
