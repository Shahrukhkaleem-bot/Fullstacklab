import { useState } from 'react';
import { Link } from 'react-router-dom';
import AuthCard from '../components/AuthCard.jsx';
import { Field } from '../components/Ui.jsx';
import { emailError, lengthError, passwordError } from '../rules.js';
import { useAuth } from '../state/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    const found = {
      fullName: lengthError(form.fullName, 3, 80, 'Full name'),
      email: emailError(form.email),
      password: passwordError(form.password),
      confirm: form.confirm === form.password ? '' : 'Passwords do not match',
    };
    setErrors(found);
    setFailure('');
    if (Object.values(found).some(Boolean)) return;
    setBusy(true);
    try {
      await register(form.fullName, form.email, form.password);
    } catch (error) {
      setFailure(error.message);
      setBusy(false);
    }
  }

  const input = (name, text, type, autoComplete) => (
    <Field label={text} name={name} type={type} autoComplete={autoComplete} value={form[name]} onChange={change} error={errors[name]} />
  );

  return (
    <AuthCard title="Create account" subtitle="Report faults on campus and follow their repair">
      {failure && <div className="alert alert-danger" role="alert">{failure}</div>}
      <form onSubmit={submit} noValidate>
        {input('fullName', 'Full name', 'text', 'name')}
        {input('email', 'Email', 'email', 'email')}
        {input('password', 'Password', 'password', 'new-password')}
        {input('confirm', 'Confirm password', 'password', 'new-password')}
        <button type="submit" className="btn btn-brand w-100" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
      </form>
      <p className="text-center mt-3 mb-0">Already registered? <Link to="/login">Sign in</Link></p>
    </AuthCard>
  );
}
