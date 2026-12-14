// Small presentational pieces shared by the pages.
import { PRIORITY_COLORS, STATUS_COLORS, label } from '../rules.js';

export function Loading() {
  return (
    <div className="text-center py-5">
      <div className="spinner-border text-secondary" role="status"><span className="visually-hidden">Loading</span></div>
    </div>
  );
}

export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="alert alert-danger d-flex justify-content-between align-items-center gap-3" role="alert">
      <span>{error.message}</span>
      {onRetry && <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export const StatusBadge = ({ status }) => <span className={`badge text-bg-${STATUS_COLORS[status]}`}>{label(status)}</span>;
export const PriorityBadge = ({ priority }) => <span className={`badge text-bg-${PRIORITY_COLORS[priority]}`}>{label(priority)}</span>;

/** Labelled input, select or textarea with its validation message. */
export function Field({ label: text, name, error, as: Control = 'input', className = 'mb-3', children, ...props }) {
  const base = Control === 'select' ? 'form-select' : 'form-control';
  return (
    <div className={className}>
      <label className="form-label" htmlFor={name}>{text}</label>
      <Control id={name} name={name} className={`${base} ${error ? 'is-invalid' : ''}`} {...props}>{children}</Control>
      {error && <div className="invalid-feedback d-block">{error}</div>}
    </div>
  );
}
