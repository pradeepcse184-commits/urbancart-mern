import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import ProductCard from '../../components/ProductCard.jsx';
import { Pagination } from '../../components/common.jsx';

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [meta, setMeta] = useState({ categories: [], colors: [], sizes: [], price: { min: 0, max: 0 } });
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [price, setPrice] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });

  const get = (k, d = '') => params.get(k) || d;
  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries({ page: '', ...patch }).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  useEffect(() => { api('/products/meta').then(setMeta).catch(() => {}); }, []);
  useEffect(() => {
    setLoading(true);
    api('/products', { params: Object.fromEntries(params) })
      .then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [params]);

  const clear = () => { setPrice({ min: '', max: '' }); setParams({}); };

  return (
    <div className="shop-layout">
      <aside className="filters">
        <h3>Filters</h3>
        <label>Category
          <select value={get('category')} onChange={(e) => set({ category: e.target.value })}>
            <option value="">All</option>{meta.categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Colour
          <select value={get('color')} onChange={(e) => set({ color: e.target.value })}>
            <option value="">All</option>{meta.colors.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Size
          <select value={get('size')} onChange={(e) => set({ size: e.target.value })}>
            <option value="">All</option>{meta.sizes.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label>Price range (₹)
          <div className="two">
            <input type="number" min="0" placeholder={`Min ${meta.price.min}`} value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} />
            <input type="number" min="0" placeholder={`Max ${meta.price.max}`} value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} />
          </div>
          <button className="btn" onClick={() => set({ minPrice: price.min, maxPrice: price.max })}>Apply price</button>
        </label>
        <button className="btn" onClick={clear}>Clear filters</button>
      </aside>

      <section>
        <div className="list-head">
          <h2>{get('search') ? `Results for “${get('search')}”` : get('offers') ? 'Offers' : 'All products'} <small>({data.total})</small></h2>
          <label className="inline">Sort by
            <select value={get('sort', 'latest')} onChange={(e) => set({ sort: e.target.value })}>
              <option value="latest">Latest first</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
            </select>
          </label>
        </div>
        {loading ? <p className="muted">Loading…</p> : data.items.length === 0 ? <p className="muted">No products match your filters.</p> : (
          <div className="grid">{data.items.map((p) => <ProductCard key={p._id} product={p} />)}</div>
        )}
        <Pagination page={data.page} pages={data.pages} onPage={(p) => set({ page: String(p) })} />
      </section>
    </div>
  );
}
