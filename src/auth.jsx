import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api } from './api';
import { Loading } from './components/States';
import { applyTheme } from './theme';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const { user } = await api('/auth/me');
    setUser(user);
  }, []);

  useEffect(() => {
    refresh()
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [refresh]);

  // The theme follows the account (light when signed out); Christmas only while the server says it's bought.
  useEffect(() => {
    if (!loading) applyTheme(user?.theme ?? 'light');
  }, [user, loading]);

  const login = async (identifier, password, remember) => {
    const { user } = await api('/auth/login', 'POST', { identifier, password, remember });
    setUser(user);
  };
  const register = async (username, email, password) => {
    const { user } = await api('/auth/register', 'POST', { username, email, password });
    setUser(user);
  };
  // DEV ONLY: sign in as the shared dummy guest account (server route exists only outside production).
  const devGuestLogin = async () => {
    const { user } = await api('/auth/dev-guest', 'POST');
    setUser(user);
  };
  const logout = async () => {
    await api('/auth/logout', 'POST');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, devGuestLogin, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading page />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return <>{children}</>;
}

export function GuestOnly({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading page />;
  if (user) {
    const next = new URLSearchParams(location.search).get('next');
    return <Navigate to={next && next.startsWith('/') && !next.startsWith('//') ? next : '/'} replace />;
  }
  return <>{children}</>;
}
