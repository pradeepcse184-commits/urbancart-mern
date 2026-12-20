import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, downloadFile } from '../../api.js';
import { OrderSummary } from '../../components/common.jsx';
import { useToast } from '../../context/Toast.jsx';
import { usePolling } from '../../hooks.js';
import { invoiceAvailable } from './Orders.jsx';

export default function OrderDetail() {
  const { orderId } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => api(`/user/orders/${orderId}`, { as: 'user' }).then((d) => setOrder(d.order)).catch((e) => setError(e.message)), [orderId]);
  useEffect(() => { load(); }, [load]);
  usePolling(load, 5000);

  if (error) return <p className="error">{error} <Link to="/user/orders">Back to orders</Link></p>;
  if (!order) return <p className="muted">Loading…</p>;
  return (
    <>
      <div className="list-head"><h2>Order details</h2>
        <div className="actions">
          <Link className="btn" to="/user/orders">← Back</Link>
          {invoiceAvailable(order) && <button className="btn primary" onClick={() => downloadFile(`/user/orders/${order.orderId}/invoice`, `${order.invoice.number}.pdf`, 'user').catch((e) => toast(e.message, 'error'))}>Download invoice</button>}
        </div>
      </div>
      <OrderSummary order={order} />
    </>
  );
}
