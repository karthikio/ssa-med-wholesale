import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../config/firebase';
import { doc, getDoc, updateDoc, onSnapshot } from 'firebase/firestore';
import { Trash2, Plus, Minus, ShoppingBag, ArrowRight, BriefcaseMedical, AlertTriangle, MapPin } from 'lucide-react';
import LocationBadge from '../components/LocationBadge';
import LocationModal from '../components/LocationModal';
import Footer from '../components/Footer';
import './Cart.css';


const Cart = () => {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(false);


  useEffect(() => {
    if (!user) {
      navigate('/signin');
      return;
    }


    const userRef = doc(db, 'users', user.uid);
    let productUnsubscribers = [];


    const unsubscribeUser = onSnapshot(userRef, async (userDoc) => {
      if (userDoc.exists()) {
        const cart = userDoc.data().cart || [];

        // Load delivery location
        if (userDoc.data().deliveryLocation) {
          setUserLocation(userDoc.data().deliveryLocation);
        }

        productUnsubscribers.forEach(unsub => unsub());
        productUnsubscribers = [];


        if (cart.length === 0) {
          setCartItems([]);
          setLoading(false);
          return;
        }


        const itemsData = [];

        cart.forEach((item) => {
          const productRef = doc(db, 'products', item.productId);
          const unsubProduct = onSnapshot(productRef, (productDoc) => {
            if (productDoc.exists()) {
              const productData = { id: productDoc.id, ...productDoc.data() };

              const existingIndex = itemsData.findIndex(i => i.productId === item.productId);
              const itemWithData = {
                ...item,
                productData: productData
              };


              if (existingIndex > -1) {
                itemsData[existingIndex] = itemWithData;
              } else {
                itemsData.push(itemWithData);
              }


              setCartItems([...itemsData]);
            }
          });


          productUnsubscribers.push(unsubProduct);
        });


        setLoading(false);
      } else {
        setLoading(false);
      }
    });


    return () => {
      unsubscribeUser();
      productUnsubscribers.forEach(unsub => unsub());
    };
  }, [user, navigate]);


  const handleLocationConfirmed = async (locationData) => {
    setUserLocation(locationData);
    setShowLocationModal(false);

    if (user) {
      try {
        const userRef = doc(db, 'users', user.uid);
        await updateDoc(userRef, {
          deliveryLocation: {
            ...locationData,
            lastChecked: new Date().toISOString()
          }
        });
      } catch (error) {
        console.error('Error saving location:', error);
      }
    }
  };


  const updateCartQuantity = async (productId, newQuantity) => {
    if (newQuantity < 1) return;


    const item = cartItems.find(i => i.productId === productId);
    if (!item) return;


    if (newQuantity > item.productData.stock) {
      alert(`Cannot add more. Only ${item.productData.stock} items available in stock.`);
      return;
    }


    try {
      const userRef = doc(db, 'users', user.uid);
      const updatedCart = cartItems.map(item =>
        item.productId === productId
          ? { ...item, quantity: newQuantity }
          : item
      );


      await updateDoc(userRef, {
        cart: updatedCart.map(({ productData, ...item }) => item)
      });
    } catch (error) {
      console.error('Error updating quantity:', error);
      alert('Failed to update quantity. Please try again.');
    }
  };


  const removeFromCart = async (productId) => {
    try {
      const userRef = doc(db, 'users', user.uid);
      const updatedCart = cartItems.filter(item => item.productId !== productId);


      await updateDoc(userRef, {
        cart: updatedCart.map(({ productData, ...item }) => item)
      });
    } catch (error) {
      console.error('Error removing item:', error);
      alert('Failed to remove item. Please try again.');
    }
  };


  const adjustToMaxStock = async (productId, maxStock) => {
    await updateCartQuantity(productId, maxStock);
  };


  const calculateTotal = () => {
    return cartItems.reduce((total, item) => {
      return total + (parseFloat(item.productData.price) * item.quantity);
    }, 0);
  };


  const calculateShipping = () => {
    if (calculateTotal() >= 300) return 0;
    return userLocation?.shipping || 15;
  };


  const hasStockIssues = () => {
    return cartItems.some(item =>
      item.productData.stock === 0 || item.quantity > item.productData.stock
    );
  };


  if (loading) {
    return (
      <div className="cart-loading">
        <BriefcaseMedical size={64} className="loading-spinner" />
        <p>Loading cart...</p>
      </div>
    );
  }


  if (cartItems.length === 0) {
    return (
      <div className="cart-page">
        <div className="cart-container">
          <div className="empty-cart">
            <ShoppingBag size={80} strokeWidth={1} />
            <h2>Your cart is empty</h2>
            <p>Add some products to get started!</p>
            <button className="btn-continue-shopping" onClick={() => navigate('/products')}>
              Continue Shopping
            </button>
          </div>
        </div>
        <Footer />
      </div>
    );
  }


  return (
    <div className="cart-page">
      <div className="cart-container">
        <h1 className="cart-title">Shopping Cart</h1>


        <div className="cart-content">
          <div className="cart-items-section">
            {cartItems.map((item) => {
              const isOutOfStock = item.productData.stock === 0;
              const exceedsStock = item.quantity > item.productData.stock;
              const isLowStock = item.productData.stock > 0 && item.productData.stock < 10;


              const primaryImage = (Array.isArray(item.productData.images) && item.productData.images.length > 0)
                ? item.productData.images[0].url
                : item.productData.imageUrl;

              return (
                <div key={item.productId} className="cart-item">
                  <div
                    className="cart-item-image"
                    onClick={() => navigate(`/product/${item.productId}`)}
                  >
                    {primaryImage ? (
                      <img src={primaryImage} alt={item.productData.name} />
                    ) : (
                      <div className="no-image-cart">
                        <BriefcaseMedical size={40} strokeWidth={1.5} />
                      </div>
                    )}
                    {isOutOfStock && (
                      <div className="cart-stock-overlay">
                        <span>Out of Stock</span>
                      </div>
                    )}
                  </div>


                  <div className="cart-item-details">
                    <h3
                      className="cart-item-name"
                      onClick={() => navigate(`/product/${item.productId}`)}
                    >
                      {item.productData.name}
                    </h3>
                    {item.productData.scientificName && (
                      <p className="cart-item-scientific">{item.productData.scientificName}</p>
                    )}
                    <p className="cart-item-price">
                      ${parseFloat(item.productData.price).toFixed(2)} each
                    </p>


                    {(() => {
                      const stock = Number(item.productData.stock);
                      const quantity = Number(item.quantity);


                      if (stock <= 0) {
                        return (
                          <div className="cart-stock-status out-of-stock">
                            <AlertTriangle size={14} />
                            <span>Out of stock</span>
                          </div>
                        );
                      } else if (quantity > stock) {
                        return (
                          <div className="cart-stock-status exceeds">
                            <AlertTriangle size={14} />
                            <span>Only {stock} available</span>
                            <button
                              className="btn-adjust-stock"
                              onClick={() => adjustToMaxStock(item.productId, stock)}
                            >
                              Adjust
                            </button>
                          </div>
                        );
                      } else if (stock > 0 && stock < 10) {
                        return (
                          <div className="cart-stock-status low-stock">
                            <AlertTriangle size={14} />
                            <span>{stock} left in stock</span>
                          </div>
                        );
                      } else {
                        return (
                          <div className="cart-stock-status in-stock">
                            <span>{stock} in stock</span>
                          </div>
                        );
                      }
                    })()}



                  </div>


                  <div className="cart-item-actions">
                    <div className="quantity-controls-cart">
                      <button
                        onClick={() => updateCartQuantity(item.productId, item.quantity - 1)}
                        disabled={item.quantity <= 1 || isOutOfStock}
                      >
                        <Minus size={16} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        onClick={() => updateCartQuantity(item.productId, item.quantity + 1)}
                        disabled={item.quantity >= item.productData.stock || isOutOfStock}
                      >
                        <Plus size={16} />
                      </button>
                    </div>


                    <p className="cart-item-subtotal">
                      ${(parseFloat(item.productData.price) * item.quantity).toFixed(2)}
                    </p>


                    <button
                      className="btn-remove"
                      onClick={() => removeFromCart(item.productId)}
                      title="Remove from cart"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>


          <div className="cart-summary">
            <h2>Order Summary</h2>

            {userLocation && userLocation.available && (
              <LocationBadge
                location={userLocation}
                onChangeLocation={() => setShowLocationModal(true)}
              />
            )}

            {!userLocation && (
              <div className="cart-location-warning">
                <MapPin size={16} />
                <span>Add delivery location to see accurate shipping</span>
                <button onClick={() => setShowLocationModal(true)}>Check Now</button>
              </div>
            )}

            {userLocation && !userLocation.available && (
              <div className="cart-location-error">
                <MapPin size={16} />
                <span>We don't deliver to your area</span>
                <button onClick={() => setShowLocationModal(true)}>Update Location</button>
              </div>
            )}

            <div className="summary-row">
              <span>Subtotal ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})</span>
              <span>${calculateTotal().toFixed(2)}</span>
            </div>


            <div className="summary-row">
              <span>Shipping</span>
              <span>{calculateTotal() >= 300 ? 'FREE' : `$${calculateShipping().toFixed(2)}`}</span>
            </div>


            <div className="summary-divider"></div>


            <div className="summary-row total">
              <span>Total</span>
              <span>${(calculateTotal() + calculateShipping()).toFixed(2)}</span>
            </div>


            {calculateTotal() < 300 && (
              <p className="free-shipping-notice">
                Add ${(300 - calculateTotal()).toFixed(2)} more for FREE shipping!
              </p>
            )}


            <button
              className="btn-checkout"
              onClick={() => navigate('/checkout')}
              disabled={hasStockIssues() || (userLocation && !userLocation.available)}
            >
              Proceed to Checkout
              <ArrowRight size={20} />
            </button>


            {(hasStockIssues() || (userLocation && !userLocation.available)) && (
              <p className="checkout-disabled-notice">
                <AlertTriangle size={14} />
                {hasStockIssues()
                  ? 'Fix stock issues to proceed'
                  : 'Update delivery location to proceed'}
              </p>
            )}


            <button
              className="btn-continue-shopping-secondary"
              onClick={() => navigate('/products')}
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>


      <Footer />

      <LocationModal
        isOpen={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        onLocationConfirmed={handleLocationConfirmed}
      />
    </div>
  );
};


export default Cart;
