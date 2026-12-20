import { useCallback, useEffect, useState } from 'react';
import { api, imageUrl } from '../../api.js';
import { useToast } from '../../context/Toast.jsx';

const blank = { title: '', subtitle: '', image: '', link: '/products', active: true, sortOrder: 0 };

export default function Banners() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(blank);
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => api('/admin/banners', { as: 'admin' }).then((d) => setItems(d.items)).catch(() => {}), []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api(editing ? `/admin/banners/${editing}` : '/admin/banners', { method: editing ? 'PUT' : 'POST', as: 'admin', body: { ...form, sortOrder: Number(form.sortOrder) } });
      setForm(blank); setEditing(null); load(); toast('Banner saved', 'success');
    } catch (err) { toast(err.message, 'error'); }
  };
  const edit = (b) => { setEditing(b._id); setForm({ title: b.title, subtitle: b.subtitle || '', image: b.image, link: b.link, active: b.active, sortOrder: b.sortOrder }); };
  const remove = async (b) => { if (window.confirm('Delete banner?')) { await api(`/admin/banners/${b._id}`, { method: 'DELETE', as: 'admin' }); load(); } };

  return (
    <>
      <h1>Promotional banners</h1>
      <form className="a-panel a-grid" onSubmit={save}>
        <label className="a-field"><span>Title *</span><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></label>
        <label className="a-field"><span>Subtitle</span><input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></label>
        <label className="a-field"><span>Image URL *</span><input value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} required /></label>
        <label className="a-field"><span>Link</span><input value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} /></label>
        <label className="a-field"><span>Order</span><input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} /></label>
        <label className="a-check"><input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active</label>
        <div className="a-actions"><button className="a-btn primary">{editing ? 'Update banner' : 'Add banner'}</button>{editing && <button type="button" className="a-btn" onClick={() => { setEditing(null); setForm(blank); }}>Cancel</button>}</div>
      </form>
      <div className="a-table-wrap"><table className="a-table">
        <thead><tr><th>Image</th><th>Title</th><th>Link</th><th>Active</th><th /></tr></thead>
        <tbody>{items.map((b) => (
          <tr key={b._id}><td><img className="a-thumb wide" src={imageUrl(b.image)} alt="" /></td><td>{b.title}<br /><small className="a-muted">{b.subtitle}</small></td><td>{b.link}</td><td>{b.active ? 'Yes' : 'No'}</td>
            <td className="nowrap"><button className="a-link" onClick={() => edit(b)}>Edit</button> · <button className="a-link danger" onClick={() => remove(b)}>Delete</button></td></tr>
        ))}</tbody>
      </table></div>
    </>
  );
}
