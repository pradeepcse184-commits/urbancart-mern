import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatDate } from '../../api.js';
import { OrderSummary } from '../../components/common.jsx';
import { useToast } from '../../context/Toast.jsx';
import { usePolling } from '../../hooks.js';

export default function OrderDetail() {
  const { orderId } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [ship, setShip] = useState(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  const load = useCallback(() => api(`/admin/orders/${orderId}`, { as: 'admin' }).then((d) => setOrder(d.order)).catch((e) => toast(e.message, 'error')), [orderId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  usePolling(load, 5000);

  const run = async (fn, okMsg) => {
    setBusy(true);
    try { const d = await fn(); setOrder((o) => ({ ...o, ...d.order, user: o.user })); toast(okMsg, 'success'); return true; }
    catch (e) { toast(e.message, 'error'); await load(); return false; }
    finally { setBusy(false); }
  };

  const resolve = (action) => {
    if (!window.confirm(action === 'success' ? 'Approve this order as paid? Stock will be re-validated and deducted.' : 'Cancel this failed order?')) return;
    run(() => api(`/admin/orders/${orderId}/resolve`, { method: 'POST', as: 'admin', body: { action } }), action === 'success' ? 'Order approved' : 'Order cancelled');
  };
  const cancel = () => window.confirm('Cancel this order? Stock will be restored.') && run(() => api(`/admin/orders/${orderId}/status`, { method: 'PATCH', as: 'admin', body: { status: 'Cancelled' } }), 'Order cancelled');

  const submitShip = async (e) => {
    e.preventDefault();
    setErrors({});
    setBusy(true);
    try {
      const d = await api(`/admin/orders/${orderId}/status`, { method: 'PATCH', as: 'admin', body: { status: 'Shipped', ...ship } });
      setOrder((o) => ({ ...o, ...d.order, user: o.user }));
      setShip(null);
      toast('Order marked as shipped', 'success');
    } catch (err) {
      const m = {};
      (err.details || []).forEach((x) => { m[x.path] = x.message; });
      setErrors(m);
      toast(err.message, 'error');
    } finally { setBusy(false); }
  };

  if (!order) return <p>Loading…</p>;
  const failedPending = order.paymentStatus === 'Failed' && order.orderStatus === 'Pending';
  const canShip = order.paymentStatus === 'Success' && order.orderStatus === 'On Process';

  return (
    <>
      <div className="a-head"><h1>Order {order.orderId}</h1><Link to="/admin/orders" className="a-btn">← Orders</Link></div>
      <div className="a-actions">
        {canShip && <button className="a-btn primary" disabled={busy} onClick={() => setShip({ trackingId: '', trackingLink: '' })}>Mark as Shipped</button>}
        {canShip && <button className="a-btn danger" disabled={busy} onClick={cancel}>Cancel order</button>}
        {failedPending && <button className="a-btn primary" disabled={busy} onClick={() => resolve('success')}>Approve as Success</button>}
        {failedPending && <button className="a-btn danger" disabled={busy} onClick={() => resolve('cancel')}>Mark as Cancelled</button>}
        {order.orderStatus === 'Shipped' && <span className="a-muted">Auto-delivery at {formatDate(order.shipment?.deliverAt)}</span>}
      </div>
      <div className="a-panel"><OrderSummary order={order} /></div>
      <div className="a-panel">
        <h3>Action history</h3>
        <ul className="a-history">{[...(order.history || [])].reverse().map((h, i) => <li key={i}><b>{h.action}</b> <span className="a-muted">— {h.by} · {formatDate(h.at)}{h.note ? ` · ${h.note}` : ''}</span></li>)}</ul>
      </div>

      {ship && (
        <div className="a-modal-backdrop"><form className="a-modal" onSubmit={submitShip}>
          <h3>Shipment details</h3>
          <label>Shipment tracking ID *<input value={ship.trackingId} onChange={(e) => setShip({ ...ship, trackingId: e.target.value })} autoFocus />{errors.trackingId && <small className="a-error">{errors.trackingId}</small>}</label>
          <label>Shipment tracking link *<input value={ship.trackingLink} onChange={(e) => setShip({ ...ship, trackingLink: e.target.value })} placeholder="https://courier.com/track/123" />{errors.trackingLink && <small className="a-error">{errors.trackingLink}</small>}</label>
          <div className="a-actions"><button type="button" className="a-btn" onClick={() => setShip(null)}>Cancel</button><button className="a-btn primary" disabled={busy}>Save & mark shipped</button></div>
        </form></div>
      )}
    </>
  );
}
