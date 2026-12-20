import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatMoney } from '../../api.js';
import { Badge, Pagination } from '../../components/common.jsx';
import { usePolling } from '../../hooks.js';

export default function Orders() {
  const [f, setF] = useState({ q: '', paymentStatus: '', orderStatus: '', from: '', to: '', page: 1 });
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const load = useCallback(() => api('/admin/orders', { as: 'admin', params: f }).then(setData).catch(() => {}), [f]);
  useEffect(() => { load(); }, [load]);
  usePolling(load, 5000); // keeps statuses live, e.g. automatic Delivered

  const set = (k, v) => setF({ ...f, [k]: v, page: 1 });
  return (
    <>
      <h1>Orders <small className="a-muted">({data.total})</small></h1>
      <div className="a-filters">
        <input placeholder="Search order ID / name / email" value={f.q} onChange={(e) => set('q', e.target.value)} />
        <select value={f.paymentStatus} onChange={(e) => set('paymentStatus', e.target.value)}><option value="">All payments</option><option>Success</option><option>Failed</option></select>
        <select value={f.orderStatus} onChange={(e) => set('orderStatus', e.target.value)}><option value="">All statuses</option>{['Pending', 'On Process', 'Shipped', 'Delivered', 'Cancelled'].map((s) => <option key={s}>{s}</option>)}</select>
        <input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} title="From" />
        <input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} title="To" />
      </div>
      <div className="a-table-wrap"><table className="a-table">
        <thead><tr><th>Order ID</th><th>Customer</th><th>Date</th><th>Amount</th><th>Payment</th><th>Order status</th><th /></tr></thead>
        <tbody>
          {data.items.map((o) => (
            <tr key={o.orderId}>
              <td>{o.orderId}</td><td>{o.customer?.name}<br /><small className="a-muted">{o.customer?.email}</small></td>
              <td>{formatDate(o.createdAt)}</td><td>{formatMoney(o.total)}</td><td><Badge value={o.paymentStatus} /></td><td><Badge value={o.orderStatus} /></td>
              <td><Link to={`/admin/orders/${o.orderId}`}>View</Link></td>
            </tr>
          ))}
          {data.items.length === 0 && <tr><td colSpan="7" className="a-muted">No orders found.</td></tr>}
        </tbody>
      </table></div>
      <Pagination page={data.page} pages={data.pages} onPage={(p) => setF({ ...f, page: p })} />
    </>
  );
}
