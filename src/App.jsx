import { Link, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { GuestOnly, RequireAuth, useAuth } from './auth';
import { LogProvider } from './log-context';
import { Nav } from './components/Nav';
import { Logo } from './components/Logo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Loading } from './components/States';
import { NotFound } from './pages/NotFound';
import { Login } from './pages/Login';
import { Signup } from './pages/Signup';
import { Verify } from './pages/Verify';
import { ForgotPassword, ResetPassword } from './pages/PasswordReset';
import { Home } from './pages/Home';
import { Diary } from './pages/Diary';
import { BookPage } from './pages/BookPage';
import { MyProfile, Profile } from './pages/Profile';
import { Search } from './pages/Search';
import { Follows } from './pages/Follows';
import { EntryPage } from './pages/EntryPage';
import { Notifications } from './pages/Notifications';
import { ListPage } from './pages/Lists';
import { Settings } from './pages/Settings';
import { CriticRequest } from './pages/CriticRequest';
import { Landing } from './pages/Landing';
import { Admin } from './pages/Admin';
import { Patron } from './pages/Patron';

/** Nav bar + page, for signed-in readers. A crash inside one page doesn't take down the nav. */
function Shell({ children }) {
  const location = useLocation();
  return (
    <LogProvider>
      <Nav />
      <main className="app-main">
        <ErrorBoundary resetKey={location.pathname}>{children}</ErrorBoundary>
      </main>
    </LogProvider>
  );
}

function AppShell() {
  return (
    <RequireAuth>
      <Shell>
        <Outlet />
      </Shell>
    </RequireAuth>
  );
}

/** `/`: your home page when signed in, the public front page otherwise. */
function HomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loading page />;
  if (!user) return <Landing />;
  return (
    <Shell>
      <Home />
    </Shell>
  );
}

/** Unknown addresses: inside the app for signed-in readers, a plain frame for everyone else. */
function NotFoundRoute() {
  const { user, loading } = useAuth();
  if (loading) return <Loading page />;
  if (user)
    return (
      <Shell>
        <NotFound />
      </Shell>
    );
  return (
    <div className="guest-shell">
      <header className="auth__top">
        <Logo />
        <nav className="auth__links">
          <Link to="/login">Log in</Link>
          <Link to="/signup" className="btn btn--secondary btn--sm">
            Create account
          </Link>
        </nav>
      </header>
      <main className="app-main">
        <NotFound />
      </main>
    </div>
  );
}

export function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnly>
            <Login />
          </GuestOnly>
        }
      />
      <Route
        path="/signup"
        element={
          <GuestOnly>
            <Signup />
          </GuestOnly>
        }
      />
      <Route
        path="/forgot"
        element={
          <GuestOnly>
            <ForgotPassword />
          </GuestOnly>
        }
      />
      <Route path="/reset" element={<ResetPassword />} />
      <Route path="/verify" element={<Verify />} />
      <Route path="/" element={<HomeRoute />} />
      <Route element={<AppShell />}>
        <Route path="/diary" element={<Diary />} />
        <Route path="/book/:id" element={<BookPage />} />
        <Route path="/search" element={<Search />} />
        <Route path="/entry/:id" element={<EntryPage />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<MyProfile />} />
        <Route path="/u/:username" element={<Profile />} />
        <Route path="/u/:username/lists" element={<Profile tab="lists" />} />
        <Route path="/list/:id" element={<ListPage />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/critic" element={<CriticRequest />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/patron" element={<Patron />} />
        <Route path="/u/:username/followers" element={<Follows kind="followers" />} />
        <Route path="/u/:username/following" element={<Follows kind="following" />} />
      </Route>
      <Route path="*" element={<NotFoundRoute />} />
    </Routes>
  );
}
