import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import RequestForm from '../components/RequestForm.jsx';
import { ErrorBox, Loading } from '../components/Ui.jsx';
import { useToast } from '../state/ToastContext.jsx';
import { useLoad } from '../useLoad.js';

const EMPTY = { title: '', description: '', categoryId: '', building: '', room: '', priority: 'MEDIUM' };

export function NewRequest() {
  const navigate = useNavigate();
  const notify = useToast();
  const categories = useLoad(() => api('/categories'), 'categories');

  async function create(values) {
    const request = await api('/requests', { method: 'POST', body: values });
    notify('Request submitted');
    navigate(`/requests/${request.id}`);
  }

  return (
    <div className="narrow">
      <h1 className="h3 mb-3">New maintenance request</h1>
      <ErrorBox error={categories.error} onRetry={categories.reload} />
      {categories.loading ? <Loading /> : categories.data && (
        <RequestForm initial={EMPTY} categories={categories.data} submitText="Submit request" cancelTo="/requests" onSubmit={create} />
      )}
    </div>
  );
}

export function EditRequest() {
  const { id } = useParams();
  const navigate = useNavigate();
  const notify = useToast();
  const page = useLoad(async () => {
    const [request, categories] = await Promise.all([api(`/requests/${encodeURIComponent(id)}`), api('/categories')]);
    return { request, categories };
  }, `edit-${id}`);

  if (page.loading) return <Loading />;
  if (!page.data) return <ErrorBox error={page.error} onRetry={page.reload} />;
  const { request, categories } = page.data;
  if (request.status !== 'OPEN') return <div className="alert alert-warning">Only an open request can be edited.</div>;
  const initial = Object.fromEntries(Object.keys(EMPTY).map((name) => [name, String(request[name])]));

  async function save(values) {
    // Send only what changed, so an unchanged (now inactive) category is not re-checked.
    const changes = Object.fromEntries(Object.entries(values).filter(([name, value]) => String(value) !== initial[name]));
    if (Object.keys(changes).length) {
      await api(`/requests/${request.id}`, { method: 'PATCH', body: changes });
      notify('Request updated');
    }
    navigate(`/requests/${request.id}`);
  }

  return (
    <div className="narrow">
      <h1 className="h3 mb-3">Edit request #{request.id}</h1>
      <RequestForm initial={initial} categories={categories} submitText="Save changes" cancelTo={`/requests/${request.id}`} onSubmit={save} />
    </div>
  );
}
