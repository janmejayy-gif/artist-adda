import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearToken, getToken, setToken, setUnauthorizedHandler } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({
    status: 'loading',
    user: null,
    artist: null,
    label: null,
  });

  const applySession = useCallback((data) => {
    if (data?.token) setToken(data.token);
    setState({
      status: 'authenticated',
      user: data?.user || null,
      artist: data?.artist || null,
      label: data?.label || null,
    });
    return data;
  }, []);

  const signOut = useCallback(() => {
    clearToken();
    setState({ status: 'anonymous', user: null, artist: null, label: null });
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearToken();
      setState({ status: 'anonymous', user: null, artist: null, label: null });
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!getToken()) {
      setState({ status: 'anonymous', user: null, artist: null, label: null });
      return undefined;
    }
    api
      .get('/auth/me')
      .then((data) => {
        if (!cancelled) applySession(data);
      })
      .catch(() => {
        if (!cancelled) {
          clearToken();
          setState({ status: 'anonymous', user: null, artist: null, label: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [applySession]);

  const login = useCallback(
    async (credentials) => {
      const data = await api.post('/auth/login', credentials);
      return applySession(data);
    },
    [applySession],
  );

  const register = useCallback(
    async (payload) => {
      const data = await api.post('/auth/register', payload);
      return applySession(data);
    },
    [applySession],
  );

  const refresh = useCallback(async () => {
    if (!getToken()) return null;
    const data = await api.get('/auth/me');
    return applySession(data);
  }, [applySession]);

  const value = useMemo(
    () => ({
      ...state,
      isAuthenticated: state.status === 'authenticated',
      isArtist: state.user?.role === 'artist',
      isLabel: state.user?.role === 'label',
      isAdmin: state.user?.role === 'admin',
      displayName: state.artist?.stageName || state.label?.labelName || state.user?.name || '',
      login,
      register,
      logout: signOut,
      refresh,
    }),
    [state, login, register, signOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

export default AuthContext;
