import { useNavigate } from 'react-router-dom';
import { formatMoney, imageUrl } from '../api.js';
import { useCart } from '../context/Cart.jsx';
import { useToast } from '../context/Toast.jsx';

// The cart is a side drawer (there is intentionally no separate cart page).
export default function CartDrawer() {
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  if (!cart.open) return null;

  const lines = cart.lines;
  const subtotal = lines.reduce((s, l) => s + l.offerPrice * l.qty, 0);
  const blocked = lines.some((l) => !l.available);

  const change = async (line, qty) => {
    try { await cart.setQty(line, qty); } catch (e) { toast(e.message, 'error'); }
  };

  const checkout = async () => {
    const { issues } = await cart.refresh(); // re-validate stock right before checkout
    if (issues.length) return toast(`${issues[0].name}: ${issues[0].reason}`, 'error');
    cart.setOpen(false);
    navigate('/checkout');
  };

  return (
    <>
      <div className="drawer-backdrop" onClick={() => cart.setOpen(false)} />
      <aside className="drawer" role="dialog" aria-label="Shopping cart">
        <div className="drawer-head"><h3>Your cart ({cart.count})</h3><button className="icon-btn" onClick={() => cart.setOpen(false)}>✕</button></div>
        <div className="drawer-body">
          {lines.length === 0 && <p className="muted center">Your cart is empty.</p>}
          {lines.map((l) => (
            <div key={`${l.productId}${l.color}${l.size}`} className={`cart-line ${l.available ? '' : 'unavailable'}`}>
              <img src={imageUrl(l.image)} alt="" />
              <div className="cart-info">
                <b>{l.name}</b>
                <small>{l.color} / {l.size}</small>
                <small>{formatMoney(l.offerPrice)} each</small>
                {!l.available && <small className="error">{l.reason}</small>}
                <div className="qty">
                  <button onClick={() => change(l, l.qty - 1)} disabled={l.qty <= 1}>−</button>
                  <span>{l.qty}</span>
                  <button onClick={() => change(l, l.qty + 1)}>+</button>
                  <button className="link danger" onClick={() => cart.remove(l)}>Remove</button>
                </div>
              </div>
              <b>{formatMoney(l.offerPrice * l.qty)}</b>
            </div>
          ))}
        </div>
        {lines.length > 0 && (
          <div className="drawer-foot">
            <div className="row"><span>Subtotal</span><b>{formatMoney(subtotal)}</b></div>
            <small className="muted">Tax and shipping are calculated at checkout.</small>
            <button className="btn primary block" onClick={checkout} disabled={blocked}>Proceed to checkout</button>
            {blocked && <small className="error">Remove unavailable items to continue.</small>}
          </div>
        )}
      </aside>
    </>
  );
}
