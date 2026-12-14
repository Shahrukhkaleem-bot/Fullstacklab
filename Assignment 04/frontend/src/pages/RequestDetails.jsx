import { Link, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import RequestActions from '../components/RequestActions.jsx';
import { ErrorBox, Loading, PriorityBadge, StatusBadge } from '../components/Ui.jsx';
import { formatDate, label } from '../rules.js';
import { useAuth } from '../state/AuthContext.jsx';
import { useLoad } from '../useLoad.js';

export default function RequestDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const page = useLoad(async () => {
    const path = `/requests/${encodeURIComponent(id)}`;
    const [request, context, technicians] = await Promise.all([
      api(path), api(`${path}/context`), user.role === 'DISPATCHER' ? api('/users/technicians') : [],
    ]);
    return { request, context, technicians };
  }, `request-${id}`);

  if (page.loading) return <Loading />;
  if (!page.data) return <ErrorBox error={page.error} onRetry={page.reload} />;
  const { request, context, technicians } = page.data;
  const name = (userId) => context.people.find((person) => person.id === userId)?.fullName ?? `User ${userId}`;

  return (
    <>
      <Link to="/requests" className="small"><i className="bi bi-arrow-left me-1" />All requests</Link>
      <div className="d-flex flex-wrap align-items-center gap-2 my-2">
        <h1 className="h3 mb-0 me-2">#{request.id} {request.title}</h1>
        <StatusBadge status={request.status} /> <PriorityBadge priority={request.priority} />
      </div>
      <ErrorBox error={page.error} onRetry={page.reload} />

      <div className="row g-3">
        <div className="col-lg-7">
          <div className="card mb-3">
            <div className="card-body">
              <p className="pre-line">{request.description}</p>
              <dl className="row mb-0 small">
                <dt className="col-sm-4">Category</dt><dd className="col-sm-8">{context.categoryName}</dd>
                <dt className="col-sm-4">Location</dt><dd className="col-sm-8">{request.building}, room {request.room}</dd>
                <dt className="col-sm-4">Requested by</dt><dd className="col-sm-8">{name(request.requesterId)}</dd>
                <dt className="col-sm-4">Technician</dt><dd className="col-sm-8">{request.assignment ? name(request.assignment.technicianId) : 'Not assigned'}</dd>
                <dt className="col-sm-4">Created</dt><dd className="col-sm-8">{formatDate(request.createdAt)}</dd>
                <dt className="col-sm-4">Last update</dt><dd className="col-sm-8">{formatDate(request.updatedAt)}</dd>
              </dl>
            </div>
          </div>
          {request.feedback && (
            <div className="card mb-3">
              <div className="card-header">Feedback</div>
              <div className="card-body">
                <div className="text-warning" aria-label={`${request.feedback.rating} out of 5`}>{'★'.repeat(request.feedback.rating)}{'☆'.repeat(5 - request.feedback.rating)}</div>
                <p className="mb-0">{request.feedback.comment ?? 'No comment.'}</p>
              </div>
            </div>
          )}
        </div>

        <div className="col-lg-5">
          <RequestActions key={`${request.id}-${request.status}`} request={request} technicians={technicians} onDone={page.reload} />
          <div className="card">
            <div className="card-header">History</div>
            <ul className="list-group list-group-flush">
              {request.history.map((event) => (
                <li className="list-group-item" key={event.id}>
                  <div className="d-flex justify-content-between gap-2">
                    <span><StatusBadge status={event.newStatus} /> <span className="small">by {name(event.actorId)}</span></span>
                    <span className="small text-muted text-nowrap">{formatDate(event.timestamp)}</span>
                  </div>
                  {event.oldStatus && <div className="small text-muted">{label(event.oldStatus)} → {label(event.newStatus)}</div>}
                  {event.note && <div className="small fst-italic mt-1">“{event.note}”</div>}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
