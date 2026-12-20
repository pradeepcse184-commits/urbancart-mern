import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useCart } from '../context/Cart.jsx';
import { useUserAuth } from '../context/Auth.jsx';
import { useWishlist } from '../context/Wishlist.jsx';
import CartDrawer from './CartDrawer.jsx';

function Header() {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const cart = useCart();
  const wishlist = useWishlist();
  const { user } = useUserAuth();

  const search = (e) => {
    e.preventDefault();
    navigate(`/products${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <header className="site-header">
      <div className="container header-row">
        <Link to="/" className="logo">Urban<span>Cart</span></Link>
        <nav className="main-nav">
          <NavLink to="/" end>Home</NavLink>
          <NavLink to="/products">Shop</NavLink>
          <NavLink to="/products?offers=1">Offers</NavLink>
        </nav>
        <form className="search" onSubmit={search}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" aria-label="Search products" />
          <button type="submit">Search</button>
        </form>
        <div className="header-icons">
          <Link to="/user/wishlist" title="Wishlist" className="icon-btn">♡{wishlist.count > 0 && <b className="badge">{wishlist.count}</b>}</Link>
          <Link to="/user" title={user ? 'My account' : 'Login'} className="icon-btn">{user ? '👤' : 'Login'}</Link>
          <button className="icon-btn" title="Cart" onClick={() => cart.setOpen(true)}>🛒{cart.count > 0 && <b className="badge">{cart.count}</b>}</button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div><h4>UrbanCart</h4><p>Quality fashion delivered to your door.</p></div>
        <div><h4>Quick links</h4><Link to="/products">Shop all</Link><Link to="/user/orders">My orders</Link><Link to="/user/wishlist">Wishlist</Link></div>
        <div><h4>Contact</h4><p>support@example.com</p><p>+91 90000 00000</p><p>12 Market Road, Chennai</p></div>
      </div>
      <div className="copyright">© {new Date().getFullYear()} UrbanCart. All rights reserved.</div>
    </footer>
  );
}

export default function CustomerLayout() {
  return (
    <div className="customer-app">
      <Header />
      <main className="container main"><Outlet /></main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
