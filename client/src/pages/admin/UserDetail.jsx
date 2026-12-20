import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, formatDate, formatMoney } from '../../api.js';
import { AddressBlock, Badge } from '../../components/common.jsx';

export default function UserDetail() {
  const { id } = useParams();
  const [d, setD] = useState(null);
  useEffect(() => { api(`/admin/users/${id}`, { as: 'admin' }).then(setD).catch(() => {}); }, [id]);
  if (!d) return <p>Loading…</p>;
  const { user, orders, wishlist } = d;
  return (
    <>
      <div className="a-head"><h1>{user.name || user.email}</h1><Link to="/admin/users" className="a-btn">← Users</Link></div>
      <div className="a-panel info-grid">
        <div className="info-block"><h4>Account</h4><p>{user.email}<br />{user.mobile || 'No mobile'}<br />Status: <Badge value={user.status} /><br />Registered: {formatDate(user.createdAt)}<br />Last login: {formatDate(user.lastLoginAt)}</p></div>
        <AddressBlock title="Billing address" a={user.billingAddress} />
        <AddressBlock title="Shipping address" a={user.shippingAddress} />
        {user.gst?.gstin && <div className="info-block"><h4>GST</h4><p>{user.gst.businessName}<br />{user.gst.gstin}</p></div>}
      </div>
      <div className="a-panel"><h3>Order history ({orders.length})</h3>
        <table className="a-table"><thead><tr><th>Order</th><th>Date</th><th>Amount</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>{orders.map((o) => <tr key={o.orderId}><td><Link to={`/admin/orders/${o.orderId}`}>{o.orderId}</Link></td><td>{formatDate(o.createdAt)}</td><td>{formatMoney(o.total)}</td><td><Badge value={o.paymentStatus} /></td><td><Badge value={o.orderStatus} /></td></tr>)}</tbody></table>
      </div>
      <div className="a-panel"><h3>Wishlist ({wishlist.length})</h3>
        {wishlist.length === 0 ? <p className="a-muted">Empty</p> : <ul>{wishlist.map((p) => <li key={p._id}>{p.name} — {formatMoney(p.offerPrice)} ({p.status})</li>)}</ul>}
      </div>
    </>
  );
}
