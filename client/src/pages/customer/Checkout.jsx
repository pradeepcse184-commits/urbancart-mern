import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, formatMoney, imageUrl } from '../../api.js';
import { useCart } from '../../context/Cart.jsx';
import { useUserAuth } from '../../context/Auth.jsx';
import { useToast } from '../../context/Toast.jsx';

const emptyAddr = { line1: '', line2: '', city: '', state: '', country: 'India', pincode: '' };
const GSTIN = /^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function AddressFields({ value, onChange, errors = {}, prefix }) {
  const f = (k, label, extra = {}) => (
    <label className={extra.wide ? 'wide' : ''}>{label}
      <input value={value[k] || ''} onChange={(e) => onChange({ ...value, [k]: e.target.value })} {...extra.input} />
      {errors[`${prefix}.${k}`] && <small className="error">{errors[`${prefix}.${k}`]}</small>}
    </label>
  );
  return (
    <div className="form-grid">
      {f('line1', 'Address line 1 *', { wide: true })}
      {f('line2', 'Address line 2', { wide: true })}
      {f('city', 'City *')}{f('state', 'State *')}{f('country', 'Country *')}{f('pincode', 'PIN code *', { input: { maxLength: 6, inputMode: 'numeric' } })}
    </div>
  );
}

export default function Checkout() {
  const cart = useCart();
  const { user } = useUserAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [customer, setCustomer] = useState({ name: user.name || '', email: user.email, mobile: user.mobile || '' });
  const [shipping, setShipping] = useState({ ...emptyAddr, ...(user.shippingAddress || {}) });
  const [billing, setBilling] = useState({ ...emptyAddr, ...(user.billingAddress || {}) });
  const [same, setSame] = useState(true);
  const [useGst, setUseGst] = useState(!!user.gst?.gstin);
  const [gst, setGst] = useState({ businessName: '', gstin: '', address: '', state: '', ...(user.gst || {}) });
  const [errors, setErrors] = useState({});
  const [issues, setIssues] = useState([]);
  const [showPay, setShowPay] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const clientRef = useRef(crypto.randomUUID()); // idempotency key: a double click can never create two orders

  const loadSummary = async () => {
    if (!cart.items.length) return setSummary(null);
    try {
      const s = await api('/checkout/validate', { method: 'POST', as: 'user', body: { items: cart.items } });
      setSummary(s);
      setIssues(s.issues);
    } catch (e) { toast(e.message, 'error'); }
  };
  useEffect(() => { if (!result) loadSummary(); }, [cart.items]); // eslint-disable-line react-hooks/exhaustive-deps

  const validate = () => {
    const e = {};
    if (customer.name.trim().length < 2) e.name = 'Name is required';
    if (!/^[6-9]\d{9}$/.test(customer.mobile)) e.mobile = 'Enter a valid 10 digit mobile number';
    if (!/^\S+@\S+\.\S+$/.test(customer.email)) e.email = 'Enter a valid email';
    const checkAddr = (a, p) => {
      if ((a.line1 || '').trim().length < 3) e[`${p}.line1`] = 'Required';
      if (!a.city?.trim()) e[`${p}.city`] = 'Required';
      if (!a.state?.trim()) e[`${p}.state`] = 'Required';
      if (!a.country?.trim()) e[`${p}.country`] = 'Required';
      if (!/^\d{6}$/.test(a.pincode || '')) e[`${p}.pincode`] = '6 digit PIN';
    };
    checkAddr(shipping, 'shipping');
    if (!same) checkAddr(billing, 'billing');
    if (useGst) {
      if (!gst.businessName.trim()) e['gst.businessName'] = 'Required';
      if (!GSTIN.test(gst.gstin.toUpperCase())) e['gst.gstin'] = 'Invalid GSTIN format';
      if (!gst.address.trim()) e['gst.address'] = 'Required';
      if (!gst.state.trim()) e['gst.state'] = 'Required';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const complete = async () => {
    await loadSummary(); // re-validate stock at "complete order"
    const fresh = await api('/checkout/validate', { method: 'POST', as: 'user', body: { items: cart.items } }).catch(() => null);
    if (fresh?.issues?.length) { setIssues(fresh.issues); return toast('Some items are out of stock. Please review your cart.', 'error'); }
    if (!validate()) return toast('Please fix the highlighted fields', 'error');
    setShowPay(true);
  };

  const pay = async (payment) => {
    setBusy(true);
    try {
      const { order } = await api('/orders', {
        method: 'POST', as: 'user',
        body: {
          items: cart.items, customer, sameAddress: same, shippingAddress: shipping,
          billingAddress: same ? undefined : billing,
          gst: useGst ? { ...gst, gstin: gst.gstin.toUpperCase() } : null,
          payment, clientRef: clientRef.current,
        },
      });
      setShowPay(false);
      setResult(order);
      if (order.paymentStatus === 'Success') cart.clear();
      else clientRef.current = crypto.randomUUID(); // a retry after a failure is a new attempt
    } catch (e) {
      setShowPay(false);
      if (e.details?.issues) { setIssues(e.details.issues); await cart.refresh(); }
      toast(e.message, 'error');
    } finally { setBusy(false); }
  };

  if (result) {
    const ok = result.paymentStatus === 'Success';
    return (
      <div className="result-card">
        <div className={`result-icon ${ok ? 'ok' : 'fail'}`}>{ok ? '✓' : '✕'}</div>
        <h2>{ok ? 'Order placed successfully!' : 'Payment failed'}</h2>
        <p>Order ID: <b>{result.orderId}</b></p>
        <p className="muted">{ok ? 'A confirmation email has been sent. You can track it from your dashboard.' : 'Your payment could not be completed and no stock was reserved. You can try again.'}</p>
        <div className="actions center">
          {ok ? <><Link className="btn primary" to={`/user/orders/${result.orderId}`}>View order</Link><Link className="btn" to="/products">Continue shopping</Link></>
            : <><button className="btn primary" onClick={() => setResult(null)}>Try again</button><Link className="btn" to="/products">Continue shopping</Link></>}
        </div>
      </div>
    );
  }

  if (!cart.items.length) return <div className="result-card"><h2>Your cart is empty</h2><Link className="btn primary" to="/products">Browse products</Link></div>;

  const field = (k, label, props = {}) => (
    <label>{label}<input value={customer[k]} onChange={(e) => setCustomer({ ...customer, [k]: e.target.value })} {...props} />{errors[k] && <small className="error">{errors[k]}</small>}</label>
  );

  return (
    <div className="checkout">
      <div className="checkout-form">
        <h2>Checkout</h2>
        {issues.length > 0 && (
          <div className="alert error-box">
            <b>Some items are no longer available:</b>
            <ul>{issues.map((i, n) => <li key={n}>{i.name} ({i.color}/{i.size}) — {i.reason}</li>)}</ul>
            <button className="btn" onClick={() => { cart.setOpen(true); }}>Review cart</button>
          </div>
        )}
        <fieldset><legend>Customer details</legend>
          <div className="form-grid">{field('name', 'Full name *')}{field('email', 'Email *', { type: 'email' })}{field('mobile', 'Mobile number *', { maxLength: 10, inputMode: 'numeric' })}</div>
        </fieldset>
        <fieldset><legend>Shipping address</legend>
          <AddressFields value={shipping} onChange={setShipping} errors={errors} prefix="shipping" />
        </fieldset>
        <fieldset><legend>Billing address</legend>
          <label className="check"><input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> Same as shipping address</label>
          {!same && <AddressFields value={billing} onChange={setBilling} errors={errors} prefix="billing" />}
        </fieldset>
        <fieldset><legend>GST details (optional)</legend>
          <label className="check"><input type="checkbox" checked={useGst} onChange={(e) => setUseGst(e.target.checked)} /> I want to claim GST for a registered business</label>
          {useGst && (
            <div className="form-grid">
              {[['businessName', 'Business name *'], ['gstin', 'GSTIN *'], ['address', 'Registered address *'], ['state', 'Registered state *']].map(([k, label]) => (
                <label key={k}>{label}<input value={gst[k]} onChange={(e) => setGst({ ...gst, [k]: e.target.value })} />{errors[`gst.${k}`] && <small className="error">{errors[`gst.${k}`]}</small>}</label>
              ))}
            </div>
          )}
        </fieldset>
      </div>

      <aside className="order-summary">
        <h3>Order summary</h3>
        {summary?.lines.map((l) => (
          <div key={`${l.productId}${l.color}${l.size}`} className={`sum-line ${l.available ? '' : 'unavailable'}`}>
            <img src={imageUrl(l.image)} alt="" />
            <div><b>{l.name}</b><small>{l.color} / {l.size} × {l.qty}</small><small><s>{formatMoney(l.mrp)}</s> {formatMoney(l.offerPrice)}</small>
              {!l.available && <small className="error">{l.reason}</small>}</div>
            <b>{formatMoney(l.offerPrice * l.qty)}</b>
          </div>
        ))}
        {summary && (
          <div className="totals">
            <div><span>Subtotal</span><b>{formatMoney(summary.subtotal)}</b></div>
            <div><span>GST / tax</span><b>{formatMoney(summary.tax)}</b></div>
            <div><span>Shipping</span><b>{summary.shipping ? formatMoney(summary.shipping) : 'Free'}</b></div>
            <div className="grand"><span>Payable</span><b>{formatMoney(summary.total)}</b></div>
          </div>
        )}
        <button className="btn primary block" onClick={complete} disabled={!summary || issues.length > 0}>Complete order</button>
        <small className="muted">Amounts are re-calculated securely on the server.</small>
      </aside>

      {showPay && (
        <div className="modal-backdrop">
          <div className="modal">
            <h3>Payment simulation</h3>
            <p className="muted">No real payment gateway is used. Choose the outcome to simulate.</p>
            <div className="actions">
              <button className="btn success" disabled={busy} onClick={() => pay('success')}>Payment Success</button>
              <button className="btn danger-btn" disabled={busy} onClick={() => pay('failed')}>Payment Failed</button>
            </div>
            <button className="link" onClick={() => setShowPay(false)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
