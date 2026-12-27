import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { useLog } from '../log-context';
import { api, ApiError } from '../api';
import { Logo } from './Logo';
import { BellIcon, MenuIcon, PlusIcon, SearchIcon, XIcon } from './Icons';
import { NOTIFICATIONS_READ } from '../pages/Notifications';
import { ThemeMenuPicker } from './Appearance';

export function Nav() {
  const { user, logout } = useAuth();
  const { openLog } = useLog();
  const navigate = useNavigate();
  const location = useLocation();
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);

  // Close the menus when the page changes.
  useEffect(() => {
    setDrawer(false);
    setMenu(false);
  }, [location.pathname, location.search]);

  const signOut = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <>
      <header className={`nav${drawer ? ' nav--open' : ''}`}>
        <div className="nav__left">
          <button
            className="icon-btn nav__burger"
            onClick={() => setDrawer(!drawer)}
            aria-expanded={drawer}
            aria-controls="nav-drawer"
            aria-label={drawer ? 'Close menu' : 'Open menu'}
          >
            {drawer ? <XIcon size={22} /> : <MenuIcon />}
          </button>
          <Logo />
          <nav className="nav__links">
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/diary">Diary</NavLink>
            {user && <NavLink to={`/u/${user.username}`}>Profile</NavLink>}
          </nav>
        </div>
        <div className="nav__right">
          <NavSearch />
          <NotificationBell />
          <button className="btn btn--primary btn--sm nav__log" onClick={() => openLog()} aria-label="Log a book">
            <PlusIcon /> <span className="nav__log-text">Log</span>
          </button>
          <div className="user-menu">
            <button
              className="avatar"
              onClick={() => setMenu(!menu)}
              aria-haspopup="menu"
              aria-expanded={menu}
              aria-label="Your account"
            >
              {user?.avatarUrl ? <img src={user.avatarUrl} alt="" /> : user?.username[0].toUpperCase()}
            </button>
            {menu && (
              <div className="user-menu__pop" role="menu" onMouseLeave={() => setMenu(false)}>
                <p className="user-menu__name">{user?.username}</p>
                <NavLink to={`/u/${user?.username}`} role="menuitem" onClick={() => setMenu(false)}>
                  Profile
                </NavLink>
                <NavLink to="/diary" role="menuitem" onClick={() => setMenu(false)}>
                  Diary
                </NavLink>
                <NavLink to="/settings" role="menuitem" onClick={() => setMenu(false)}>
                  Settings
                </NavLink>
                <NavLink to="/patron" role="menuitem" onClick={() => setMenu(false)}>
                  {user?.patron ? 'Your reading stats' : 'Become a Patron'}
                </NavLink>
                <ThemeMenuPicker menuitem />
                {user?.role === 'admin' && (
                  <NavLink to="/admin" role="menuitem" onClick={() => setMenu(false)}>
                    Admin
                  </NavLink>
                )}
                <button role="menuitem" onClick={signOut}>
                  Log out
                </button>
              </div>
            )}
          </div>
        </div>
        {drawer && (
          // Any tap on a link closes the menu, even the page you're already on (the path doesn't change then).
          <nav
            id="nav-drawer"
            className="nav-drawer"
            aria-label="Menu"
            onClick={(e) => e.target instanceof Element && e.target.closest('a') && setDrawer(false)}
          >
            <NavSearch always />
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/diary">Diary</NavLink>
            {user && <NavLink to={`/u/${user.username}`}>Profile</NavLink>}
            {user && <NavLink to={`/u/${user.username}/lists`}>Lists</NavLink>}
            <NavLink to="/notifications">Notifications</NavLink>
            <NavLink to="/settings">Settings</NavLink>
            <NavLink to="/patron">{user?.patron ? 'Your reading stats' : 'Become a Patron'}</NavLink>
            <ThemeMenuPicker />
            {user?.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
            <button onClick={signOut}>Log out</button>
            <p className="nav-drawer__who muted small">Signed in as {user?.username}</p>
          </nav>
        )}
      </header>
      {drawer && <div className="nav-scrim" onClick={() => setDrawer(false)} aria-hidden="true" />}
      {user && !user.emailVerified && <VerifyBanner email={user.email} />}
    </>
  );
}

/** Bell with the number of unread notifications. Checks when you change page and once a minute. */
function NotificationBell() {
  const location = useLocation();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let alive = true;
    const check = () =>
      api('/notifications/unread-count')
        .then((r) => alive && setUnread(r.unread))
        .catch(() => {});
    check();
    const timer = setInterval(check, 60000);
    const cleared = () => setUnread(0);
    window.addEventListener(NOTIFICATIONS_READ, cleared);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_READ, cleared);
    };
  }, [location.pathname]);

  return (
    <NavLink
      to="/notifications"
      className="nav-bell"
      aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
    >
      <BellIcon size={20} />
      {unread > 0 && <span className="nav-bell__badge">{unread > 99 ? '99+' : unread}</span>}
    </NavLink>
  );
}

/**
 * Compact search box; Enter opens the full results page. Hidden on the search page itself,
 * unless `always` (the phone menu).
 */
function NavSearch({ always = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  if (location.pathname === '/search' && !always) return null;
  return (
    <form
      className="nav-search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const query = q.trim();
        navigate(query ? `/search?q=${encodeURIComponent(query)}` : '/search');
        setQ('');
      }}
    >
      <SearchIcon />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search"
        aria-label="Search books and members"
      />
    </form>
  );
}

function VerifyBanner({ email }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const resend = () =>
    api('/auth/resend-verification', 'POST')
      .then(() => setSent(true))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not send it. Try again.'));
  return (
    <div className="banner">
      Confirm your email — we sent a link to <strong>{email}</strong>.
      {sent ? (
        <span className="muted"> Sent again.</span>
      ) : (
        <button className="link-btn" onClick={resend}>
          Resend link
        </button>
      )}
      {error && !sent && <span role="alert"> {error}</span>}
    </div>
  );
}
