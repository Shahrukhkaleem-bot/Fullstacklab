import { Link } from 'react-router-dom';
import { formatDate } from '../rules.js';
import { PriorityBadge, StatusBadge } from './Ui.jsx';

export default function RequestTable({ requests, categories = [] }) {
  const names = new Map(categories.map((category) => [category.id, category.name]));
  if (!requests.length) return <p className="text-muted text-center py-4 mb-0">No requests found.</p>;
  return (
    <div className="table-responsive">
      <table className="table table-hover align-middle mb-0">
        <thead><tr><th>#</th><th>Title</th><th>Category</th><th>Location</th><th>Priority</th><th>Status</th><th>Created</th></tr></thead>
        <tbody>
          {requests.map((request) => (
            <tr key={request.id}>
              <td>{request.id}</td>
              <td><Link className="fw-semibold" to={`/requests/${request.id}`}>{request.title}</Link></td>
              <td>{names.get(request.categoryId) ?? <span className="text-muted">Inactive</span>}</td>
              <td>{request.building}, {request.room}</td>
              <td><PriorityBadge priority={request.priority} /></td>
              <td><StatusBadge status={request.status} /></td>
              <td className="text-nowrap small">{formatDate(request.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
