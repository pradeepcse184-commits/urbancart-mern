import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, downloadFile, formatDate, formatMoney } from '../../api.js';
import { Badge } from '../../components/common.jsx';
import { useToast } from '../../context/Toast.jsx';
import { usePolling } from '../../hooks.js';

export const invoiceAvailable = (o) => o.paymentStatus === 'Success' && o.orderStatus !== 'Cancelled' && !!o.invoice?.number;

export default function Orders() {
  const toast = useToast();
  const [items, setItems] = useState(null);
  const load = useCallback(() => api('/user/orders', { as: 'user' }).then((d) => setItems(d.items)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  usePolling(load, 5000); // status changes (e.g. automatic Delivered) appear without a manual refresh

  if (!items) return <p className="muted">Loading…</p>;
  return (
    <>
      <h2>My orders</h2>
      {items.length === 0 ? <p className="muted">You have no orders yet.</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Order ID</th><th>Date</th><th>Products</th><th>Total</th><th>Payment</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>{items.map((o) => (
            <tr key={o.orderId}>
              <td>{o.orderId}</td><td>{formatDate(o.createdAt)}</td>
              <td>{o.items.map((i) => `${i.name} (${i.color}/${i.size}) ×${i.qty}`).join(', ')}</td>
              <td>{formatMoney(o.total)}</td><td><Badge value={o.paymentStatus} /></td><td><Badge value={o.orderStatus} /></td>
              <td className="nowrap"><Link to={`/user/orders/${o.orderId}`}>View</Link>
                {invoiceAvailable(o) && <> · <button className="link" onClick={() => downloadFile(`/user/orders/${o.orderId}/invoice`, `${o.invoice.number}.pdf`, 'user').catch((e) => toast(e.message, 'error'))}>Invoice</button></>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
