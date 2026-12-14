import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthCard from '../components/AuthCard.jsx';
import { Field } from '../components/Ui.jsx';
import { emailError, passwordError } from '../rules.js';
import { useAuth } from '../state/AuthContext.jsx';

const DEMO = ['requester1', 'technician1', 'dispatcher'];

export default function Login() {
  const { login, notice } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    const found = { email: emailError(form.email), password: passwordError(form.password) };
    setErrors(found);
    setFailure('');
    if (found.email || found.password) return;
    setBusy(true);
    try {
      await login(form.email, form.password);
    } catch (error) {
      setFailure(error.message);
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Sign in" subtitle="Campus maintenance and service dispatch">
      {(failure || notice) && <div className="alert alert-danger" role="alert">{failure || notice}</div>}
      <form onSubmit={submit} noValidate>
        <Field label="Email" name="email" type="email" autoComplete="username" value={form.email} onChange={change} error={errors.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" value={form.password} onChange={change} error={errors.password} />
        <button type="submit" className="btn btn-brand w-100" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="text-center mt-3 mb-2">New here? <Link to="/register">Create a requester account</Link></p>
      <p className="small text-muted text-center mb-0">
        Demo accounts:{' '}
        {DEMO.map((name) => (
          <button key={name} type="button" className="btn btn-link btn-sm p-0 me-2" onClick={() => setForm({ ...form, email: `${name}@fixflow.test` })}>{name}</button>
        ))}
      </p>
    </AuthCard>
  );
}
