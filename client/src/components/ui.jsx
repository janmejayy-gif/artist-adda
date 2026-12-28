import { useEffect, useId, useRef } from 'react';
import { CloseIcon } from './Icons.jsx';
import { initials, statusMeta } from '../lib/format.js';

export function Avatar({ name, src, size = 'md', square = false, brand = false, className = '' }) {
  const classes = [
    'avatar',
    size !== 'md' ? `avatar-${size}` : '',
    square ? 'avatar-square' : '',
    brand ? 'avatar-brand' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const dim = size === 'sm' ? 28 : size === 'lg' ? 56 : size === 'xl' ? 96 : 40;
  if (src) {
    return <img className={classes} src={src} alt="" width={dim} height={dim} loading="lazy" />;
  }
  return (
    <span className={classes} aria-hidden="true">
      {initials(name)}
    </span>
  );
}

export function Badge({ tone = 'neutral', plain = false, children, className = '' }) {
  return (
    <span className={`badge badge-${tone} ${plain ? 'badge-plain' : ''} ${className}`.trim()}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const meta = statusMeta(status);
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function Field({ label, htmlFor, hint, error, optional, children, className = '' }) {
  return (
    <div className={`field ${className}`.trim()}>
      {label ? (
        <label className="field-label" htmlFor={htmlFor}>
          <span>{label}</span>
          {optional ? <span className="field-hint">optional</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <span className="field-error">{error}</span> : null}
      {hint && !error ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function TextInput({ error, className = '', ...props }) {
  return <input className={`input ${error ? 'input-invalid' : ''} ${className}`.trim()} {...props} />;
}

export function TextArea({ error, className = '', ...props }) {
  return <textarea className={`textarea ${error ? 'input-invalid' : ''} ${className}`.trim()} {...props} />;
}

export function Select({ error, className = '', children, ...props }) {
  return (
    <select className={`select ${error ? 'input-invalid' : ''} ${className}`.trim()} {...props}>
      {children}
    </select>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Loading({ label = 'Loading', rows = 3 }) {
  return (
    <div aria-busy="true" aria-live="polite" className="stack">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="skeleton"
          style={{ height: index === 0 ? 64 : 44, opacity: 1 - index * 0.15 }}
        />
      ))}
    </div>
  );
}

export function InlineSpinner({ label = 'Loading' }) {
  return (
    <span className="row row-tight" style={{ gap: '0.5rem' }}>
      <span className="spinner" aria-hidden="true" />
      <span className="visually-hidden">{label}</span>
    </span>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="alert alert-error" role="alert">
      <div className="flex-1">
        <strong>{error?.message || 'Something went wrong.'}</strong>
        {error?.details?.length ? (
          <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.1rem' }}>
            {error.details.map((detail) => (
              <li key={`${detail.field}-${detail.message}`}>
                {detail.field}: {detail.message}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      {onRetry ? (
        <button type="button" className="btn btn-sm btn-secondary" onClick={onRetry}>
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function Pagination({ pagination, onPage }) {
  if (!pagination || pagination.pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button
        type="button"
        className="btn btn-sm btn-secondary"
        onClick={() => onPage(pagination.page - 1)}
        disabled={pagination.page <= 1}
      >
        Previous
      </button>
      <span className="mono">
        Page {pagination.page} of {pagination.pages}
      </span>
      <button
        type="button"
        className="btn btn-sm btn-secondary"
        onClick={() => onPage(pagination.page + 1)}
        disabled={!pagination.hasMore}
      >
        Next
      </button>
    </nav>
  );
}

export function Modal({ open, onClose, title, children, footer, labelledBy }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
      role="presentation"
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy || titleId}
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="modal-header">
          <h2 id={labelledBy || titleId}>{title}</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close dialog">
            <CloseIcon />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer ? <div className="modal-footer">{footer}</div> : null}
      </div>
    </div>
  );
}

export function SongCover({ src, title, size = 'sm', className = '' }) {
  const classes = `${size === 'lg' ? 'song-cover-lg' : 'song-cover'} ${className}`.trim();
  const dim = size === 'lg' ? 96 : 52;
  if (src) return <img className={classes} src={src} alt="" width={dim} height={dim} loading="lazy" />;
  return (
    <span className={`${classes} song-cover-fallback`} aria-hidden="true">
      {initials(title)?.slice(0, 1) || '♪'}
    </span>
  );
}

export default {
  Avatar,
  Badge,
  StatusBadge,
  Field,
  TextInput,
  TextArea,
  Select,
  EmptyState,
  Loading,
  InlineSpinner,
  ErrorState,
  Pagination,
  Modal,
  SongCover,
};
