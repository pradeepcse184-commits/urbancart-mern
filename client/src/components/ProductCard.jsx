import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatMoney, imageUrl } from '../api.js';
import { useCart } from '../context/Cart.jsx';
import { useToast } from '../context/Toast.jsx';
import { useWishlist } from '../context/Wishlist.jsx';
import VariantSelector, { StockLabel, defaultVariant, stockOf } from './VariantSelector.jsx';

export default function ProductCard({ product }) {
  const cart = useCart();
  const toast = useToast();
  const wishlist = useWishlist();
  const [sel, setSel] = useState(() => defaultVariant(product));
  const stock = stockOf(product, sel.color, sel.size);
  const inWishlist = wishlist.has(product._id);

  const add = async () => {
    try {
      await cart.add({ productId: product._id, color: sel.color, size: sel.size, qty: 1 });
      toast('Added to cart', 'success');
      cart.setOpen(true);
    } catch (e) { toast(e.message, 'error'); }
  };

  return (
    <div className="product-card">
      <Link to={`/products/${product._id}`} className="pc-img">
        <img src={imageUrl(product.images[0])} alt={product.name} loading="lazy" />
        {product.discountPercent > 0 && <span className="discount-tag">{product.discountPercent}% OFF</span>}
      </Link>
      <button className={`wish-btn ${inWishlist ? 'on' : ''}`} onClick={() => wishlist.toggle(product._id)} aria-label="Toggle wishlist">{inWishlist ? '♥' : '♡'}</button>
      <div className="pc-body">
        <Link to={`/products/${product._id}`} className="pc-name">{product.name}</Link>
        <div className="price">
          <b>{formatMoney(product.offerPrice)}</b>
          {product.mrp > product.offerPrice && <s>{formatMoney(product.mrp)}</s>}
        </div>
        <VariantSelector product={product} value={sel} onChange={setSel} compact />
        <StockLabel stock={stock} />
        <button className="btn primary block" disabled={stock <= 0} onClick={add}>{stock <= 0 ? 'Unavailable' : 'Add to cart'}</button>
      </div>
    </div>
  );
}
