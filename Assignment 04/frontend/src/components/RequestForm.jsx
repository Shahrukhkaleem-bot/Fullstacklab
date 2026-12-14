import { useState } from 'react';
import { Link } from 'react-router-dom';
import { PRIORITIES, label, requestErrors } from '../rules.js';
import { Field } from './Ui.jsx';

export default function RequestForm({ initial, categories, submitText, cancelTo, onSubmit }) {
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const bind = (name) => ({ name, value: form[name], onChange: change, error: errors[name] });

  async function submit(event) {
    event.preventDefault();
    const found = requestErrors(form);
    setErrors(found);
    setFailure('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await onSubmit({
        title: form.title.trim(), description: form.description.trim(), categoryId: Number(form.categoryId),
        building: form.building.trim(), room: form.room.trim(), priority: form.priority,
      });
    } catch (error) {
      setFailure(error.message);
      setBusy(false);
    }
  }

  const inactive = initial.categoryId && !categories.some((item) => String(item.id) === String(initial.categoryId));

  return (
    <form className="card card-body" onSubmit={submit} noValidate>
      {failure && <div className="alert alert-danger" role="alert">{failure}</div>}
      <Field label="Title" {...bind('title')} maxLength={100} placeholder="Projector not turning on" />
      <Field label="Description" as="textarea" rows={4} {...bind('description')} maxLength={1000} placeholder="What is wrong, and since when? (at least 20 characters)" />
      <div className="row">
        <Field className="col-md-6 mb-3" label="Category" as="select" {...bind('categoryId')}>
          <option value="">Choose…</option>
          {inactive && <option value={initial.categoryId}>Current category (inactive)</option>}
          {categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Field>
        <Field className="col-md-6 mb-3" label="Priority" as="select" {...bind('priority')}>
          {PRIORITIES.map((value) => <option key={value} value={value}>{label(value)}</option>)}
        </Field>
        <Field className="col-md-8 mb-3" label="Building" {...bind('building')} maxLength={80} />
        <Field className="col-md-4 mb-3" label="Room" {...bind('room')} maxLength={30} />
      </div>
      <div className="d-flex gap-2">
        <button type="submit" className="btn btn-brand" disabled={busy}>{busy ? 'Saving…' : submitText}</button>
        <Link className="btn btn-outline-secondary" to={cancelTo}>Back</Link>
      </div>
    </form>
  );
}
