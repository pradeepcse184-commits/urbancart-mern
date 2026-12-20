import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatMoney, imageUrl } from '../../api.js';
import { useCart } from '../../context/Cart.jsx';
import { useToast } from '../../context/Toast.jsx';
import { useWishlist } from '../../context/Wishlist.jsx';
import { StockLabel } from '../../components/VariantSelector.jsx';

function Item({ p, onRemove }) {
  const cart = useCart();
  const toast = useToast();
  const available = p.variants.filter((v) => v.stock > 0);
  const [pick, setPick] = useState(available[0] ? `${available[0].color}|${available[0].size}` : '');
  const active = p.status === 'Active';

  const move = async () => {
    const [color, size] = pick.split('|');
    try {
      await cart.add({ productId: p._id, color, size, qty: 1 });
      await onRemove(p._id, true);
      toast('Moved to cart', 'success');
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className={`wish-row ${active ? '' : 'unavailable'}`}>
      <img src={imageUrl(p.images[0])} alt="" />
      <div className="grow">
        <Link to={active ? `/products/${p._id}` : '#'}><b>{p.name}</b></Link>
        <div className="price"><b>{formatMoney(p.offerPrice)}</b>{p.mrp > p.offerPrice && <s>{formatMoney(p.mrp)}</s>}</div>
        {!active ? <span className="stock out">No longer available</span> : <StockLabel stock={p.totalStock} />}
        {active && available.length > 0 && (
          <select value={pick} onChange={(e) => setPick(e.target.value)}>
            {available.map((v) => <option key={`${v.color}|${v.size}`} value={`${v.color}|${v.size}`}>{v.color} / {v.size} ({v.stock} left)</option>)}
          </select>
        )}
      </div>
      <div className="actions col">
        <button className="btn primary" disabled={!active || available.length === 0} onClick={move}>Move to cart</button>
        <button className="btn" onClick={() => onRemove(p._id)}>Remove</button>
      </div>
    </div>
  );
}

export default function Wishlist() {
  const wishlist = useWishlist();
  const toast = useToast();
  const [items, setItems] = useState(null);
  useEffect(() => { api('/wishlist', { as: 'user' }).then((d) => setItems(d.items)).catch((e) => toast(e.message, 'error')); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (id, silent) => {
    await api(`/wishlist/${id}`, { method: 'DELETE', as: 'user' });
    setItems((l) => l.filter((p) => p._id !== id));
    wishlist.setIds((l) => l.filter((x) => x !== id));
    if (!silent) toast('Removed from wishlist');
  };

  if (!items) return <p className="muted">Loading…</p>;
  return (
    <>
      <h2>My wishlist</h2>
      {items.length === 0 ? <p className="muted">Your wishlist is empty. <Link to="/products">Discover products</Link></p> : items.map((p) => <Item key={p._id} p={p} onRemove={remove} />)}
    </>
  );
}
