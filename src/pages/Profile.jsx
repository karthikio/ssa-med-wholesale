import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../config/firebase';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { Heart, Package, MapPin, Edit2, Save, X, BriefcaseMedical, Clock, CheckCircle, AlertCircle, Info } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import Footer from '../components/Footer';
import './Profile.css';

const Profile = () => {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('favorites');
  const [loading, setLoading] = useState(true);
  const [userDetails, setUserDetails] = useState(null);
  const [favorites, setFavorites] = useState([]);
  const [orders, setOrders] = useState([]);
  const [editingAddress, setEditingAddress] = useState(false);

  const [addressData, setAddressData] = useState({
    fullName: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postcode: '',
    country: 'India'
  });

  const [addressErrors, setAddressErrors] = useState({});

  useEffect(() => {
    if (!user) {
      navigate('/signin');
      return;
    }

    const fetchUserData = async () => {
      try {
        const userDocRef = doc(db, 'users', user.uid);
        const userDoc = await getDoc(userDocRef);

        if (userDoc.exists()) {
          const userData = userDoc.data();
          setUserDetails(userData);

          if (userData.shippingAddress) {
            setAddressData(userData.shippingAddress);
          } else {
            setAddressData(prev => ({
              ...prev,
              fullName: user.displayName || '',
            }));
          }

          const favoriteIds = userData.favorites || [];
          if (favoriteIds.length > 0) {
            const favoriteProducts = await Promise.all(
              favoriteIds.map(async (productId) => {
                const productDoc = await getDoc(doc(db, 'products', productId));
                if (productDoc.exists()) {
                  return { id: productDoc.id, ...productDoc.data() };
                }
                return null;
              })
            );
            setFavorites(favoriteProducts.filter(product => product !== null));
          }
        } else {
          const newUserData = {
            displayName: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
            createdAt: new Date().toISOString(),
            favorites: [],
            cart: []
          };
          await setDoc(userDocRef, newUserData);
          setUserDetails(newUserData);
          setAddressData(prev => ({
            ...prev,
            fullName: user.displayName || '',
          }));
        }
      } catch (error) {
        console.error('Error fetching user data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUserData();

    const ordersQuery = query(
      collection(db, 'orders'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeOrders = onSnapshot(ordersQuery, (snapshot) => {
      const ordersData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setOrders(ordersData);
    }, (error) => {
      console.error('Error fetching orders:', error);
      alert('Please create the required Firestore index. Check console for details.');
    });

    return () => {
      unsubscribeOrders();
    };
  }, [user, navigate]);

  const handleAddressChange = (e) => {
    const { name, value } = e.target;
    setAddressData(prev => ({ ...prev, [name]: value }));
    if (addressErrors[name]) {
      setAddressErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validateAddress = () => {
    const errors = {};
    if (!addressData.fullName.trim()) errors.fullName = 'Full name is required';
    if (!addressData.phone.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!/^\d{10}$/.test(addressData.phone.replace(/\s/g, ''))) {
      errors.phone = 'Phone must be 10 digits';
    }
    if (!addressData.address.trim()) errors.address = 'Address is required';
    if (!addressData.city.trim()) errors.city = 'City is required';
    if (!addressData.state.trim()) errors.state = 'State is required';
    if (!addressData.postcode.trim()) {
      errors.postcode = 'Postcode is required';
    } else if (!/^\d{4}$/.test(addressData.postcode)) {
      errors.postcode = 'Postcode must be 4 digits';
    }

    setAddressErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSaveAddress = async () => {
    if (!validateAddress()) return;

    try {
      const userRef = doc(db, 'users', user.uid);
      await updateDoc(userRef, {
        shippingAddress: addressData
      });
      setUserDetails(prev => ({ ...prev, shippingAddress: addressData }));
      setEditingAddress(false);
      alert('Shipping address saved successfully!');
    } catch (error) {
      console.error('Error saving address:', error);
      alert('Failed to save address. Please try again.');
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return { icon: Clock, color: '#FFA726', text: 'Pending' };
      case 'processing':
        return { icon: Package, color: '#42A5F5', text: 'Processing' };
      case 'shipped':
        return { icon: Package, color: '#66BB6A', text: 'Shipped' };
      case 'completed':
        return { icon: CheckCircle, color: '#4CAF50', text: 'Completed' };
      case 'delivered':
        return { icon: CheckCircle, color: '#4CAF50', text: 'Delivered' };
      case 'cancelled':
        return { icon: AlertCircle, color: '#EF5350', text: 'Cancelled' };
      default:
        return { icon: Package, color: '#9E9E9E', text: status };
    }
  };

  const getStatusDescription = (status) => {
    switch (status) {
      case 'pending':
        return 'Your order has been received and is waiting to be processed. For more details contact our team!';
      case 'processing':
        return 'Your order is being prepared. Our team is carefully packing your products for shipment.';
      case 'shipped':
        return 'Your order is on its way! You should receive a tracking number via email soon.';
      case 'completed':
        return 'The order has been fully completed and closed. Thank you for your purchase!';
      case 'delivered':
        return 'Your order has been successfully delivered to your address. Enjoy your new products!';
      case 'cancelled':
        return 'This order has been cancelled. If you have questions, please contact our support team.';
      default:
        return 'Order status information';
    }
  };

  if (loading) {
    return (
      <div className="profile-loading">
        <BriefcaseMedical size={64} className="loading-spinner" />
        <p>Loading profile...</p>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="profile-container-new">
        <div className="profile-sidebar">
          <div className="profile-card-compact">
            <img
              src={user?.photoURL || '/user.png'}
              alt={user?.displayName}
              className="profile-avatar-small"
            />
            <h2>{user?.displayName}</h2>
            <p className="profile-email-small">{user?.email}</p>
            <div className="member-since">
              Member since {userDetails?.createdAt ? new Date(userDetails.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : 'N/A'}
            </div>
          </div>

          <nav className="profile-nav">
            <button
              className={`nav-item ${activeTab === 'favorites' ? 'active' : ''}`}
              onClick={() => setActiveTab('favorites')}
            >
              <Heart size={20} />
              Favorites ({favorites.length})
            </button>
            <button
              className={`nav-item ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => setActiveTab('orders')}
            >
              <Package size={20} />
              Orders ({orders.length})
            </button>
            <button
              className={`nav-item ${activeTab === 'shipping' ? 'active' : ''}`}
              onClick={() => setActiveTab('shipping')}
            >
              <MapPin size={20} />
              Shipping Address
            </button>
          </nav>
        </div>

        <div className="profile-content-area">
          {activeTab === 'favorites' && (
            <div className="favorites-section">
              <div className="section-header-profile">
                <h2>My Favorites</h2>
                <p>{favorites.length} {favorites.length === 1 ? 'item' : 'items'}</p>
              </div>

              {favorites.length === 0 ? (
                <div className="empty-state">
                  <Heart size={64} strokeWidth={1} />
                  <h3>No favorites yet</h3>
                  <p>Start adding products to your favorites to see them here</p>
                  <button className="btn-browse" onClick={() => navigate('/products')}>
                    Browse Products
                  </button>
                </div>
              ) : (
                <div className="favorites-grid">
                  {favorites.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onClick={(id) => navigate(`/product/${id}`)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="orders-section">
              <div className="section-header-profile">
                <h2>My Orders</h2>
                <p>{orders.length} {orders.length === 1 ? 'order' : 'orders'}</p>
              </div>

              {orders.length === 0 ? (
                <div className="empty-state">
                  <Package size={64} strokeWidth={1} />
                  <h3>No orders yet</h3>
                  <p>Your order history will appear here</p>
                  <button className="btn-browse" onClick={() => navigate('/products')}>
                    Start Shopping
                  </button>
                </div>
              ) : (
                <div className="orders-list">
                  {orders.map((order) => {
                    const StatusIcon = getStatusBadge(order.status).icon;
                    return (
                      <div key={order.id} className="order-card">
                        <div className="order-header">
                          <div className="order-id-section">
                            <span className="order-label">Order ID</span>
                            <span className="order-id">#{order.id.slice(0, 8).toUpperCase()}</span>
                          </div>
                          <div className="order-status-wrapper">
                            <div
                              className="order-status-badge"
                              style={{ background: `${getStatusBadge(order.status).color}15`, color: getStatusBadge(order.status).color }}
                            >
                              <StatusIcon size={16} />
                              {getStatusBadge(order.status).text}
                            </div>
                            <div className="status-info-icon-wrapper">
                              <Info size={16} className="status-info-icon" />
                              <div className="status-tooltip">
                                {getStatusDescription(order.status)}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="order-items">
                          {order.items.map((item, index) => (
                            <div key={index} className="order-item">
                              <span>{item.productName}</span>
                              <span>×{item.quantity}</span>
                            </div>
                          ))}
                        </div>

                        <div className="order-footer">
                          <div className="order-date">
                            {new Date(order.createdAt).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </div>
                          <div className="order-total">
                            <span>Total:</span>
                            <strong>${order.total.toFixed(2)}</strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'shipping' && (
            <div className="shipping-section">
              <div className="section-header-profile">
                <h2>Shipping Address</h2>
                {!editingAddress && userDetails?.shippingAddress && (
                  <button className="btn-edit" onClick={() => setEditingAddress(true)}>
                    <Edit2 size={18} />
                    Edit
                  </button>
                )}
              </div>

              {!userDetails?.shippingAddress && !editingAddress ? (
                <div className="empty-state">
                  <MapPin size={64} strokeWidth={1} />
                  <h3>No shipping address</h3>
                  <p>Add your shipping address for faster checkout</p>
                  <button className="btn-browse" onClick={() => setEditingAddress(true)}>
                    Add Address
                  </button>
                </div>
              ) : editingAddress ? (
                <div className="address-form">
                  <div className="form-grid-profile">
                    <div className="form-group-profile full-width">
                      <label>Full Name *</label>
                      <input
                        type="text"
                        name="fullName"
                        value={addressData.fullName}
                        onChange={handleAddressChange}
                        className={addressErrors.fullName ? 'error' : ''}
                      />
                      {addressErrors.fullName && <span className="error-message">{addressErrors.fullName}</span>}
                    </div>

                    <div className="form-group-profile">
                      <label>Phone Number *</label>
                      <input
                        type="tel"
                        name="phone"
                        value={addressData.phone}
                        onChange={handleAddressChange}
                        placeholder="0412345678"
                        className={addressErrors.phone ? 'error' : ''}
                      />
                      {addressErrors.phone && <span className="error-message">{addressErrors.phone}</span>}
                    </div>

                    <div className="form-group-profile full-width">
                      <label>Street Address *</label>
                      <input
                        type="text"
                        name="address"
                        value={addressData.address}
                        onChange={handleAddressChange}
                        placeholder="123 Main Street"
                        className={addressErrors.address ? 'error' : ''}
                      />
                      {addressErrors.address && <span className="error-message">{addressErrors.address}</span>}
                    </div>

                    <div className="form-group-profile">
                      <label>City *</label>
                      <input
                        type="text"
                        name="city"
                        value={addressData.city}
                        onChange={handleAddressChange}
                        placeholder="Madurai"
                        className={addressErrors.city ? 'error' : ''}
                      />
                      {addressErrors.city && <span className="error-message">{addressErrors.city}</span>}
                    </div>

                    <div className="form-group-profile">
                      <label>State *</label>
                      <select
                        name="state"
                        value={addressData.state}
                        onChange={handleAddressChange}
                        className={addressErrors.state ? 'error' : ''}
                      >
                        <option value="">Select State</option>
                        <option value="VIC">Tamil Nadu</option>
                      </select>
                      {addressErrors.state && <span className="error-message">{addressErrors.state}</span>}
                    </div>

                    <div className="form-group-profile">
                      <label>Postcode *</label>
                      <input
                        type="text"
                        name="postcode"
                        value={addressData.postcode}
                        onChange={handleAddressChange}
                        placeholder="3000"
                        maxLength="4"
                        className={addressErrors.postcode ? 'error' : ''}
                      />
                      {addressErrors.postcode && <span className="error-message">{addressErrors.postcode}</span>}
                    </div>

                    <div className="form-group-profile">
                      <label>Country</label>
                      <input
                        type="text"
                        name="country"
                        value={addressData.country}
                        readOnly
                        disabled
                      />
                    </div>
                  </div>

                  <div className="address-actions">
                    <button className="btn-save" onClick={handleSaveAddress}>
                      <Save size={18} />
                      Save Address
                    </button>
                    <button className="btn-cancel" onClick={() => {
                      setEditingAddress(false);
                      if (userDetails?.shippingAddress) {
                        setAddressData(userDetails.shippingAddress);
                      }
                      setAddressErrors({});
                    }}>
                      <X size={18} />
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="address-display">
                  <div className="address-card">
                    <div className="address-icon">
                      <MapPin size={24} />
                    </div>
                    <div className="address-details">
                      <h3>{userDetails.shippingAddress.fullName}</h3>
                      <p>{userDetails.shippingAddress.phone}</p>
                      <p>{userDetails.shippingAddress.address}</p>
                      <p>
                        {userDetails.shippingAddress.city}, {userDetails.shippingAddress.state} {userDetails.shippingAddress.postcode}
                      </p>
                      <p>{userDetails.shippingAddress.country}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  );
};

export default Profile;
