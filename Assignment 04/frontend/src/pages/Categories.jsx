import { useState } from 'react';
import { api } from '../api/client.js';
import { ErrorBox, Field, Loading } from '../components/Ui.jsx';
import { lengthError } from '../rules.js';
import { useToast } from '../state/ToastContext.jsx';
import { useLoad } from '../useLoad.js';

const EMPTY = { id: null, name: '', description: '' };

export default function Categories() {
  const list = useLoad(() => api('/categories/all'), 'all-categories');
  const notify = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });
  const open = (category) => { setForm(category); setErrors({}); };

  async function send(path, method, body, message) {
    setBusy(true);
    try {
      await api(path, { method, body });
      notify(message);
      list.reload();
      return true;
    } catch (error) {
      notify(error.message, 'danger');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const found = { name: lengthError(form.name, 3, 50, 'Name'), description: lengthError(form.description, 10, 300, 'Description') };
    setErrors(found);
    if (found.name || found.description) return;
    const body = { name: form.name.trim(), description: form.description.trim() };
    const saved = form.id
      ? await send(`/categories/${form.id}`, 'PATCH', body, 'Category updated')
      : await send('/categories', 'POST', body, 'Category added');
    if (saved) open(EMPTY);
  }

  return (
    <>
      <h1 className="h3 mb-3">Service categories</h1>
      <div className="row g-3">
        <div className="col-lg-4">
          <form className="card card-body" onSubmit={submit} noValidate>
            <h2 className="h5">{form.id ? 'Edit category' : 'Add category'}</h2>
            <Field label="Name" name="name" maxLength={50} value={form.name} onChange={change} error={errors.name} />
            <Field label="Description" name="description" as="textarea" rows={3} maxLength={300} value={form.description} onChange={change} error={errors.description} />
            <div className="d-flex gap-2">
              <button type="submit" className="btn btn-brand" disabled={busy}>{form.id ? 'Save' : 'Add'}</button>
              {form.id && <button type="button" className="btn btn-outline-secondary" onClick={() => open(EMPTY)}>Cancel</button>}
            </div>
          </form>
        </div>
        <div className="col-lg-8">
          <ErrorBox error={list.error} onRetry={list.reload} />
          {list.loading && <Loading />}
          {list.data && (
            <ul className="list-group">
              {list.data.map((category) => (
                <li className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2" key={category.id}>
                  <div>
                    <strong>{category.name}</strong>{' '}
                    <span className={`badge text-bg-${category.active ? 'success' : 'secondary'}`}>{category.active ? 'Active' : 'Inactive'}</span>
                    <div className="small text-muted">{category.description}</div>
                  </div>
                  <div className="btn-group btn-group-sm">
                    <button type="button" className="btn btn-outline-secondary" onClick={() => open({ id: category.id, name: category.name, description: category.description })}>Edit</button>
                    <button type="button" className={`btn btn-outline-${category.active ? 'danger' : 'success'}`} disabled={busy}
                      onClick={() => send(`/categories/${category.id}`, 'PATCH', { active: !category.active }, category.active ? 'Category deactivated' : 'Category activated')}>
                      {category.active ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
