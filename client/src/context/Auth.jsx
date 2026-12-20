import { createContext, useContext, useEffect, useState } from 'react';
import { api, TOKEN_KEYS } from '../api.js';

// One factory, two completely independent auth stores (customer and admin).
function makeAuth(role, meUrl, pick) {
  const Ctx = createContext(null);
  const key = TOKEN_KEYS[role];

  function Provider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(!!localStorage.getItem(key));

    useEffect(() => {
      if (!localStorage.getItem(key)) return;
      api(meUrl, { as: role })
        .then((d) => setUser(pick(d)))
        .catch(() => localStorage.removeItem(key))
        .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
      const expired = () => setUser(null);
      window.addEventListener(`auth:${role}:expired`, expired);
      return () => window.removeEventListener(`auth:${role}:expired`, expired);
    }, []);

    const login = (token, u) => {
      localStorage.setItem(key, token);
      setUser(u);
    };
    const logout = () => {
      localStorage.removeItem(key);
      setUser(null);
    };
    return <Ctx.Provider value={{ user, loading, login, logout, setUser }}>{children}</Ctx.Provider>;
  }
  return [Provider, () => useContext(Ctx)];
}

export const [UserAuthProvider, useUserAuth] = makeAuth('user', '/auth/me', (d) => d.user);
export const [AdminAuthProvider, useAdminAuth] = makeAuth('admin', '/admin/auth/me', (d) => d.admin);
