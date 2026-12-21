import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { loadChristmasFonts } from '../theme';

/** @typedef {import('../theme').Theme} Theme */

// Clothbound colours for the Christmas preview's little shelf.
const SHELF = ['#5a3a3e', '#364a40', '#6e5d40', '#3b4851'];

const THEMES = /** @type {const} */ ([
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'christmas', label: 'Christmas' },
]);

/** Switches the signed-in reader's theme and saves it on the account. */
function useTheme() {
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  /** @param {Theme} theme */
  const choose = async (theme) => {
    setBusy(true);
    try {
      await api('/account/theme', 'PUT', { theme });
      await refresh();
    } finally {
      setBusy(false);
    }
  };
  return { theme: /** @type {Theme} */ (user?.theme ?? 'light'), busy, choose };
}

/**
 * Light / Dark / Christmas for the avatar menu and the phone menu. Christmas shows once it is unlocked.
 * @param {{ menuitem?: boolean }} props
 */
export function ThemeMenuPicker({ menuitem = false }) {
  const { user } = useAuth();
  const { theme, busy, choose } = useTheme();
  if (!user) return null;
  const options = THEMES.filter((t) => t.id !== 'christmas' || user.christmasUnlocked);
  return (
    <div className="theme-menu" role={menuitem ? 'group' : undefined} aria-label="Theme">
      <span className="theme-menu__label">Theme</span>
      <div className="theme-menu__options">
        {options.map((t) => (
          <button
            key={t.id}
            type="button"
            role={menuitem ? 'menuitemradio' : 'radio'}
            aria-checked={theme === t.id}
            className={`theme-menu__opt theme-menu__opt--${t.id}`}
            onClick={() => choose(t.id).catch(() => {})}
            disabled={busy}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ChristmasPreview() {
  return (
    <div
      className="xmas-preview"
      role="img"
      aria-label="Preview of Christmas Mode: Kniga in calm deep pine and dusty wine, with a faint fir branch"
    >
      <div className="xmas-preview__nav" aria-hidden="true">
        <span className="xmas-preview__logo">Kniga</span>
        <b>Home</b>
        <span>Diary</span>
        <span>Profile</span>
      </div>
      <div className="xmas-preview__hero" aria-hidden="true">
        <p className="xmas-preview__eyebrow">✦ The December Edition</p>
        <p className="xmas-preview__title">
          Welcome back,
          <br />
          <em>reader.</em>
        </p>
      </div>
      <div className="xmas-preview__paper" aria-hidden="true">
        <p className="xmas-preview__label">✦ Recent logs</p>
        <div className="xmas-preview__books">
          {SHELF.map((c) => (
            <span
              key={c}
              className="xmas-preview__book"
              style={/** @type {import('react').CSSProperties} */ ({ '--c': c })}
            >
              <i />
            </span>
          ))}
        </div>
      </div>
      <span className="xmas-preview__seal" aria-hidden="true">
        2027
        <br />
        Edition
      </span>
    </div>
  );
}

/** Settings → Appearance: Light, Dark (free) or Christmas ($1 once, then yours to switch to whenever). */
export function AppearanceCard() {
  const { user, refresh } = useAuth();
  const { theme, busy: switching, choose } = useTheme();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(/** @type {string | null} */ (null));
  const [devUnlock, setDevUnlock] = useState(false);
  // Off until the server says a payment provider is connected, so the button never promises what it can't do.
  const [checkoutAvailable, setCheckoutAvailable] = useState(false);

  useEffect(loadChristmasFonts, []);
  useEffect(() => {
    api('/account/christmas-mode')
      .then((r) => {
        setDevUnlock(Boolean(r.devUnlock));
        setCheckoutAvailable(Boolean(r.checkoutAvailable));
      })
      .catch(() => {});
  }, []);

  /** @param {Theme} next */
  const pick = async (next) => {
    setNotice(null);
    if (next === 'christmas' && !user.christmasUnlocked) {
      document.getElementById('christmas-offer')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    try {
      await choose(next);
    } catch (err) {
      setNotice(err instanceof ApiError && err.message ? err.message : 'Could not reach Kniga.');
    }
  };

  // Local development only: the server offers this route only with npm run dev, never in production.
  const unlockForFree = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await api('/account/christmas-mode/dev-unlock', 'POST', {});
      await refresh();
    } catch (err) {
      setNotice(err instanceof ApiError && err.message ? err.message : 'Could not reach Kniga.');
    } finally {
      setBusy(false);
    }
  };

  const buy = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const { url } = await api('/account/christmas-mode/checkout', 'POST', {});
      // A real checkout page; access is granted only after the server verifies the payment.
      if (url) window.location.assign(url);
    } catch (err) {
      setNotice(
        err instanceof ApiError && err.message
          ? `${err.message} You have not been charged.`
          : 'Could not reach Kniga. You have not been charged.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card-section settings-card appearance-card">
      <h2 className="section-title">Appearance</h2>
      <p className="muted small settings-card__description">Saved on your account, so every device follows it.</p>

      <div className="theme-picker" role="radiogroup" aria-label="Theme">
        {THEMES.map((t) => {
          const locked = t.id === 'christmas' && !user.christmasUnlocked;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={theme === t.id}
              className={`theme-tile theme-tile--${t.id}`}
              onClick={() => pick(t.id)}
              disabled={switching}
            >
              <span className="theme-tile__swatch" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="theme-tile__name">
                {t.label}
                {t.id === 'christmas' && <span className="xmas-premium">{locked ? '$1' : '✦ Yours'}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {!user.christmasUnlocked && (
        <div className="xmas-card__body" id="christmas-offer">
          <div className="xmas-card__pitch">
            <span className="xmas-premium">✦ Premium</span>
            <h3>
              The <em>December</em> Edition
            </h3>
            <p className="muted small">
              A calm, dark Kniga for winter evenings: deep pine and dusty wine, cloth-bound covers, and a faint fir
              branch and snow in the background. Your diary, reviews and lists stay exactly where they are.
            </p>
            <ul>
              <li>One payment, never a subscription.</li>
              <li>Switch to it, or back, whenever you like.</li>
              <li>Follows your account to every device.</li>
            </ul>
            <div className="xmas-buy">
              {checkoutAvailable ? (
                <>
                  <button type="button" className="btn btn--xmas" onClick={buy} disabled={busy}>
                    <strong>$1.00</strong> — Unlock Christmas Mode
                  </button>
                  <p className="xmas-buy__note">One-time purchase. You won't be charged again.</p>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn--xmas" disabled>
                    <strong>$1.00</strong> — Not on sale yet
                  </button>
                  <p className="xmas-buy__note">Payments open soon. Nothing is charged until then.</p>
                </>
              )}
            </div>
            {devUnlock && (
              <button type="button" className="link-btn xmas-dev-unlock" onClick={unlockForFree} disabled={busy}>
                Developer: unlock for free (local server only)
              </button>
            )}
          </div>
          <ChristmasPreview />
        </div>
      )}
      {notice && (
        <p className="xmas-notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
