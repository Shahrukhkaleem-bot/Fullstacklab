import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import Toasts from './components/Toasts.jsx';
import Home from './pages/Home.jsx';
import Cart from './pages/Cart.jsx';
import Checkout from './pages/Checkout.jsx';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';

const TITLES = { '/cart': 'Your cart', '/checkout': 'Checkout', '/login': 'Log in', '/signup': 'Sign up' };

// A single-page app does not scroll by itself on navigation, so do it here.
function useScrollAndTitle() {
  const location = useLocation();
  useEffect(() => {
    document.title = TITLES[location.pathname]
      ? `${TITLES[location.pathname]} · TechNest`
      : 'TechNest · Gadgets for Students';
    if (location.state?.keepScroll) return;
    const target = location.hash && document.querySelector(location.hash);
    if (target) target.scrollIntoView({ behavior: 'smooth' });
    else window.scrollTo(0, 0);
  }, [location.key]);
}

export default function App() {
  useScrollAndTitle();
  const { pathname } = useLocation();
  const isAuthPage = pathname === '/login' || pathname === '/signup';

  return (
    <div className={isAuthPage ? 'auth-bg d-flex flex-column' : ''}>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!isAuthPage && <Footer />}
      <Toasts />
    </div>
  );
}
