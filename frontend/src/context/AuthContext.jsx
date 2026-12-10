import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, setToken } from '../api/client';
const AuthContext = createContext(null);
// The session survives page reloads/navigation but is cleared when the tab is closed
// (sessionStorage). The JWT itself expires server-side (JWT_EXPIRES_IN).
const KEY = 'certichain.session';
const restore = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved?.token && saved?.user) { setToken(saved.token); return saved.user; }
  } catch { /* ignore corrupt storage */ }
  return null;
};
export function AuthProvider({ children }) {
  const [user, setUser] = useState(restore); const [loading, setLoading] = useState(false);
  const login = async (username, password) => { setLoading(true); try { const data = await api('/auth/login', { method:'POST', body:JSON.stringify({ username, password }) }); setToken(data.token); sessionStorage.setItem(KEY, JSON.stringify({ token: data.token, user: data.user })); setUser(data.user); return data.user; } finally { setLoading(false); } };
  const logout = () => { setToken(null); sessionStorage.removeItem(KEY); setUser(null); };
  useEffect(() => { const f = () => logout(); window.addEventListener('certichain:unauthorized', f); return () => window.removeEventListener('certichain:unauthorized', f); }, []);
  return <AuthContext.Provider value={{ user, login, logout, loading }}>{children}</AuthContext.Provider>;
}
export const useAuth = () => useContext(AuthContext);
