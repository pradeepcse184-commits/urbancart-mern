import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatMoney } from '../../api.js';
import { Badge } from '../../components/common.jsx';
import { usePolling } from '../../hooks.js';

export default function Overview() {
  const [d, setD] = useState(null);
  const load = useCallback(() => api('/user/dashboard', { as: 'user' }).then(setD).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);
  usePolling(load, 5000);
  if (!d) return <p className="muted">Loading…</p>;

  const stats = [['Successful orders', d.successful], ['Processing', d.processing], ['Shipped', d.shipped], ['Delivered', d.delivered], ['Wishlist', d.wishlist]];
  return (
    <>
      <h2>Dashboard</h2>
      <div className="stat-row">{stats.map(([k, v]) => <div key={k} className="stat"><span>{k}</span><b>{v}</b></div>)}</div>
      <h3>Recent orders</h3>
      {d.recent.length === 0 ? <p className="muted">No orders yet. <Link to="/products">Start shopping</Link></p> : (
        <table className="table">
          <thead><tr><th>Order</th><th>Date</th><th>Total</th><th>Status</th><th /></tr></thead>
          <tbody>{d.recent.map((o) => (
            <tr key={o.orderId}><td>{o.orderId}</td><td>{formatDate(o.createdAt)}</td><td>{formatMoney(o.total)}</td><td><Badge value={o.orderStatus} /></td><td><Link to={`/user/orders/${o.orderId}`}>View</Link></td></tr>
          ))}</tbody>
        </table>
      )}
    </>
  );
}
