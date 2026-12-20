import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useUserAuth } from '../../context/Auth.jsx';

export default function UserLayout() {
  const { user, logout } = useUserAuth();
  const navigate = useNavigate();
  return (
    <div className="dash-layout">
      <aside className="dash-side">
        <div className="dash-user"><b>{user.name || 'My account'}</b><small>{user.email}</small></div>
        <NavLink to="/user" end>Overview</NavLink>
        <NavLink to="/user/orders">My orders</NavLink>
        <NavLink to="/user/wishlist">Wishlist</NavLink>
        <NavLink to="/user/profile">Profile & addresses</NavLink>
        <button className="link danger" onClick={() => { logout(); navigate('/'); }}>Logout</button>
      </aside>
      <section className="dash-main"><Outlet /></section>
    </div>
  );
}
