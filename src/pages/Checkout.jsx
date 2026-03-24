import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../config/firebase';
import { doc, getDoc, updateDoc, addDoc, collection } from 'firebase/firestore';
import { stripePromise } from '../config/stripe';
import { ArrowLeft, BriefcaseMedical, CreditCard, Truck, Lock, MapPin } from 'lucide-react';
import LocationBadge from '../components/LocationBadge';
import LocationModal from '../components/LocationModal';
import Footer from '../components/Footer';
import './Checkout.css';
import { getFunctions, httpsCallable } from 'firebase/functions';


const Checkout = () => {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [userLocation, setUserLocation] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(false);

  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postcode: '',
    country: 'India',
    notes: ''
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!user) {
      navigate('/signin');
      return;
    }

    const fetchCart = async () => {
      try {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
          const cart = userDoc.data().cart || [];

          if (cart.length === 0) {
            navigate('/cart');
            return;
          }

          // Load delivery location
          if (userDoc.data().deliveryLocation) {
            setUserLocation(userDoc.data().deliveryLocation);
          }

          const itemsWithDetails = await Promise.all(
            cart.map(async (item) => {
              const productDoc = await getDoc(doc(db, 'products', item.productId));
              if (productDoc.exists()) {
                return {
                  ...item,
                  productData: { id: productDoc.id, ...productDoc.data() }
                };
              }
              return null;
            })
          );

          setCartItems(itemsWithDetails.filter(item => item !== null));

          // Auto-fill address if available
          if (userDoc.data().shippingAddress) {
            setFormData(prev => ({
              ...prev,
              ...userDoc.data().shippingAddress,
              email: user.email
            }));
          } else {
            if (user.displayName) {
              setFormData(prev => ({ ...prev, fullName: user.displayName }));
            }
            if (user.email) {
              setFormData(prev => ({ ...prev, email: user.email }));
            }
          }
        }
      } catch (error) {
        console.error('Error fetching cart:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCart();
  }, [user, navigate]);

  const handleLocationConfirmed = async (locationData) => {
    setUserLocation(locationData);
    setShowLocationModal(false);

    // Auto-update postcode field to match validated location
    setFormData(prev => ({ ...prev, postcode: locationData.postcode }));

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

  const calculateSubtotal = () => {
    return cartItems.reduce((total, item) => {
      return total + (parseFloat(item.productData.price) * item.quantity);
    }, 0);
  };

  const calculateShipping = () => {
    if (calculateSubtotal() >= 300) return 0;
    return userLocation?.shipping || 15;
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateShipping();
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.fullName.trim()) newErrors.fullName = 'Full name is required';
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Email is invalid';
    }
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required';
    } else if (!/^\d{10}$/.test(formData.phone.replace(/\s/g, ''))) {
      newErrors.phone = 'Phone number must be 10 digits';
    }
    if (!formData.address.trim()) newErrors.address = 'Address is required';
    if (!formData.city.trim()) newErrors.city = 'City is required';
    if (!formData.state.trim()) newErrors.state = 'State is required';
    if (!formData.postcode.trim()) {
      newErrors.postcode = 'PIN code is required';
    } else if (!/^[1-9][0-9]{5}$/.test(formData.postcode)) {
      newErrors.postcode = 'PIN code must be a 6-digit Indian PIN code';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    if (userLocation && formData.postcode !== userLocation.postcode) {
      alert(`The postcode you entered (${formData.postcode}) doesn't match your validated delivery location (${userLocation.postcode}). Please verify your delivery location.`);
      setShowLocationModal(true);
      return;
    }

    if (!userLocation || !userLocation.available) {
      alert('Please verify your delivery location before placing order.');
      setShowLocationModal(true);
      return;
    }

    setProcessing(true);

    try {
      // Stock validation only - don't create order yet
      for (const item of cartItems) {
        const productDoc = await getDoc(doc(db, 'products', item.productId));
        if (productDoc.exists()) {
          const currentStock = productDoc.data().stock;
          if (currentStock < item.quantity) {
            alert(`Sorry, ${item.productData.name} only has ${currentStock} items in stock.`);
            setProcessing(false);
            return;
          }
        } else {
          alert(`Product ${item.productData.name} is no longer available.`);
          setProcessing(false);
          return;
        }
      }

      // ❌ REMOVE ANY CODE HERE THAT CREATES ORDER IN FIRESTORE
      // ❌ REMOVE ANY CODE THAT USES addDoc(collection(db, 'orders'), ...)
      // ❌ REMOVE ANY CODE THAT REDUCES STOCK
      // ❌ REMOVE ANY CODE THAT CLEARS CART

      // ✅ Optimize metadata: Send only essential data to avoid 500 char limit & reduce payload size
      const leanItems = cartItems.map(item => ({
        id: item.productId,
        n: item.productData.name.substring(0, 40), // Truncate name if too long
        p: item.productData.price,
        q: item.quantity
      }));

      const orderMetadata = {
        userId: user.uid,
        userEmail: user.email,
        fullName: formData.fullName,
        phone: formData.phone,
        address: formData.address,
        city: formData.city,
        state: formData.state,
        postcode: formData.postcode,
        country: formData.country,
        notes: formData.notes ? formData.notes.substring(0, 100) : '', // Limit notes length
        deliveryDistance: userLocation?.distance || 0,
        items: JSON.stringify(leanItems), // Much smaller payload
        subtotal: calculateSubtotal().toFixed(2),
        shipping: calculateShipping().toFixed(2),
        total: calculateTotal().toFixed(2),
      };

      // Call Cloud Function to create Stripe checkout session
      const functions = getFunctions(undefined, 'australia-southeast1');
      const createCheckout = httpsCallable(functions, 'createCheckoutSession');

      // Get Firebase auth token
      const idToken = await user.getIdToken();

      const lineItems = [
        ...cartItems.map(item => ({
          price_data: {
            currency: 'inr',
            product_data: {
              name: item.productData.name,
              description: item.productData.category || 'Product',
              images: (Array.isArray(item.productData.images) && item.productData.images.length > 0)
                ? [item.productData.images[0].url]
                : [],
            },
            unit_amount: Math.round(parseFloat(item.productData.price) * 100),
          },
          quantity: item.quantity,
        })),
        ...(calculateShipping() > 0
          ? [
            {
              price_data: {
                currency: 'inr',
                product_data: {
                  name: 'Shipping',
                },
                unit_amount: Math.round(calculateShipping() * 100),
              },
              quantity: 1,
            },
          ]
          : []),
      ];

      // Call the function directly via HTTP
      const response = await fetch(
        `https://australia-southeast1-ssa-medical.cloudfunctions.net/createCheckoutSession`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${idToken}`
          },
          body: JSON.stringify({
            items: lineItems,
            metadata: orderMetadata,
            email: user.email,
            successUrl: `${window.location.origin}/order-success?session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${window.location.origin}/checkout`,
          })
        }
      );

      if (!response.ok) {
        throw new Error('Failed to create checkout session');
      }

      const result = await response.json();
      const { url } = result;

      if (!url) {
        alert('Stripe checkout URL not returned.');
        setProcessing(false);
        return;
      }

      // ✅ Just redirect - no order creation, no stock reduction, no cart clearing
      window.location.href = url;

    } catch (error) {
      console.error('Error placing order:', error);
      alert('Failed to place order. Please try again.');
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="checkout-loading">
        <BriefcaseMedical size={64} className="loading-spinner" />
        <p>Loading checkout...</p>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <div className="checkout-container">
        <button className="back-button" onClick={() => navigate('/cart')}>
          <ArrowLeft size={20} />
          Back to Cart
        </button>

        <h1 className="checkout-title">Checkout</h1>

        <div className="checkout-content">
          <div className="checkout-form-section">
            <form onSubmit={handlePlaceOrder}>
              <div className="form-section">
                <div className="section-header-checkout">
                  <Truck size={24} />
                  <h2>Shipping Information</h2>
                </div>

                {userLocation && userLocation.available && (
                  <LocationBadge
                    location={userLocation}
                    onChangeLocation={() => setShowLocationModal(true)}
                  />
                )}

                {!userLocation && (
                  <div className="checkout-location-prompt">
                    <MapPin size={18} />
                    <span>Please verify delivery availability</span>
                    <button type="button" onClick={() => setShowLocationModal(true)}>
                      Check Location
                    </button>
                  </div>
                )}

                <div className="form-grid">
                  <div className="form-group full-width">
                    <label>Full Name *</label>
                    <input
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleInputChange}
                      className={errors.fullName ? 'error' : ''}
                    />
                    {errors.fullName && <span className="error-message">{errors.fullName}</span>}
                  </div>

                  <div className="form-group">
                    <label>Email *</label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      className={errors.email ? 'error' : ''}
                    />
                    {errors.email && <span className="error-message">{errors.email}</span>}
                  </div>

                  <div className="form-group">
                    <label>Phone Number *</label>
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleInputChange}
                      placeholder="0412345678"
                      className={errors.phone ? 'error' : ''}
                    />
                    {errors.phone && <span className="error-message">{errors.phone}</span>}
                  </div>

                  <div className="form-group full-width">
                    <label>Street Address *</label>
                    <input
                      type="text"
                      name="address"
                      value={formData.address}
                      onChange={handleInputChange}
                      placeholder="123 Main Street"
                      className={errors.address ? 'error' : ''}
                    />
                    {errors.address && <span className="error-message">{errors.address}</span>}
                  </div>

                  <div className="form-group">
                    <label>City *</label>
                    <input
                      type="text"
                      name="city"
                      value={formData.city}
                      onChange={handleInputChange}
                      placeholder="Madurai"
                      className={errors.city ? 'error' : ''}
                    />
                    {errors.city && <span className="error-message">{errors.city}</span>}
                  </div>

                  <div className="form-group">
                    <label>State *</label>
                    <select
                      name="state"
                      value={formData.state}
                      onChange={handleInputChange}
                      className={errors.state ? 'error' : ''}
                    >
                      <option value="">Select State</option>
                      <option value="VIC">Tamil Nadu</option>
                    </select>
                    {errors.state && <span className="error-message">{errors.state}</span>}
                  </div>

                  <div className="form-group">
                    <label>PIN Code *</label>
                    <input
                      type="text"
                      name="postcode"
                      value={formData.postcode}
                      onChange={handleInputChange}
                      placeholder="600001"
                      maxLength="6"
                      className={errors.postcode ? 'error' : ''}
                    />
                    {errors.postcode && <span className="error-message">{errors.postcode}</span>}
                  </div>

                  <div className="form-group">
                    <label>Country</label>
                    <input
                      type="text"
                      name="country"
                      value={formData.country}
                      readOnly
                      disabled
                    />
                  </div>

                  <div className="form-group full-width">
                    <label>Order Notes (Optional)</label>
                    <textarea
                      name="notes"
                      value={formData.notes}
                      onChange={handleInputChange}
                      placeholder="Any special instructions for delivery?"
                      rows="3"
                    />
                  </div>
                </div>
              </div>

              <div className="form-section">
                <div className="section-header-checkout">
                  <CreditCard size={24} />
                  <h2>Payment Method</h2>
                </div>

                <div className="payment-method">
                  <div className="payment-option selected">
                    <input type="radio" id="stripe" name="payment" checked readOnly />
                    <label htmlFor="stripe">
                      <strong>Credit/Debit Card (Stripe)</strong>
                      <span>Secure payment via Stripe</span>
                    </label>
                  </div>
                  <p className="payment-notice">
                    <Lock size={16} />
                    Secured by Stripe - Your payment information is encrypted
                  </p>
                </div>
              </div>

              <button
                type="submit"
                className="btn-place-order"
                disabled={processing}
              >
                {processing ? 'Processing...' : `Proceed to Payment - Rs ${calculateTotal().toFixed(2)}`}
              </button>
            </form>
          </div>

          <div className="order-summary-section">
            <div className="order-summary-card">
              <h2>Order Summary</h2>

              <div className="order-items">
                {cartItems.map((item) => {
                  const primaryImage = (Array.isArray(item.productData.images) && item.productData.images.length > 0)
                    ? item.productData.images[0].url
                    : item.productData.imageUrl;

                  return (
                    <div key={item.productId} className="summary-item">
                      <div className="summary-item-image">
                        {primaryImage ? (
                          <img src={primaryImage} alt={item.productData.name} />
                        ) : (
                          <div className="no-image-summary">
                            <BriefcaseMedical size={24} strokeWidth={1.5} />
                          </div>
                        )}
                      </div>
                      <div className="summary-item-details">
                        <h4>{item.productData.name}</h4>
                        <p>Rs {parseFloat(item.productData.price).toFixed(2)} x {item.quantity}</p>
                      </div>
                      <div className="summary-item-total">
                        ${(parseFloat(item.productData.price) * item.quantity).toFixed(2)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="summary-divider"></div>

              <div className="summary-calculations">
                <div className="summary-row">
                  <span>Subtotal ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})</span>
                  <span>${calculateSubtotal().toFixed(2)}</span>
                </div>
                <div className="summary-row">
                  <span>Shipping</span>
                  <span>{calculateShipping() === 0 ? 'FREE' : `Rs ${calculateShipping().toFixed(2)}`}</span>
                </div>
              </div>

              <div className="summary-divider"></div>

              <div className="summary-total">
                <span>Total</span>
                <span>Rs {calculateTotal().toFixed(2)}</span>
              </div>

              {calculateSubtotal() >= 300 && (
                <div className="free-shipping-badge">
                  🎉 You got FREE shipping!
                </div>
              )}
            </div>

            <div className="security-badges">
              <div className="security-item">
                <Lock size={20} />
                <span>Secure Checkout</span>
              </div>
              <div className="security-item">
                <Truck size={20} />
                <span>Fast Delivery</span>
              </div>
            </div>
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

export default Checkout;
