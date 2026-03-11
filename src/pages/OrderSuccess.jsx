import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db } from '../config/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { CheckCircle, BriefcaseMedical, Package, Truck, Mail, Clock } from 'lucide-react';
import './OrderSuccess.css';

const OrderSuccess = () => {
  const [user] = useAuthState(auth);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id');

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [retryCount, setRetryCount] = useState(0);
  const maxRetries = 10;

  useEffect(() => {
    if (!user || !sessionId) {
      navigate('/');
      return;
    }

    let timeoutId;

    const fetchOrder = async () => {
      try {
        console.log(`Fetching order for session: ${sessionId} (Attempt ${retryCount + 1}/${maxRetries})`);

        const ordersRef = collection(db, 'orders');
        const q = query(ordersRef, where('stripeSessionId', '==', sessionId));
        const querySnapshot = await getDocs(q);

        if (!querySnapshot.empty) {
          const orderDoc = querySnapshot.docs[0];
          const orderData = { id: orderDoc.id, ...orderDoc.data() };
          console.log('Order found:', orderData);
          setOrder(orderData);
          setLoading(false);
        } else {
          if (retryCount < maxRetries) {
            console.log('Order not found yet, retrying in 2 seconds...');
            setRetryCount(prev => prev + 1);
            timeoutId = setTimeout(() => {
              fetchOrder();
            }, 2000);
          } else {
            console.error('Order not found after maximum retries');
            setLoading(false);
            alert('Unable to load order details. Please check your Orders page.');
            navigate('/profile');
          }
        }
      } catch (error) {
        console.error('Error fetching order:', error);
        if (retryCount < maxRetries) {
          setRetryCount(prev => prev + 1);
          timeoutId = setTimeout(() => {
            fetchOrder();
          }, 2000);
        } else {
          setLoading(false);
          alert('Error loading order. Please check your Orders page.');
          navigate('/profile');
        }
      }
    };

    fetchOrder();

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [user, sessionId, navigate, retryCount]);

  const formatOrderDate = (timestamp) => {
    if (!timestamp) return 'Processing';

    return new Date(timestamp).toLocaleDateString('en-AU', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="order-success-page">
        <div className="success-container">
          <div className="success-icon-wrapper">
            <BriefcaseMedical size={64} className="loading-spinner" />
          </div>
          <h1>Processing your order...</h1>
          <p className="success-subtitle">This may take a few moments</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="order-success-page">
        <div className="success-container">
          <div className="order-not-found">
            <p>Unable to load order details.</p>
            <button className="btn-primary-success" onClick={() => navigate('/profile')}>
              View Orders
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="order-success-page">
      <div className="success-container">
        {/* Success Header */}
        <div className="success-icon-wrapper">
          <CheckCircle size={80} className="success-icon" />
        </div>
        <h1>Order Placed Successfully!</h1>
        <p className="success-subtitle">Thank you for your purchase. Your order has been confirmed.</p>

        {/* Order ID Display */}
        <div className="order-id-display">
          <strong>Order ID:</strong> #{order.id.slice(0, 8).toUpperCase()}
        </div>

        {/* Success Message */}
        <div className="success-message">
          <p>
            <strong>Great news!</strong> We've received your order and payment.
          </p>
          <p>
            A confirmation email has been sent to <strong>{order.shippingDetails.email}</strong>
          </p>
        </div>

        {/* Order Details */}
        <div className="order-details-card">
          <div className="order-details-header">
            <Package size={24} />
            <h2>Order Details</h2>
          </div>

          <div className="order-items-list">
            {order.items.map((item, index) => (
              <div key={index} className="order-item-success">
                <div className="item-info">
                  <span className="item-name">{item.productName}</span>
                  <span className="item-quantity">Quantity: {item.quantity}</span>
                </div>
                <span className="item-price">${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>

          <div className="order-totals">
            <div className="total-row">
              <span>Subtotal:</span>
              <span>${order.subtotal.toFixed(2)}</span>
            </div>
            <div className="total-row">
              <span>Shipping:</span>
              <span>{order.shipping === 0 ? 'FREE' : `$${order.shipping.toFixed(2)}`}</span>
            </div>
            <div className="total-row grand-total">
              <span>Total:</span>
              <span>${order.total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Shipping Details */}
        <div className="shipping-details-card">
          <div className="shipping-header">
            <Truck size={24} />
            <h2>Shipping Address</h2>
          </div>
          <div className="shipping-address">
            <p><strong>{order.shippingDetails.fullName}</strong></p>
            <p>{order.shippingDetails.address}</p>
            <p>{order.shippingDetails.city}, {order.shippingDetails.state} {order.shippingDetails.postcode}</p>
            <p>{order.shippingDetails.country || 'Australia'}</p>
            <p>Phone: {order.shippingDetails.phone}</p>
          </div>
        </div>

        {/* Next Steps */}
        <div className="next-steps-card">
          <h3>What happens next?</h3>
          <ul className="steps-list">
            <li>
              <Mail size={20} />
              <div>
                <strong>Confirmation Email</strong>
                <p>Check your inbox for order confirmation and receipt</p>
              </div>
            </li>
            <li>
              <Package size={20} />
              <div>
                <strong>Order Processing</strong>
                <p>We'll prepare your products with care</p>
              </div>
            </li>
            <li>
              <Truck size={20} />
              <div>
                <strong>Shipping Updates</strong>
                <p>You'll receive tracking information once shipped</p>
              </div>
            </li>
            <li>
              <Clock size={20} />
              <div>
                <strong>Estimated Delivery</strong>
                <p>Your order will arrive within 3-5 business days</p>
              </div>
            </li>
          </ul>
        </div>

        {/* Action Buttons */}
        <div className="success-actions">
          <button className="btn-primary-success" onClick={() => navigate('/profile')}>
            <Package size={20} />
            View All Orders
          </button>
          <button className="btn-secondary-success" onClick={() => navigate('/products')}>
            Continue Shopping
          </button>
        </div>

        {/* Support Notice */}
        <div className="support-notice">
          <p>
            Need help? Contact us at{' '}
            <a href="mailto:productsscarlet@gmail.com">productsscarlet@gmail.com</a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default OrderSuccess;
