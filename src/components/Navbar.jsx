import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../config/firebase';
import { doc, onSnapshot } from 'firebase/firestore';
import { signOut } from 'firebase/auth';
import { useAdmin } from '../hooks/useAdmin';
import { Menu, X, User, LogOut, LayoutDashboard, Home as HomeIcon, ShoppingCart, Search } from 'lucide-react';
import './Navbar.css';

const Navbar = () => {
  const [user] = useAuthState(auth);
  const { isAdmin } = useAdmin(user);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      const userRef = doc(db, 'users', user.uid);
      const unsubscribe = onSnapshot(userRef, (doc) => {
        if (doc.exists()) {
          const cart = doc.data().cart || [];
          // Count unique products, not total quantities
          setCartCount(cart.length);
        }
      });
      return () => unsubscribe();
    } else {
      setCartCount(0);
    }
  }, [user]);


  const handleSignOut = async () => {
    try {
      await signOut(auth);
      navigate('/');
      setShowMobileMenu(false);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  const toggleMobileMenu = () => {
    setShowMobileMenu(!showMobileMenu);
  };

  const closeMobileMenu = () => {
    setShowMobileMenu(false);
  };

  const handleSearchClick = () => {
    navigate('/products');
    closeMobileMenu();
  };

  return (
    <nav className="navbar">
      <div className="nav-container">
        <Link
          to={isAdmin ? "/admin" : "/"}
          className="nav-logo"
          onClick={closeMobileMenu}
        >
          {/* <img src="/logo/logo.png" alt="SRI SARATHAA AGENCIES Logo" className="logo-image" /> */}
          <span>SSA Medical Wholesale</span>
        </Link>


        <ul className="nav-menu desktop-menu">
          {!isAdmin && (
            <>
              <li className="nav-item">
                <Link to="/" className="nav-link">
                  <HomeIcon size={18} />
                  Home
                </Link>
              </li>
              <li className="nav-item">
                <button onClick={handleSearchClick} className="nav-link nav-link-button">
                  <Search size={18} />
                  Search
                </button>
              </li>
            </>
          )}

          {isAdmin && (
            <li className="nav-item">
              <Link to="/admin" className="nav-link">
                <LayoutDashboard size={18} />
                Dashboard
              </Link>
            </li>
          )}

          {user && !isAdmin && (
            <>
              <li className="nav-item">
                <Link to="/cart" className="nav-link cart-link">
                  <ShoppingCart size={18} />
                  Cart
                  {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
                </Link>
              </li>
              <li className="nav-item">
                <Link to="/profile" className="nav-link">
                  <User size={18} />
                  Profile
                </Link>
              </li>
            </>
          )}
        </ul>

        <div className="nav-actions">
          {user ? (
            <div className="user-info">
              <img
                referrerPolicy="no-referrer"
                src={user.photoURL || '/user.png'}
                alt={user.displayName}
                className="user-avatar"
              />
              <div className="user-details">
                <span className="user-name">{user.displayName}</span>
                {isAdmin && <span className="admin-badge">Admin</span>}
              </div>
              <button className="btn-sign-out" onClick={handleSignOut}>
                <LogOut size={18} />
                Sign Out
              </button>
            </div>
          ) : (
            <Link to="/signin" className="btn-sign-in">
              Sign In
            </Link>
          )}

          <button className="mobile-menu-toggle" onClick={toggleMobileMenu}>
            {showMobileMenu ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {showMobileMenu && (
        <>
          <div className="mobile-overlay" onClick={closeMobileMenu}></div>
          <div className="mobile-menu">
            {!isAdmin && (
              <>
                <Link to="/" className="mobile-menu-item" onClick={closeMobileMenu}>
                  <HomeIcon size={20} />
                  Home
                </Link>
                <button onClick={handleSearchClick} className="mobile-menu-item">
                  <Search size={20} />
                  Search Products
                </button>
              </>
            )}

            {user ? (
              <>
                {isAdmin && (
                  <Link to="/admin" className="mobile-menu-item" onClick={closeMobileMenu}>
                    <LayoutDashboard size={20} />
                    Dashboard
                  </Link>
                )}

                {!isAdmin && (
                  <Link to="/cart" className="mobile-menu-item" onClick={closeMobileMenu}>
                    <ShoppingCart size={20} />
                    Cart
                    {cartCount > 0 && <span className="cart-badge-mobile">{cartCount}</span>}
                  </Link>
                )}

                <Link to="/profile" className="mobile-menu-item" onClick={closeMobileMenu}>
                  <User size={20} />
                  Profile
                </Link>

                <div className="mobile-menu-divider"></div>

                <button className="mobile-menu-item danger" onClick={handleSignOut}>
                  <LogOut size={20} />
                  Sign Out
                </button>
              </>
            ) : (
              <Link to="/signin" className="mobile-menu-item" onClick={closeMobileMenu}>
                <LogOut size={20} />
                Sign In
              </Link>
            )}
          </div>
        </>
      )}
    </nav>
  );
};

export default Navbar;
