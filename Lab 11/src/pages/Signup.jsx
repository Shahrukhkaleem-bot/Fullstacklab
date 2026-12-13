import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { useStore } from '../context/StoreContext.jsx';

const LEVELS = [['0%', 'bg-danger', 'Too short'], ['25%', 'bg-danger', 'Weak'], ['50%', 'bg-warning', 'Fair'], ['75%', 'bg-info', 'Good'], ['90%', 'bg-success', 'Strong'], ['100%', 'bg-success', 'Very strong']];

const strength = (v) => [v.length >= 6, v.length >= 10, /[A-Z]/.test(v) && /[a-z]/.test(v), /\d/.test(v), /[^A-Za-z0-9]/.test(v)].filter(Boolean).length;

export default function Signup() {
  const { user, signup } = useStore();
  const [params] = useSearchParams();
  const [fields, setFields] = useState({ name: '', email: '', password: '', confirm: '' });
  const [validated, setValidated] = useState(false);
  const [error, setError] = useState('');
  const confirmRef = useRef(null);
  const bind = (key) => ({ id: key, value: fields[key], onChange: (e) => setFields({ ...fields, [key]: e.target.value }) });

  useEffect(() => {
    confirmRef.current?.setCustomValidity(fields.confirm && fields.confirm !== fields.password ? 'mismatch' : '');
  }, [fields.password, fields.confirm]);

  const requested = params.get('next') || '/';
  const next = requested.startsWith('/') && !requested.startsWith('//') ? requested : '/';
  if (user) return <Navigate to={next} replace />;

  async function onSubmit(e) {
    e.preventDefault();
    setValidated(true);
    if (!e.currentTarget.checkValidity()) return;
    try { await signup(fields); } catch (ex) { setError(ex.message); }
  }

  const [width, color, label] = LEVELS[strength(fields.password)];

  return (
    <main className="flex-grow-1 d-flex align-items-center py-5">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-md-8 col-lg-5">
            <div className="card border-0 shadow-lg rounded-4">
              <div className="card-body p-4 p-md-5">
                <div className="text-center mb-4">
                  <i className="bi bi-person-plus display-5 text-warning" />
                  <h1 className="h3 fw-bold mt-2">Create your account</h1>
                  <p className="text-body-secondary mb-0">Join TechNest to save your cart and check out faster.</p>
                </div>
                {error && <div className="alert alert-danger" role="alert">{error}</div>}
                <form noValidate className={validated ? 'was-validated' : ''} onSubmit={onSubmit}>
                  <div className="form-floating mb-3">
                    <input type="text" className="form-control" placeholder="Full name" required minLength="3" maxLength="40" autoComplete="name" {...bind('name')} />
                    <label htmlFor="name">Full name</label>
                    <div className="invalid-feedback">Please enter your name (at least 3 characters).</div>
                  </div>
                  <div className="form-floating mb-3">
                    <input type="email" className="form-control" placeholder="Email" required autoComplete="email" {...bind('email')} />
                    <label htmlFor="email">Email address</label>
                    <div className="invalid-feedback">Please enter a valid email address.</div>
                  </div>
                  <div className="form-floating mb-1">
                    <input type="password" className="form-control" placeholder="Password" required minLength="6" autoComplete="new-password" {...bind('password')} />
                    <label htmlFor="password">Password</label>
                    <div className="invalid-feedback">Password must be at least 6 characters.</div>
                  </div>
                  <div className="progress mb-1" style={{ height: 5 }}><div className={`progress-bar ${color}`} style={{ width }} /></div>
                  <div className="form-text mb-3">{fields.password ? `Strength: ${label}` : 'Use 6+ characters with a mix of letters and numbers.'}</div>
                  <div className="form-floating mb-3">
                    <input ref={confirmRef} type="password" className="form-control" placeholder="Confirm password" required autoComplete="new-password" {...bind('confirm')} />
                    <label htmlFor="confirm">Confirm password</label>
                    <div className="invalid-feedback">Passwords do not match.</div>
                  </div>
                  <div className="form-check mb-4">
                    <input className="form-check-input" type="checkbox" id="terms" required />
                    <label className="form-check-label small" htmlFor="terms">I agree to the Terms and Privacy Policy</label>
                    <div className="invalid-feedback">You must agree before signing up.</div>
                  </div>
                  <button className="btn btn-warning btn-lg w-100 fw-semibold" type="submit">Create account</button>
                </form>
                <p className="text-center small mt-4 mb-0">Already have an account? <Link to={'/login?next=' + encodeURIComponent(next)} className="fw-semibold">Log in</Link></p>
              </div>
            </div>
            <p className="text-center small text-white-50 mt-3"><i className="bi bi-info-circle" /> Demo store: accounts are saved only in this browser.</p>
          </div>
        </div>
      </div>
    </main>
  );
}
