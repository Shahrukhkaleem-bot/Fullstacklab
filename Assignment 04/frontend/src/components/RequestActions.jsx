import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { MAX_JOBS, allowedActions, lengthError } from '../rules.js';
import { useAuth } from '../state/AuthContext.jsx';
import { useToast } from '../state/ToastContext.jsx';
import { Field } from './Ui.jsx';

/** A textarea plus button, used for "resolve" and "reopen". */
function NoteForm({ name, text, min, max, button, style, busy, onSend }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    const problem = lengthError(value, min, max, text);
    setError(problem);
    if (!problem) onSend(value.trim());
  }

  return (
    <form onSubmit={submit} noValidate>
      <Field label={text} name={name} as="textarea" rows={3} maxLength={max} value={value} error={error}
        placeholder={`${min}-${max} characters`} onChange={(event) => setValue(event.target.value)} />
      <button type="submit" className={`btn ${style}`} disabled={busy}>{button}</button>
    </form>
  );
}

function AssignForm({ request, technicians, busy, onSend }) {
  const [chosen, setChosen] = useState('');
  const reason = (tech) => {
    if (!tech.supportedCategoryIds.includes(request.categoryId)) return 'does not cover this category';
    return tech.workload >= MAX_JOBS ? 'fully booked' : '';
  };

  return (
    <form onSubmit={(event) => { event.preventDefault(); if (chosen) onSend(Number(chosen)); }}>
      <Field label="Assign a technician" name="technicianId" as="select" value={chosen} onChange={(event) => setChosen(event.target.value)}>
        <option value="">Choose…</option>
        {technicians.map((tech) => (
          <option key={tech.id} value={tech.id} disabled={Boolean(reason(tech))}>
            {tech.fullName} ({reason(tech) || `${tech.workload}/${MAX_JOBS} jobs`})
          </option>
        ))}
      </Field>
      <button type="submit" className="btn btn-brand" disabled={busy || !chosen}>Assign</button>
    </form>
  );
}

function FeedbackForm({ busy, onSend }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    if (!rating) return setError('Choose a rating from 1 to 5');
    setError('');
    onSend({ rating, ...(comment.trim() && { comment: comment.trim() }) });
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="mb-2" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button key={star} type="button" role="radio" aria-checked={rating === star} aria-label={`${star} star`} className="star" onClick={() => setRating(star)}>
            <i className={`bi ${star <= rating ? 'bi-star-fill' : 'bi-star'}`} />
          </button>
        ))}
      </div>
      {error && <div className="invalid-feedback d-block mb-2">{error}</div>}
      <Field label="Comment (optional)" name="comment" as="textarea" rows={2} maxLength={500} value={comment} onChange={(event) => setComment(event.target.value)} />
      <button type="submit" className="btn btn-brand" disabled={busy}>Send feedback</button>
    </form>
  );
}

export default function RequestActions({ request, technicians, onDone }) {
  const { user } = useAuth();
  const notify = useToast();
  const [busy, setBusy] = useState(false);
  const actions = allowedActions(user, request);
  if (!actions.length) return null;

  async function run(action, body, message) {
    setBusy(true);
    try {
      await api(`/requests/${request.id}/${action}`, { method: 'POST', body });
      notify(message);
    } catch (error) {
      notify(error.message, 'danger');
    } finally {
      setBusy(false);
      onDone(); // Reload even after a failure: someone else may have changed the request.
    }
  }

  return (
    <div className="card mb-3">
      <div className="card-header">Actions</div>
      <div className="card-body d-flex flex-column gap-3">
        {actions.includes('edit') && <Link className="btn btn-outline-secondary" to={`/requests/${request.id}/edit`}>Edit request</Link>}
        {actions.includes('cancel') && (
          <button type="button" className="btn btn-outline-danger" disabled={busy}
            onClick={() => { if (window.confirm('Cancel this request? This cannot be undone.')) run('cancel', {}, 'Request cancelled'); }}>
            Cancel request
          </button>
        )}
        {actions.includes('assign') && <AssignForm request={request} technicians={technicians} busy={busy} onSend={(technicianId) => run('assign', { technicianId }, 'Technician assigned')} />}
        {actions.includes('start') && <button type="button" className="btn btn-brand" disabled={busy} onClick={() => run('start', {}, 'Work started')}>Start work</button>}
        {actions.includes('resolve') && <NoteForm name="resolutionNote" text="Resolution note" min={20} max={1000} button="Mark as resolved" style="btn-success" busy={busy} onSend={(resolutionNote) => run('resolve', { resolutionNote }, 'Marked as resolved')} />}
        {actions.includes('close') && <button type="button" className="btn btn-success" disabled={busy} onClick={() => run('close', {}, 'Repair confirmed')}>Confirm repair and close</button>}
        {actions.includes('reopen') && <NoteForm name="reason" text="Reason for reopening" min={10} max={500} button="Reopen request" style="btn-outline-danger" busy={busy} onSend={(reason) => run('reopen', { reason }, 'Request reopened')} />}
        {actions.includes('feedback') && <FeedbackForm busy={busy} onSend={(body) => run('feedback', body, 'Thank you for your feedback')} />}
      </div>
    </div>
  );
}
