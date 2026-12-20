import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatMoney } from '../../api.js';
import { Badge, Pagination } from '../../components/common.jsx';
import { useToast } from '../../context/Toast.jsx';

export default function Users() {
  const toast = useToast();
  const [f, setF] = useState({ q: '', status: '', page: 1 });
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const load = useCallback(() => api('/admin/users', { as: 'admin', params: f }).then(setData).catch(() => {}), [f]);
  useEffect(() => { load(); }, [load]);

  const toggle = async (u) => {
    const status = u.status === 'Active' ? 'Inactive' : 'Active';
    try { await api(`/admin/users/${u._id}/status`, { method: 'PATCH', as: 'admin', body: { status } }); toast(`Account ${status === 'Active' ? 'activated' : 'deactivated'}`, 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <h1>Users <small className="a-muted">({data.total})</small></h1>
      <div className="a-filters">
        <input placeholder="Search name / email / mobile" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value, page: 1 })} />
        <select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value, page: 1 })}><option value="">All</option><option>Active</option><option>Inactive</option></select>
      </div>
      <div className="a-table-wrap"><table className="a-table">
        <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Mobile</th><th>Registered</th><th>Orders</th><th>Purchases</th><th>Status</th><th /></tr></thead>
        <tbody>{data.items.map((u) => (
          <tr key={u._id}>
            <td><small>{u._id.slice(-8)}</small></td><td>{u.name || '-'}</td><td>{u.email}</td><td>{u.mobile || '-'}</td><td>{formatDate(u.createdAt)}</td>
            <td>{u.successfulOrders}</td><td>{formatMoney(u.purchaseAmount)}</td><td><Badge value={u.status} /></td>
            <td className="nowrap"><Link to={`/admin/users/${u._id}`}>View</Link> · <button className="a-link" onClick={() => toggle(u)}>{u.status === 'Active' ? 'Deactivate' : 'Activate'}</button></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Pagination page={data.page} pages={data.pages} onPage={(p) => setF({ ...f, page: p })} />
    </>
  );
}
