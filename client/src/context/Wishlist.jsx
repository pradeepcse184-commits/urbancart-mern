import { createContext, useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useUserAuth } from './Auth.jsx';
import { useToast } from './Toast.jsx';

const Ctx = createContext(null);
export const useWishlist = () => useContext(Ctx);

export function WishlistProvider({ children }) {
  const { user } = useUserAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [ids, setIds] = useState([]);

  useEffect(() => {
    if (!user) { setIds([]); return; }
    api('/wishlist', { as: 'user' }).then((d) => setIds(d.ids)).catch(() => {});
  }, [user]);

  const toggle = async (productId) => {
    if (!user) {
      toast('Please log in to use your wishlist');
      navigate(`/user/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    const has = ids.includes(productId);
    try {
      await api(`/wishlist/${productId}`, { method: has ? 'DELETE' : 'POST', as: 'user' });
      setIds((list) => (has ? list.filter((i) => i !== productId) : [...list, productId]));
      toast(has ? 'Removed from wishlist' : 'Added to wishlist', 'success');
    } catch (e) { toast(e.message, 'error'); }
  };

  return <Ctx.Provider value={{ ids, count: ids.length, toggle, has: (id) => ids.includes(id), setIds }}>{children}</Ctx.Provider>;
}
