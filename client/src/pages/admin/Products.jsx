import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, formatDate, formatMoney, imageUrl } from '../../api.js';
import { Badge, Pagination } from '../../components/common.jsx';
import { useToast } from '../../context/Toast.jsx';

export default function Products() {
  const toast = useToast();
  const [f, setF] = useState({ q: '', status: '', category: '', sort: 'latest', page: 1 });
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, categories: [] });
  const load = useCallback(() => api('/admin/products', { as: 'admin', params: f }).then(setData).catch((e) => toast(e.message, 'error')), [f]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);
  const set = (k, v) => setF({ ...f, [k]: v, page: 1 });

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? Products that have orders are deactivated instead.`)) return;
    try { const d = await api(`/admin/products/${p._id}`, { method: 'DELETE', as: 'admin' }); toast(d.message, 'success'); load(); }
    catch (e) { toast(e.message, 'error'); }
  };

  return (
    <>
      <div className="a-head"><h1>Products <small className="a-muted">({data.total})</small></h1><Link to="/admin/products/new" className="a-btn primary">+ Add product</Link></div>
      <div className="a-filters">
        <input placeholder="Search products" value={f.q} onChange={(e) => set('q', e.target.value)} />
        <select value={f.status} onChange={(e) => set('status', e.target.value)}><option value="">All status</option><option>Active</option><option>Inactive</option></select>
        <select value={f.category} onChange={(e) => set('category', e.target.value)}><option value="">All categories</option>{data.categories.map((c) => <option key={c}>{c}</option>)}</select>
        <select value={f.sort} onChange={(e) => set('sort', e.target.value)}>
          <option value="latest">Newest first</option><option value="oldest">Oldest first</option><option value="name">Name A-Z</option><option value="price_asc">Price low-high</option><option value="price_desc">Price high-low</option>
        </select>
      </div>
      <div className="a-table-wrap"><table className="a-table">
        <thead><tr><th>ID</th><th>Image</th><th>Name</th><th>MRP</th><th>Offer</th><th>Stock</th><th>Status</th><th>Created</th><th /></tr></thead>
        <tbody>{data.items.map((p) => (
          <tr key={p._id}>
            <td><small>{p._id.slice(-8)}</small></td><td><img className="a-thumb" src={imageUrl(p.images[0])} alt="" /></td>
            <td>{p.name}<br /><small className="a-muted">{p.category}</small></td><td>{formatMoney(p.mrp)}</td><td>{formatMoney(p.offerPrice)}</td>
            <td>{p.totalStock}</td><td><Badge value={p.status} /></td><td>{formatDate(p.createdAt)}</td>
            <td className="nowrap"><Link to={`/admin/products/${p._id}`}>Edit</Link> · <button className="a-link danger" onClick={() => remove(p)}>Delete</button></td>
          </tr>
        ))}</tbody>
      </table></div>
      <Pagination page={data.page} pages={data.pages} onPage={(p) => setF({ ...f, page: p })} />
    </>
  );
}
