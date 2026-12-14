import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../state/AuthContext.jsx';
import { label } from '../rules.js';

export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => setOpen(false), [pathname]);

  function signOut() {
    navigate('/login', { replace: true });
    logout();
  }

  return (
    <>
      <nav className="navbar navbar-expand-md navbar-dark brand-bar">
        <div className="container">
          <Link className="navbar-brand fw-bold" to="/"><i className="bi bi-tools me-2" />FixFlow</Link>
          <button type="button" className="navbar-toggler" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span className="navbar-toggler-icon" />
          </button>
          <div className={`collapse navbar-collapse ${open ? 'show' : ''}`}>
            <div className="navbar-nav me-auto">
              <NavLink className="nav-link" to="/" end>Dashboard</NavLink>
              <NavLink className="nav-link" to="/requests" end>Requests</NavLink>
              {user.role === 'REQUESTER' && <NavLink className="nav-link" to="/requests/new">New request</NavLink>}
              {user.role === 'DISPATCHER' && <NavLink className="nav-link" to="/categories">Categories</NavLink>}
            </div>
            <span className="navbar-text me-md-3 d-block">
              {user.fullName} <span className="badge text-bg-light ms-1">{label(user.role)}</span>
            </span>
            <button type="button" className="btn btn-sm btn-outline-light my-2 my-md-0" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </nav>
      <main className="container py-4">
        <Outlet />
      </main>
    </>
  );
}
