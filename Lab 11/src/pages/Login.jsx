import { useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';

export default function Login() {
  const { user, login } = useStore();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [validated, setValidated] = useState(false);
  const [error, setError] = useState('');

  // only follow paths inside this app
  const requested = params.get('next') || '/';
  const next = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';
  if (user) return <Navigate to={next} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setValidated(true);
    if (!e.currentTarget.checkValidity()) return;
    try { await login(email, password); } catch (ex) { setError(ex.message); }
  }

  return (
    <main className="flex-grow-1 d-flex align-items-center py-5">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-md-7 col-lg-4">
            <div className="card border-0 shadow-lg rounded-4">
              <div className="card-body p-4 p-md-5">
                <div className="text-center mb-4">
                  <i className="bi bi-box-arrow-in-right display-5 text-primary" />
                  <h1 className="h3 fw-bold mt-2">Welcome back</h1>
                  <p className="text-body-secondary mb-0">Log in to continue shopping.</p>
                </div>
                {next === '/checkout' && <div className="alert alert-info small" role="status"><i className="bi bi-lock" /> Please log in to continue to checkout.</div>}
                {error && <div className="alert alert-danger" role="alert">{error}</div>}
                <form noValidate className={validated ? 'was-validated' : ''} onSubmit={onSubmit}>
                  <div className="form-floating mb-3">
                    <input type="email" className="form-control" id="email" placeholder="Email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <label htmlFor="email">Email address</label>
                    <div className="invalid-feedback">Please enter your email.</div>
                  </div>
                  <div className="input-group mb-3 has-validation">
                    <div className="form-floating">
                      <input type={show ? 'text' : 'password'} className="form-control" id="password" placeholder="Password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
                      <label htmlFor="password">Password</label>
                    </div>
                    <button className="btn btn-outline-secondary" type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
                      <i className={`bi ${show ? 'bi-eye-slash' : 'bi-eye'}`} />
                    </button>
                    <div className="invalid-feedback">Please enter your password.</div>
                  </div>
                  <div className="d-flex justify-content-between align-items-center mb-4">
                    <div className="form-check">
                      <input className="form-check-input" type="checkbox" id="remember" defaultChecked />
                      <label className="form-check-label small" htmlFor="remember">Remember me</label>
                    </div>
                    <span className="small text-primary" title="Demo store: create a new account instead.">Forgot password?</span>
                  </div>
                  <button className="btn btn-primary btn-lg w-100 fw-semibold" type="submit">Log in</button>
                </form>
                <div className="text-center my-3 small text-body-secondary">or</div>
                <Link to={'/signup?next=' + encodeURIComponent(next)} className="btn btn-outline-dark w-100">Create a new account</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
