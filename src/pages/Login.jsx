import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '../api';
import { useAuth } from '../auth';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordField, TextField } from '../components/Fields';
import { GoogleButton, GOOGLE_ERRORS } from '../components/GoogleButton';

export function Login() {
  const { login, devGuestLogin } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [params] = useSearchParams();
  const [error, setError] = useState(() => {
    const code = params.get('error');
    return code ? new ApiError(0, GOOGLE_ERRORS[code] ?? GOOGLE_ERRORS.google_failed) : null;
  });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(identifier.trim(), password, remember);
      // <GuestOnly> redirects to ?next= or home once the user is set.
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Could not reach Kniga. Check your connection.'));
      setBusy(false);
    }
  };

  // DEV ONLY: skip the form and use the shared dummy guest account.
  const guest = async (admin) => {
    setBusy(true);
    setError(null);
    try {
      await devGuestLogin(admin);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Could not reach Kniga. Check your connection.'));
      setBusy(false);
    }
  };

  return (
    <AuthLayout backdrop>
      <form onSubmit={submit} noValidate className="auth-form">
        <div className="auth-form__intro">
          <p className="eyebrow">Welcome back</p>
          <h1 className="serif-title serif-title--xl">Log in to your shelves</h1>
          <p className="lead">Pick up where you left off — your diary, ratings and reviews are waiting.</p>
        </div>
        {error && !Object.keys(error.fields).length && (
          <p className="form-error" role="alert">
            {error.message}
          </p>
        )}
        <TextField
          label="Email or username"
          value={identifier}
          onChange={setIdentifier}
          autoComplete="username"
          placeholder="you@example.com"
          error={error?.fields.identifier}
          autoFocus
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
          error={error?.fields.password}
        />
        <div className="auth-form__row">
          <label className="check">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>Keep me logged in</span>
          </label>
          <Link to="/forgot" className="small">
            Forgot password?
          </Link>
        </div>
        <button className="btn btn--primary btn--block" disabled={busy}>
          {busy ? 'Logging in…' : 'Log in'}
        </button>
        <GoogleButton />
        {import.meta.env.DEV && (
          <>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => guest(false)} disabled={busy}>
              Continue as dev guest
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => guest(true)} disabled={busy}>
              Continue as dev admin
            </button>
          </>
        )}
        <p className="auth-form__switch">
          New to Kniga? <Link to="/signup">Create an account</Link>
        </p>
      </form>
    </AuthLayout>
  );
}
