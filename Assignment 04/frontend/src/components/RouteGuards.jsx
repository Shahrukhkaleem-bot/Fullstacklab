import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../state/AuthContext.jsx';
import { Loading } from './Ui.jsx';

export function RequireAuth() {
  const { status, notice } = useAuth();
  const location = useLocation();
  if (status === 'checking') return <Loading />;
  if (status === 'in') return <Outlet />;
  // Remember the page only for visitors and expired sessions, not after "Sign out".
  const from = notice || location.key === 'default' ? location.pathname + location.search : undefined;
  return <Navigate to="/login" replace state={{ from }} />;
}

export function GuestOnly() {
  const { status } = useAuth();
  const location = useLocation();
  return status === 'in' ? <Navigate to={location.state?.from ?? '/'} replace /> : <Outlet />;
}

export function RequireRole({ role }) {
  const { user } = useAuth();
  if (user.role === role) return <Outlet />;
  return <div className="alert alert-warning">Your role cannot open this page.</div>;
}
