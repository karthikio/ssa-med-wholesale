import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from './config/firebase';
import { useAdmin } from './hooks/useAdmin';
import Navbar from './components/Navbar';
import ScrollToTop from './components/ScrollToTop';
import Home from './pages/Home';
import Profile from './pages/Profile';
import Admin from './pages/Admin';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import SignIn from './pages/SignIn';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import OrderSuccess from './pages/OrderSuccess';
;

import ProtectedRoute from './components/ProtectedRoute';
import './App.css';

function App() {
  const [user, loading] = useAuthState(auth);
  const { isAdmin } = useAdmin(user);

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '100vh',
        fontSize: '1.2rem',
        color: 'var(--color-primary)'
      }}>
        Loading...
      </div>
    );
  }

  return (
    <Router>
      <ScrollToTop />
      <div className="app">
        <Navbar />
        <main className="main-content">
          <Routes>

            <Route 
              path="/" 
              element={
                isAdmin ? <Navigate to="/admin" replace /> : <Home />
              } 
            />

            <Route 
              path="/products" 
              element={
                isAdmin ? <Navigate to="/admin" replace /> :<Products />} 
            />

            <Route 
              path="/product/:id" 
              element={
              isAdmin ? <Navigate to="/admin" replace /> : <ProductDetail />} 
            />

            <Route 
              path="/cart" 
              element={isAdmin ? <Navigate to="/admin" replace /> : <Cart />} 
            />

            <Route path="/checkout" element={
              isAdmin ? <Navigate to="/admin" replace /> : <Checkout />
            } />

            <Route path="/order-success" element={
              user ? <OrderSuccess /> : <Navigate to="/signin" replace />
            } />


            <Route 
              path="/signin" 
              element={<SignIn />} 
            />

            <Route 
              path="/profile" 
              element={
                user ? <Profile /> : <Navigate to="/" replace />
              } 
            />

            <Route 
              path="/admin" 
              element={
                <ProtectedRoute adminOnly={true}>
                  <Admin />
                </ProtectedRoute>
              } 
            />


            <Route 
              path="*" 
              element={
                isAdmin ? <Navigate to="/admin" replace /> : <Navigate to="/" replace />
              } 
            />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
