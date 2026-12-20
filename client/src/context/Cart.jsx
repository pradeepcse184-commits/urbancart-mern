import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { useUserAuth } from './Auth.jsx';

const Ctx = createContext(null);
export const useCart = () => useContext(Ctx);

const STORAGE = 'ecom_cart';
const keyOf = (i) => `${i.productId}|${i.color}|${i.size}`;
const load = () => {
  try { return JSON.parse(localStorage.getItem(STORAGE)) || []; } catch { return []; }
};

/**
 * items  = [{ productId, color, size, qty }]  (what we persist)
 * lines  = items enriched by the backend with current price / stock / availability
 * Guests keep the cart in localStorage; logged in users also have it saved in MongoDB.
 */
export function CartProvider({ children }) {
  const { user } = useUserAuth();
  const [items, setItems] = useState(load);
  const [lines, setLines] = useState([]);
  const [open, setOpen] = useState(false);
  const [validating, setValidating] = useState(false);
  const wasLoggedIn = useRef(false);
  const synced = useRef(false);

  useEffect(() => localStorage.setItem(STORAGE, JSON.stringify(items)), [items]);

  const refresh = useCallback(async (list = items) => {
    if (!list.length) { setLines([]); return { lines: [], issues: [] }; }
    setValidating(true);
    try {
      const data = await api('/cart/validate', { method: 'POST', body: { items: list } });
      setLines(data.lines);
      return data;
    } finally { setValidating(false); }
  }, [items]);

  // Re-validate whenever the cart changes or the drawer opens (stock may have changed in admin).
  useEffect(() => { refresh().catch(() => {}); }, [items, open]); // eslint-disable-line react-hooks/exhaustive-deps

  // Login: merge guest cart with the saved server cart. Logout: clear local cart.
  useEffect(() => {
    if (user) {
      wasLoggedIn.current = true;
      synced.current = false;
      api('/cart', { as: 'user' }).then(({ items: server }) => {
        const map = new Map(server.map((i) => [keyOf(i), i]));
        items.forEach((i) => { const e = map.get(keyOf(i)); map.set(keyOf(i), e ? { ...e, qty: Math.max(e.qty, i.qty) } : i); });
        setItems([...map.values()]);
      }).catch(() => {}).finally(() => { synced.current = true; });
    } else if (wasLoggedIn.current) {
      wasLoggedIn.current = false;
      setItems([]);
    }
  }, [user]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!user || !synced.current) return undefined;
    const t = setTimeout(() => api('/cart', { method: 'PUT', as: 'user', body: { items } }).catch(() => {}), 500);
    return () => clearTimeout(t);
  }, [items, user]);

  /** Adds `qty` of a variant. Throws an Error with a readable message if stock is insufficient. */
  const add = async (item) => {
    const next = [...items];
    const idx = next.findIndex((i) => keyOf(i) === keyOf(item));
    if (idx >= 0) next[idx] = { ...next[idx], qty: next[idx].qty + item.qty };
    else next.push(item);
    const { lines: checked } = await refresh(next);
    const line = checked.find((l) => keyOf(l) === keyOf(item));
    if (line && !line.available) { await refresh(items); throw new Error(line.reason); }
    setItems(next);
  };

  const setQty = async (item, qty) => {
    if (qty < 1) return;
    const next = items.map((i) => (keyOf(i) === keyOf(item) ? { ...i, qty } : i));
    if (qty > item.qty) {
      const { lines: checked } = await refresh(next);
      const line = checked.find((l) => keyOf(l) === keyOf(item));
      if (line && !line.available) { await refresh(items); throw new Error(line.reason); }
    }
    setItems(next);
  };

  const remove = (item) => setItems((list) => list.filter((i) => keyOf(i) !== keyOf(item)));
  const clear = () => setItems([]);
  const count = items.reduce((s, i) => s + i.qty, 0);

  return (
    <Ctx.Provider value={{ items, lines, count, open, setOpen, add, setQty, remove, clear, refresh, validating }}>
      {children}
    </Ctx.Provider>
  );
}
