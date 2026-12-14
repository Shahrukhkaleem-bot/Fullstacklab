import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import RequestTable from '../components/RequestTable.jsx';
import { ErrorBox, Loading } from '../components/Ui.jsx';
import { MAX_JOBS, STATUSES, STATUS_COLORS, label } from '../rules.js';
import { useAuth } from '../state/AuthContext.jsx';
import { useLoad } from '../useLoad.js';

async function loadDashboard() {
  const [summary, recent, categories] = await Promise.all([api('/dashboard'), api('/requests?limit=5'), api('/categories')]);
  return { summary, recent, categories };
}

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(loadDashboard, 'dashboard');
  if (loading) return <Loading />;
  if (!data) return <ErrorBox error={error} onRetry={reload} />;
  const { summary, recent, categories } = data;

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 mb-0">Welcome, {user.fullName}</h1>
          <p className="text-muted mb-0">
            {user.role === 'DISPATCHER' && 'All campus requests and technician workload.'}
            {user.role === 'REQUESTER' && 'The status of the problems you reported.'}
            {user.role === 'TECHNICIAN' && `Current workload: ${summary.workload} of ${MAX_JOBS} active jobs.`}
          </p>
        </div>
        {user.role === 'REQUESTER' && <Link className="btn btn-brand" to="/requests/new"><i className="bi bi-plus-lg me-1" />New request</Link>}
      </div>

      <div className="row g-3 mb-4">
        {STATUSES.map((status) => (
          <div className="col-6 col-md-4 col-lg-2" key={status}>
            <Link to={`/requests?status=${status}`} className={`card stat-card h-100 border-${STATUS_COLORS[status]}`}>
              <div className="card-body">
                <div className="display-6">{summary.countsByStatus[status]}</div>
                <div className="small text-muted">{label(status)}</div>
              </div>
            </Link>
          </div>
        ))}
      </div>

      {user.role === 'DISPATCHER' && (
        <div className="row g-3 mb-4">
          <div className="col-lg-4">
            <div className="card h-100">
              <div className="card-header">Requests by category</div>
              <ul className="list-group list-group-flush">
                {summary.countsByCategory.map((item) => (
                  <li className="list-group-item d-flex justify-content-between" key={item.categoryId}>
                    <Link to={`/requests?categoryId=${item.categoryId}`}>{item.name}</Link>
                    <span className="badge text-bg-secondary">{item.count}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="col-lg-8">
            <div className="card h-100">
              <div className="card-header">Technicians</div>
              <div className="table-responsive">
                <table className="table mb-0">
                  <thead><tr><th>Name</th><th>Active jobs</th><th>Resolved</th><th>Closed</th><th>Feedback</th><th>Average rating</th></tr></thead>
                  <tbody>
                    {summary.technicians.map((item) => (
                      <tr key={item.technicianId}>
                        <td>{item.fullName}</td>
                        <td>{item.workload} / {MAX_JOBS}</td>
                        <td>{item.countsByStatus.RESOLVED}</td>
                        <td>{item.countsByStatus.CLOSED}</td>
                        <td>{item.feedbackCount}</td>
                        <td>{item.averageRating === null ? '—' : `${item.averageRating} ★`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-header d-flex justify-content-between">
          <span>Latest requests</span><Link to="/requests">View all ({recent.pagination.total})</Link>
        </div>
        <RequestTable requests={recent.items} categories={categories} />
      </div>
    </>
  );
}
