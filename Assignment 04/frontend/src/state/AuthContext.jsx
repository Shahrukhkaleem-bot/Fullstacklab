import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { api, onSessionExpired, setAccessToken } from '../api/client.js';

// sessionStorage keeps each browser tab separate, so a requester, a technician
// and a dispatcher can be signed in side by side during a demonstration.
const KEY = 'fixflow_token';
const AuthContext = createContext(null);

function reducer(state, action) {
  switch (action.type) {
    case 'signedIn': return { status: 'in', user: action.user, notice: '' };
    case 'signedOut': return { status: 'out', user: null, notice: action.notice ?? '' };
    default: return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, () => (
    { status: sessionStorage.getItem(KEY) ? 'checking' : 'out', user: null, notice: '' }
  ));

  const logout = useCallback((notice) => {
    sessionStorage.removeItem(KEY);
    setAccessToken(null);
    dispatch({ type: 'signedOut', notice: typeof notice === 'string' ? notice : '' });
  }, []);

  // Restore the session after a page reload.
  useEffect(() => {
    onSessionExpired(() => logout('Your session has expired. Please sign in again.'));
    const token = sessionStorage.getItem(KEY);
    if (!token) return;
    setAccessToken(token);
    api('/users/me')
      .then((user) => dispatch({ type: 'signedIn', user }))
      .catch((error) => { if (error.status !== 401) logout(error.message); });
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const session = await api('/auth/login', { method: 'POST', body: { email, password } });
    sessionStorage.setItem(KEY, session.accessToken);
    setAccessToken(session.accessToken);
    dispatch({ type: 'signedIn', user: session.user });
  }, []);

  const register = useCallback(async (fullName, email, password) => {
    await api('/auth/register', { method: 'POST', body: { fullName, email, password } });
    await login(email, password);
  }, [login]);

  const value = useMemo(() => ({ ...state, login, register, logout }), [state, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
