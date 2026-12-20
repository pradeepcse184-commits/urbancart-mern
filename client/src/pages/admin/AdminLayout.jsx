import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAdminAuth } from '../../context/Auth.jsx';

const links = [
  ['/admin', 'Dashboard', true], ['/admin/orders', 'Orders'], ['/admin/products', 'Products'], ['/admin/users', 'Users'],
  ['/admin/reports', 'Sales reports'], ['/admin/banners', 'Banners'], ['/admin/settings', 'Configuration'],
];

export default function AdminLayout() {
  const { user, logout } = useAdminAuth();
  const navigate = useNavigate();
  return (
    <div className="admin-app admin-shell">
      <aside className="admin-side">
        <div className="admin-brand">⚙ Admin</div>
        {links.map(([to, label, end]) => <NavLink key={to} to={to} end={end}>{label}</NavLink>)}
        <div className="admin-side-foot">
          <small>{user.email}</small>
          <button onClick={() => { logout(); navigate('/admin/login'); }}>Sign out</button>
        </div>
      </aside>
      <main className="admin-main"><Outlet /></main>
    </div>
  );
}
