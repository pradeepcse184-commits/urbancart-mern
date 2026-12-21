import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { ToastProvider } from './context/Toast.jsx';
import { AdminAuthProvider, UserAuthProvider } from './context/Auth.jsx';
import { CartProvider } from './context/Cart.jsx';
import { WishlistProvider } from './context/Wishlist.jsx';
import './styles/customer.css';
import './styles/admin.css';
import './styles/mobile.css';
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <UserAuthProvider>
          <AdminAuthProvider>
            <WishlistProvider>
              <CartProvider>
                <App />
              </CartProvider>
            </WishlistProvider>
          </AdminAuthProvider>
        </UserAuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
