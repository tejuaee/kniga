import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { PasswordField, TextField } from '../components/Fields';
import { STATUS_TEXT } from './CriticRequest';
import { AppearanceCard } from '../components/Appearance';

const offline = () => new ApiError(0, 'Could not reach Kniga. Check your connection.');

/**
 * One settings card: a form that sends one request, then shows "Saved" or the errors.
 * @param {object} props
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {string} props.submitLabel
 * @param {boolean} [props.danger]
 * @param {boolean} [props.disabled]
 * @param {() => Promise<string | void>} props.onSubmit  resolves to the success message
 * @param {(error: ApiError | null) => import('react').ReactNode} props.children  the fields, given the last error
 */
function SettingsCard({ title, description, submitLabel, danger = false, disabled = false, onSubmit, children }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(/** @type {ApiError | null} */ (null));
  const [saved, setSaved] = useState(/** @type {string | null} */ (null));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);
    try {
      setSaved((await onSubmit()) || 'Saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err : offline());
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`card-section settings-card${danger ? ' settings-card--danger' : ''}`}>
      <form onSubmit={submit} noValidate className="settings-form">
        <div>
          <h2 className="section-title">{title}</h2>
          {description && <p className="muted small settings-card__description">{description}</p>}
        </div>
        {error && error.message && !Object.keys(error.fields).length && (
          <p className="form-error" role="alert">
            {error.message}
          </p>
        )}
        {children(error)}
        <div className="settings-form__foot">
          {saved && (
            <span className="settings-form__saved" role="status">
              {saved}
            </span>
          )}
          <button className={`btn btn--sm ${danger ? 'btn--danger' : 'btn--primary'}`} disabled={busy || disabled}>
            {busy ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </section>
  );
}

/** Critic verification: where the reader's request stands, and a link to the form. */
function CriticCard() {
  const [state, setState] = useState(null);
  useEffect(() => {
    api('/critic-requests/mine')
      .then(setState)
      .catch(() => {});
  }, []);
  if (!state) return null;
  const status = state.request && STATUS_TEXT[state.request.status];
  return (
    <section className="card-section settings-card">
      <div className="section-head">
        <h2 className="section-title">Critic verification</h2>
        {status && <span className={`status-pill status-pill--${state.request.status}`}>{status.label}</span>}
      </div>
      <p className="muted small">
        {state.role !== 'reader'
          ? `Your account is verified (${state.role}).`
          : status
            ? status.text
            : 'Write reviews for a paper, magazine or blog? Ask for a critic badge.'}
      </p>
      <div className="settings-form__foot">
        <Link to="/critic" className="btn btn--ghost btn--sm">
          {state.canApply ? (state.request ? 'Send a new request' : 'Request verification') : 'View request'}
        </Link>
      </div>
    </section>
  );
}

/** `/settings`: username, email, password, appearance (theme), critic verification, delete account. */
export function Settings() {
  const { user, refresh } = useAuth();
  const [username, setUsername] = useState(user.username);
  const [email, setEmail] = useState(user.email);
  const [emailPassword, setEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletePassword, setDeletePassword] = useState('');

  return (
    <div className="page settings-page">
      <section>
        <p className="eyebrow">Your account</p>
        <h1 className="serif-title serif-title--xl">Settings</h1>
      </section>

      <SettingsCard
        title="Username"
        description="Your profile lives at /u/username. Old links stop working when you change it."
        submitLabel="Change username"
        disabled={!username.trim() || username.trim() === user.username}
        onSubmit={async () => {
          await api('/account/username', 'PUT', { username: username.trim() });
          await refresh();
          return 'Username changed.';
        }}
      >
        {(error) => (
          <TextField
            label="Username"
            value={username}
            onChange={setUsername}
            autoComplete="username"
            hint="3–20 letters, numbers or underscores."
            error={error?.fields.username}
          />
        )}
      </SettingsCard>

      <SettingsCard
        title="Email"
        description={
          user.emailVerified
            ? 'We send password resets here. A new address has to be confirmed again.'
            : 'This address is not confirmed yet. Check your inbox for the link.'
        }
        submitLabel="Change email"
        disabled={!email.trim() || email.trim().toLowerCase() === user.email}
        onSubmit={async () => {
          await api('/account/email', 'PUT', { email: email.trim(), currentPassword: emailPassword });
          setEmailPassword('');
          await refresh();
          return 'Email changed. We sent a confirmation link to the new address.';
        }}
      >
        {(error) => (
          <>
            <TextField
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              autoComplete="email"
              error={error?.fields.email}
            />
            {user.hasPassword && (
              <PasswordField
                label="Current password"
                value={emailPassword}
                onChange={setEmailPassword}
                autoComplete="current-password"
                error={error?.fields.currentPassword}
              />
            )}
          </>
        )}
      </SettingsCard>

      <SettingsCard
        title={user.hasPassword ? 'Password' : 'Set a password'}
        description={
          user.hasPassword
            ? "You'll stay logged in here; every other device is logged out."
            : 'You sign in with Google. Set a password to log in with your email or username too.'
        }
        submitLabel={user.hasPassword ? 'Change password' : 'Set password'}
        disabled={!newPassword || (user.hasPassword && !currentPassword)}
        onSubmit={async () => {
          if (newPassword !== confirmPassword)
            throw new ApiError(400, '', { confirmPassword: "The passwords don't match." });
          await api('/account/password', 'PUT', { currentPassword, newPassword });
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
          await refresh();
          return 'Password changed.';
        }}
      >
        {(error) => (
          <>
            {user.hasPassword && (
              <PasswordField
                label="Current password"
                value={currentPassword}
                onChange={setCurrentPassword}
                autoComplete="current-password"
                error={error?.fields.currentPassword}
              />
            )}
            <PasswordField
              label="New password"
              value={newPassword}
              onChange={setNewPassword}
              autoComplete="new-password"
              hint="At least 8 characters, with a letter and a number."
              error={error?.fields.newPassword}
            />
            <PasswordField
              label="Confirm new password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
              error={error?.fields.confirmPassword}
            />
          </>
        )}
      </SettingsCard>

      <AppearanceCard />

      <CriticCard />

      <SettingsCard
        title="Delete account"
        description="This removes your diary, reviews, lists, comments and follows for good. It can't be undone."
        submitLabel="Delete my account"
        danger
        disabled={deleteConfirm.trim().toLowerCase() !== user.username.toLowerCase()}
        onSubmit={async () => {
          await api('/account', 'DELETE', { confirm: deleteConfirm, currentPassword: deletePassword });
          // A full page load, so nothing of the deleted account stays in memory.
          window.location.assign('/login');
          return 'Account deleted.';
        }}
      >
        {(error) => (
          <>
            <TextField
              label={`Type ${user.username} to confirm`}
              value={deleteConfirm}
              onChange={setDeleteConfirm}
              autoComplete="off"
              error={error?.fields.confirm}
            />
            {user.hasPassword && (
              <PasswordField
                label="Current password"
                value={deletePassword}
                onChange={setDeletePassword}
                autoComplete="current-password"
                error={error?.fields.currentPassword}
              />
            )}
          </>
        )}
      </SettingsCard>
    </div>
  );
}
