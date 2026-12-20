import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, formatMoney, imageUrl } from '../../api.js';
import { useCart } from '../../context/Cart.jsx';
import { useToast } from '../../context/Toast.jsx';
import { useWishlist } from '../../context/Wishlist.jsx';
import VariantSelector, { StockLabel, defaultVariant, stockOf } from '../../components/VariantSelector.jsx';

export default function ProductDetail() {
  const { id } = useParams();
  const cart = useCart();
  const toast = useToast();
  const wishlist = useWishlist();
  const [product, setProduct] = useState(null);
  const [error, setError] = useState('');
  const [sel, setSel] = useState({ color: '', size: '' });
  const [qty, setQty] = useState(1);
  const [img, setImg] = useState(0);

  useEffect(() => {
    api(`/products/${id}`).then(({ product: p }) => { setProduct(p); setSel(defaultVariant(p)); }).catch((e) => setError(e.message));
  }, [id]);

  if (error) return <p className="error center">{error}</p>;
  if (!product) return <p className="muted">Loading…</p>;

  const stock = stockOf(product, sel.color, sel.size);
  const max = Math.max(1, stock);
  const addToCart = async () => {
    try {
      await cart.add({ productId: product._id, color: sel.color, size: sel.size, qty });
      toast('Added to cart', 'success');
      cart.setOpen(true);
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="detail">
      <div className="gallery">
        <img className="main-img" src={imageUrl(product.images[img])} alt={product.name} />
        <div className="thumbs">
          {product.images.map((u, i) => <img key={u + i} src={imageUrl(u)} alt="" className={i === img ? 'active' : ''} onClick={() => setImg(i)} />)}
        </div>
      </div>
      <div className="detail-info">
        <small className="muted">{product.category}</small>
        <h1>{product.name}</h1>
        <div className="price big">
          <b>{formatMoney(product.offerPrice)}</b>
          {product.mrp > product.offerPrice && (<><s>{formatMoney(product.mrp)}</s><span className="discount-inline">{product.discountPercent}% off</span></>)}
        </div>
        <small className="muted">{product.gstApplicable ? `GST ${product.gstPercent}% extra` : 'Inclusive of all taxes (no GST)'}</small>
        <p className="desc">{product.description}</p>
        <VariantSelector product={product} value={sel} onChange={(v) => { setSel(v); setQty(1); }} />
        <p><StockLabel stock={stock} /></p>
        <div className="qty big-qty">
          <span className="opt-label">Quantity</span>
          <button onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1}>−</button>
          <span>{qty}</span>
          <button onClick={() => setQty(Math.min(max, qty + 1))} disabled={qty >= max}>+</button>
        </div>
        <div className="actions">
          <button className="btn primary" disabled={stock <= 0} onClick={addToCart}>{stock <= 0 ? 'Out of stock' : 'Add to cart'}</button>
          <button className="btn" onClick={() => wishlist.toggle(product._id)}>{wishlist.has(product._id) ? '♥ In wishlist' : '♡ Add to wishlist'}</button>
        </div>
      </div>
    </div>
  );
}
