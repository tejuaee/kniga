import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordField, TextField } from '../components/Fields';

const offline = () => new ApiError(0, 'Could not reach Kniga. Check your connection.');

/** `/forgot`: ask for a reset link. */
export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sentTo, setSentTo] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api('/auth/forgot', 'POST', { email: email.trim() });
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof ApiError ? err : offline());
    } finally {
      setBusy(false);
    }
  };

  if (sentTo)
    return (
      <AuthLayout>
        <div className="auth-form">
          <p className="eyebrow">Check your inbox</p>
          <h1 className="serif-title serif-title--xl">Reset link sent</h1>
          <p className="lead">
            If <strong>{sentTo}</strong> has a Kniga account, a link to choose a new password is on its way. It works
            once and expires in an hour.
          </p>
          <Link className="btn btn--secondary btn--block" to="/login">
            Back to log in
          </Link>
        </div>
      </AuthLayout>
    );

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="auth-form">
        <div className="auth-form__intro">
          <p className="eyebrow">Forgot your password?</p>
          <h1 className="serif-title serif-title--xl">Reset your password</h1>
          <p className="lead">Enter the email you signed up with and we'll send you a link to choose a new one.</p>
        </div>
        {error && !Object.keys(error.fields).length && (
          <p className="form-error" role="alert">
            {error.message}
          </p>
        )}
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          autoComplete="email"
          placeholder="you@example.com"
          error={error?.fields.email}
          autoFocus
        />
        <button className="btn btn--primary btn--block" disabled={busy || !email.trim()}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
        <p className="auth-form__switch">
          Remembered it? <Link to="/login">Log in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

/** `/reset?token=…`: choose a new password. */
export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (password !== confirm) return setError(new ApiError(400, '', { confirm: "The passwords don't match." }));
    setBusy(true);
    try {
      await api('/auth/reset', 'POST', { token, password });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err : offline());
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <AuthLayout>
        <div className="auth-form">
          <p className="eyebrow">Password changed</p>
          <h1 className="serif-title serif-title--xl">You're all set</h1>
          <p className="lead">Your new password is saved, and you've been logged out everywhere. Log in to continue.</p>
          {/* A full page load so the app forgets the session that was just ended. */}
          <a className="btn btn--primary btn--block" href="/login">
            Log in
          </a>
        </div>
      </AuthLayout>
    );

  if (!token)
    return (
      <AuthLayout>
        <div className="auth-form">
          <p className="eyebrow">Reset password</p>
          <h1 className="serif-title serif-title--xl">This link is incomplete</h1>
          <p className="lead">Open the link from your email again, or ask for a new one.</p>
          <Link className="btn btn--secondary btn--block" to="/forgot">
            Get a new link
          </Link>
        </div>
      </AuthLayout>
    );

  return (
    <AuthLayout>
      <form onSubmit={submit} noValidate className="auth-form">
        <div className="auth-form__intro">
          <p className="eyebrow">Reset password</p>
          <h1 className="serif-title serif-title--xl">Choose a new password</h1>
          <p className="lead">You'll be logged out on every device once it's saved.</p>
        </div>
        {error?.message && !Object.keys(error.fields).length && (
          <p className="form-error" role="alert">
            {error.message} <Link to="/forgot">Get a new link</Link>
          </p>
        )}
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint="At least 8 characters, with a letter and a number."
          error={error?.fields.password}
          autoFocus
        />
        <PasswordField
          label="Confirm new password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          error={error?.fields.confirm}
        />
        <button className="btn btn--primary btn--block" disabled={busy || !password}>
          {busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </AuthLayout>
  );
}
