import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';

const LINKS = [
  { to: '/', label: 'Home', active: (l) => l.pathname === '/' && !l.hash },
  { to: '/#shop', label: 'Shop', active: (l) => l.hash === '#shop' },
  { to: '/#reviews', label: 'Reviews', active: (l) => l.hash === '#reviews' },
  { to: '/cart', label: 'Cart', active: (l) => l.pathname === '/cart' }
];

export default function Navbar() {
  const { user, logout, myOrders, cartCount } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [leaving, setLeaving] = useState(false);

  // Leave the current page before logging out, so a protected page
  // such as checkout does not redirect to the login screen first.
  useEffect(() => {
    if (leaving && location.pathname === '/') { logout(); setLeaving(false); }
  }, [leaving, location.pathname]);

  useEffect(() => { setSearch(params.get('q') || ''); }, [params]);
  useEffect(() => { setMenuOpen(false); setAccountOpen(false); }, [location.key]);

  function onSearch(e) {
    e.preventDefault();
    const q = search.trim();
    navigate({ pathname: '/', search: q ? '?q=' + encodeURIComponent(q) : '', hash: '#shop' });
  }

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark sticky-top shadow-sm">
      <div className="container">
        <Link className="navbar-brand fw-bold" to="/"><i className="bi bi-cpu text-warning" /> Tech<span className="text-warning">Nest</span></Link>
        <button className="navbar-toggler" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          <span className="navbar-toggler-icon" />
        </button>
        <div className={`collapse navbar-collapse ${menuOpen ? 'show' : ''}`}>
          <ul className="navbar-nav me-auto mb-2 mb-lg-0">
            {LINKS.map((link) => (
              <li className="nav-item" key={link.to}>
                <Link className={`nav-link ${link.active(location) ? 'active fw-semibold' : ''}`} to={link.to}>{link.label}</Link>
              </li>
            ))}
          </ul>
          <form className="d-flex me-lg-3 mb-2 mb-lg-0" role="search" onSubmit={onSearch}>
            <input className="form-control form-control-sm" type="search" placeholder="Search products" aria-label="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          </form>
          <div className="d-flex gap-2 align-items-center">
            <Link to="/cart" className="btn btn-light position-relative" aria-label="Cart">
              <i className="bi bi-cart3" />
              {cartCount > 0 && <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">{cartCount}</span>}
            </Link>
            {user ? (
              <div className="dropdown">
                <button className="btn btn-outline-light dropdown-toggle" aria-expanded={accountOpen} onClick={() => setAccountOpen(!accountOpen)}>
                  <i className="bi bi-person-circle" /> {user.name.split(' ')[0]}
                </button>
                {accountOpen && (
                  <ul className="dropdown-menu dropdown-menu-end show" data-bs-popper="static">
                    <li><h6 className="dropdown-header">{user.email}</h6></li>
                    <li><span className="dropdown-item-text small">Orders placed: <b>{myOrders.length}</b></span></li>
                    <li><hr className="dropdown-divider" /></li>
                    <li>
                      <button className="dropdown-item text-danger" onClick={() => { setLeaving(true); setAccountOpen(false); navigate('/'); }}>
                        <i className="bi bi-box-arrow-right" /> Log out
                      </button>
                    </li>
                  </ul>
                )}
              </div>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline-light">Log in</Link>
                <Link to="/signup" className="btn btn-warning fw-semibold">Sign up</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
