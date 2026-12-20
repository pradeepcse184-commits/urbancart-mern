import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAdminAuth, useUserAuth } from './context/Auth.jsx';

import CustomerLayout from './components/CustomerLayout.jsx';
import Home from './pages/customer/Home.jsx';
import Products from './pages/customer/Products.jsx';
import ProductDetail from './pages/customer/ProductDetail.jsx';
import Checkout from './pages/customer/Checkout.jsx';

import UserLogin from './pages/user/UserLogin.jsx';
import UserLayout from './pages/user/UserLayout.jsx';
import UserOverview from './pages/user/Overview.jsx';
import UserOrders from './pages/user/Orders.jsx';
import UserOrderDetail from './pages/user/OrderDetail.jsx';
import UserWishlist from './pages/user/Wishlist.jsx';
import UserProfile from './pages/user/Profile.jsx';

import AdminLogin from './pages/admin/AdminLogin.jsx';
import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminDashboard from './pages/admin/Dashboard.jsx';
import AdminOrders from './pages/admin/Orders.jsx';
import AdminOrderDetail from './pages/admin/OrderDetail.jsx';
import AdminProducts from './pages/admin/Products.jsx';
import AdminProductForm from './pages/admin/ProductForm.jsx';
import AdminUsers from './pages/admin/Users.jsx';
import AdminUserDetail from './pages/admin/UserDetail.jsx';
import AdminReports from './pages/admin/Reports.jsx';
import AdminSettings from './pages/admin/Settings.jsx';
import AdminBanners from './pages/admin/Banners.jsx';

export function UserGuard({ children }) {
  const { user, loading } = useUserAuth();
  const loc = useLocation();
  if (loading) return <div className="page-loading">Loading…</div>;
  if (!user) return <Navigate to={`/user/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  return children;
}

function AdminGuard({ children }) {
  const { user: admin, loading } = useAdminAuth();
  if (loading) return <div className="page-loading">Loading…</div>;
  if (!admin) return <Navigate to="/admin/login" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Interface 1 + 2: customer website and user dashboard (domain.com, domain.com/user) */}
      <Route element={<CustomerLayout />}>
        <Route index element={<Home />} />
        <Route path="products" element={<Products />} />
        <Route path="products/:id" element={<ProductDetail />} />
        <Route path="checkout" element={<UserGuard><Checkout /></UserGuard>} />
        <Route path="user/login" element={<UserLogin />} />
        <Route path="user" element={<UserGuard><UserLayout /></UserGuard>}>
          <Route index element={<UserOverview />} />
          <Route path="orders" element={<UserOrders />} />
          <Route path="orders/:orderId" element={<UserOrderDetail />} />
          <Route path="wishlist" element={<UserWishlist />} />
          <Route path="profile" element={<UserProfile />} />
        </Route>
      </Route>

      {/* Interface 3: admin dashboard (domain.com/admin) - own routing, layout, styles and session */}
      <Route path="admin/login" element={<AdminLogin />} />
      <Route path="admin" element={<AdminGuard><AdminLayout /></AdminGuard>}>
        <Route index element={<AdminDashboard />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="orders/:orderId" element={<AdminOrderDetail />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/new" element={<AdminProductForm />} />
        <Route path="products/:id" element={<AdminProductForm />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="users/:id" element={<AdminUserDetail />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="banners" element={<AdminBanners />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
