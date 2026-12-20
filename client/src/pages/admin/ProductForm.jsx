import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, imageUrl } from '../../api.js';
import { useToast } from '../../context/Toast.jsx';

const blank = { name: '', description: '', category: '', images: [], mrp: '', offerPrice: '', status: 'Active', featured: false, gstApplicable: false, gstPercent: 0, colors: [], sizes: [], variants: [] };

function TagInput({ label, values, onChange, placeholder }) {
  const [text, setText] = useState('');
  const add = () => {
    const v = text.trim();
    if (v && !values.includes(v)) onChange([...values, v]);
    setText('');
  };
  return (
    <div className="a-field"><span>{label}</span>
      <div className="a-tags">
        {values.map((v) => <span key={v} className="a-tag">{v}<button type="button" onClick={() => onChange(values.filter((x) => x !== v))}>×</button></span>)}
        <input value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} onBlur={add} />
      </div>
    </div>
  );
}

export default function ProductForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [p, setP] = useState(blank);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [imgUrl, setImgUrl] = useState('');

  useEffect(() => {
    if (id) api(`/admin/products/${id}`, { as: 'admin' }).then((d) => setP(d.product)).catch((e) => toast(e.message, 'error'));
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const stock = (c, s) => p.variants.find((v) => v.color === c && v.size === s)?.stock ?? 0;
  const setStock = (c, s, val) => {
    const n = Math.max(0, parseInt(val, 10) || 0);
    const rest = p.variants.filter((v) => !(v.color === c && v.size === s));
    set('variants', [...rest, { color: c, size: s, stock: n }]);
  };

  const upload = async (e) => {
    const files = [...e.target.files];
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append('images', f));
    try { const d = await api('/admin/products/upload', { method: 'POST', as: 'admin', body: fd }); set('images', [...p.images, ...d.urls]); }
    catch (err) { toast(err.message, 'error'); }
    e.target.value = '';
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    const body = {
      ...p, mrp: Number(p.mrp), offerPrice: Number(p.offerPrice), gstPercent: p.gstApplicable ? Number(p.gstPercent) : 0,
      variants: p.colors.flatMap((c) => p.sizes.map((s) => ({ color: c, size: s, stock: stock(c, s) }))),
    };
    delete body._id; delete body.createdAt; delete body.updatedAt; delete body.__v; delete body.totalStock; delete body.discountPercent;
    try {
      await api(id ? `/admin/products/${id}` : '/admin/products', { method: id ? 'PUT' : 'POST', as: 'admin', body });
      toast('Product saved', 'success');
      navigate('/admin/products');
    } catch (err) {
      const m = {};
      (err.details || []).forEach((x) => { m[x.path] = x.message; });
      setErrors(m);
      toast(err.message, 'error');
    } finally { setBusy(false); }
  };

  const err = (k) => errors[k] && <small className="a-error">{errors[k]}</small>;

  return (
    <form onSubmit={submit} className="a-form">
      <h1>{id ? 'Edit product' : 'Add product'}</h1>
      <div className="a-panel a-grid">
        <label className="a-field wide"><span>Product name *</span><input value={p.name} onChange={(e) => set('name', e.target.value)} />{err('name')}</label>
        <label className="a-field wide"><span>Description</span><textarea rows="4" value={p.description} onChange={(e) => set('description', e.target.value)} /></label>
        <label className="a-field"><span>Category *</span><input value={p.category} onChange={(e) => set('category', e.target.value)} />{err('category')}</label>
        <label className="a-field"><span>Status</span><select value={p.status} onChange={(e) => set('status', e.target.value)}><option>Active</option><option>Inactive</option></select></label>
        <label className="a-field"><span>MRP (₹) *</span><input type="number" min="0" step="0.01" value={p.mrp} onChange={(e) => set('mrp', e.target.value)} />{err('mrp')}</label>
        <label className="a-field"><span>Offer price (₹) *</span><input type="number" min="0" step="0.01" value={p.offerPrice} onChange={(e) => set('offerPrice', e.target.value)} />{err('offerPrice')}</label>
        <label className="a-field"><span>GST applicable?</span><select value={p.gstApplicable ? 'yes' : 'no'} onChange={(e) => set('gstApplicable', e.target.value === 'yes')}><option value="no">No</option><option value="yes">Yes</option></select></label>
        {p.gstApplicable && <label className="a-field"><span>GST % *</span><input type="number" min="0" max="100" step="0.01" value={p.gstPercent} onChange={(e) => set('gstPercent', e.target.value)} />{err('gstPercent')}</label>}
        <label className="a-check"><input type="checkbox" checked={p.featured} onChange={(e) => set('featured', e.target.checked)} /> Featured product (shown on home page)</label>
      </div>

      <div className="a-panel">
        <h3>Images</h3>
        <div className="a-imgs">{p.images.map((u) => <div key={u} className="a-img"><img src={imageUrl(u)} alt="" /><button type="button" onClick={() => set('images', p.images.filter((x) => x !== u))}>×</button></div>)}</div>
        <div className="a-actions">
          <input type="file" accept="image/*" multiple onChange={upload} />
          <input placeholder="…or paste an image URL" value={imgUrl} onChange={(e) => setImgUrl(e.target.value)} />
          <button type="button" className="a-btn" onClick={() => { if (imgUrl.trim()) { set('images', [...p.images, imgUrl.trim()]); setImgUrl(''); } }}>Add URL</button>
        </div>
      </div>

      <div className="a-panel">
        <h3>Colours, sizes & stock</h3>
        <TagInput label="Colours (press Enter)" values={p.colors} onChange={(v) => set('colors', v)} placeholder="e.g. Red" />{err('colors')}
        <TagInput label="Sizes (press Enter)" values={p.sizes} onChange={(v) => set('sizes', v)} placeholder="e.g. M" />{err('sizes')}
        {p.colors.length > 0 && p.sizes.length > 0 && (
          <table className="a-table stock-table">
            <thead><tr><th>Colour \ Size</th>{p.sizes.map((s) => <th key={s}>{s}</th>)}</tr></thead>
            <tbody>{p.colors.map((c) => (
              <tr key={c}><td><b>{c}</b></td>{p.sizes.map((s) => <td key={s}><input type="number" min="0" value={stock(c, s)} onChange={(e) => setStock(c, s, e.target.value)} /></td>)}</tr>
            ))}</tbody>
          </table>
        )}
        <p className="a-muted">Stock is stored separately for every colour + size combination.</p>
      </div>

      <div className="a-actions"><button type="button" className="a-btn" onClick={() => navigate('/admin/products')}>Cancel</button><button className="a-btn primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button></div>
    </form>
  );
}
