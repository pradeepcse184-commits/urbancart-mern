import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, imageUrl } from '../../api.js';
import ProductCard from '../../components/ProductCard.jsx';

function Section({ title, link, products }) {
  if (!products.length) return null;
  return (
    <section className="section">
      <div className="section-head"><h2>{title}</h2><Link to={link}>View all →</Link></div>
      <div className="grid">{products.map((p) => <ProductCard key={p._id} product={p} />)}</div>
    </section>
  );
}

export default function Home() {
  const [banners, setBanners] = useState([]);
  const [idx, setIdx] = useState(0);
  const [meta, setMeta] = useState({ categories: [] });
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [offers, setOffers] = useState([]);

  useEffect(() => {
    api('/banners').then((d) => setBanners(d.items)).catch(() => {});
    api('/products/meta').then(setMeta).catch(() => {});
    api('/products', { params: { featured: 1, limit: 4 } }).then((d) => setFeatured(d.items)).catch(() => {});
    api('/products', { params: { sort: 'latest', limit: 4 } }).then((d) => setLatest(d.items)).catch(() => {});
    api('/products', { params: { offers: 1, limit: 4 } }).then((d) => setOffers(d.items)).catch(() => {});
  }, []);

  useEffect(() => {
    if (banners.length < 2) return undefined;
    const t = setInterval(() => setIdx((i) => (i + 1) % banners.length), 5000);
    return () => clearInterval(t);
  }, [banners.length]);

  const banner = banners[idx];
  return (
    <>
      {banner && (
        <Link to={banner.link || '/products'} className="hero" style={{ backgroundImage: `url(${imageUrl(banner.image)})` }}>
          <div className="hero-text"><h1>{banner.title}</h1><p>{banner.subtitle}</p><span className="btn primary">Shop now</span></div>
        </Link>
      )}
      {meta.categories.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>Shop by category</h2></div>
          <div className="category-row">
            {meta.categories.map((c) => <Link key={c} to={`/products?category=${encodeURIComponent(c)}`} className="category-pill">{c}</Link>)}
          </div>
        </section>
      )}
      <Section title="Featured products" link="/products?featured=1" products={featured} />
      <Section title="Latest products" link="/products?sort=latest" products={latest} />
      <Section title="Offers & discounts" link="/products?offers=1" products={offers} />
    </>
  );
}
