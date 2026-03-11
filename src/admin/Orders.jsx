import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Package, User, MapPin, Calendar, DollarSign, Phone, Mail, FileText, X, Eye, Send } from 'lucide-react';
import './AdminModules.css';
import './Orders.css';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const ordersPerPage = 20;

  useEffect(() => {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
      const ordersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setOrders(ordersData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, {
        status: newStatus,
        updatedAt: new Date().toISOString()
      });
    } catch (error) {
      console.error('Error updating order:', error);
      alert('Failed to update order status');
    }
  };

  const viewOrderDetails = (order) => {
    setSelectedOrder(order);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedOrder(null);
  };

  const getStatusBadge = (status) => {
    const statusColors = {
      pending: '#FFA726',
      processing: '#42A5F5',
      shipped: '#66BB6A',
      delivered: '#4CAF50',
      cancelled: '#EF5350'
    };
    return statusColors[status] || '#9E9E9E';
  };

  const getEmailContent = (status, order) => {
    const orderId = order.id.slice(0, 8).toUpperCase();
    const customerName = order.shippingDetails?.fullName || 'Valued Customer';

    // Format order items as plain text
    const itemsList = order.items?.map(item =>
      `${item.productName}\n    Qty: ${item.quantity} × $${item.price?.toFixed(2)} = $${(item.price * item.quantity).toFixed(2)}`
    ).join('\n\n');

    const templates = {
      pending: {
        subject: `Order Confirmation - #${orderId}`,
        body: `Hi ${customerName},

Thank you for your order! We have received your order #${orderId} and payment verification is currently in progress.

═══════════════════════════════════════
📦 ORDER DETAILS
═══════════════════════════════════════

Order ID: #${orderId}
Status: ⏳ Payment Pending
Order Date: ${new Date(order.createdAt).toLocaleDateString('en-AU', {
          year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
        })}

═══════════════════════════════════════
💊 ORDER ITEMS
═══════════════════════════════════════

${itemsList}

───────────────────────────────────────
Subtotal:           $${order.subtotal?.toFixed(2) || '0.00'}
Shipping:           ${order.shipping === 0 ? 'FREE' : `$${order.shipping?.toFixed(2) || '0.00'}`}
───────────────────────────────────────
TOTAL:              $${order.total?.toFixed(2) || '0.00'}
═══════════════════════════════════════

═══════════════════════════════════════
📍 SHIPPING ADDRESS
═══════════════════════════════════════

${order.shippingDetails?.fullName}
${order.shippingDetails?.address}
${order.shippingDetails?.city}, ${order.shippingDetails?.state} ${order.shippingDetails?.postcode}
${order.shippingDetails?.country || 'India'}
Phone: ${order.shippingDetails?.phone}

═══════════════════════════════════════
📌 WHAT'S NEXT?
═══════════════════════════════════════

We will notify you once your order is confirmed and begins processing. You can track your order status in your account.

Track your order: ${import.meta.env.VITE_WEBSITE_URL || window.location.origin}/profile

If you have any questions, please don't hesitate to contact us.

═══════════════════════════════════════

Best regards,
SRI SARATHAA AGENCIES

📍 Madurai, Tamil Nadu
📧 ${import.meta.env.VITE_OWNER_EMAIL || 'srisarathaaagencies28@gmail.com'}
📞 +61 420 817 303

This is an automated email. Please do not reply directly to this message.`
      },
      processing: {
        subject: `Order Processing - #${orderId}`,
        body: `Hi ${customerName},

Great news! Your order #${orderId} is now being processed.

═══════════════════════════════════════
📦 ORDER DETAILS
═══════════════════════════════════════

Order ID: #${orderId}
Status: ⚙️ Processing

Our team is carefully preparing and packing your medical supplies to ensure they arrive in perfect condition.

═══════════════════════════════════════
💊 ORDER ITEMS
═══════════════════════════════════════

${itemsList}

───────────────────────────────────────
Subtotal:           $${order.subtotal?.toFixed(2) || '0.00'}
Shipping:           ${order.shipping === 0 ? 'FREE' : `$${order.shipping?.toFixed(2) || '0.00'}`}
───────────────────────────────────────
TOTAL:              $${order.total?.toFixed(2) || '0.00'}
═══════════════════════════════════════

═══════════════════════════════════════
📦 WHAT'S NEXT?
═══════════════════════════════════════

You will receive another update once your order has been shipped with tracking information.

View order details: ${import.meta.env.VITE_WEBSITE_URL || window.location.origin}/profile

Thank you for choosing SRI SARATHAA AGENCIES!

═══════════════════════════════════════

Best regards,
SRI SARATHAA AGENCIES

📍 Madurai, Tamil Nadu
📧 ${import.meta.env.VITE_OWNER_EMAIL || 'srisarathaaagencies28@gmail.com'}
📞 +61 420 817 303

This is an automated email. Please do not reply directly to this message.`
      },
      shipped: {
        subject: `Order Shipped - #${orderId}`,
        body: `Hi ${customerName},

Exciting news! Your order #${orderId} has been shipped and is on its way to you.

═══════════════════════════════════════
📦 ORDER DETAILS
═══════════════════════════════════════

Order ID: #${orderId}
Status: 🚚 Shipped

═══════════════════════════════════════
💊 ORDER ITEMS
═══════════════════════════════════════

${itemsList}

───────────────────────────────────────
Subtotal:           $${order.subtotal?.toFixed(2) || '0.00'}
Shipping:           ${order.shipping === 0 ? 'FREE' : `$${order.shipping?.toFixed(2) || '0.00'}`}
───────────────────────────────────────
TOTAL:              $${order.total?.toFixed(2) || '0.00'}
═══════════════════════════════════════

═══════════════════════════════════════
📍 SHIPPING ADDRESS
═══════════════════════════════════════

${order.shippingDetails?.fullName}
${order.shippingDetails?.address}
${order.shippingDetails?.city}, ${order.shippingDetails?.state} ${order.shippingDetails?.postcode}
${order.shippingDetails?.country || 'India'}
Phone: ${order.shippingDetails?.phone}

═══════════════════════════════════════
📅 DELIVERY INFORMATION
═══════════════════════════════════════

• Expected delivery: 3-5 business days
• Please ensure someone is available to receive the package
• Contact us immediately if there are any delivery issues

Track your order: ${import.meta.env.VITE_WEBSITE_URL || window.location.origin}/profile

If you have any questions about your delivery, feel free to reach out.

═══════════════════════════════════════

Best regards,
SRI SARATHAA AGENCIES

📍 Madurai, Tamil Nadu
📧 ${import.meta.env.VITE_OWNER_EMAIL || 'srisarathaaagencies28@gmail.com'}
📞 +61 420 817 303

This is an automated email. Please do not reply directly to this message.`
      },
      delivered: {
        subject: `Order Delivered - #${orderId}`,
        body: `Hi ${customerName},

Your order #${orderId} has been successfully delivered! 🎉

═══════════════════════════════════════
📦 ORDER DETAILS
═══════════════════════════════════════

Order ID: #${orderId}
Status: ✅ Delivered

═══════════════════════════════════════
💊 ORDER ITEMS
═══════════════════════════════════════

${itemsList}

───────────────────────────────────────
Subtotal:           $${order.subtotal?.toFixed(2) || '0.00'}
Shipping:           ${order.shipping === 0 ? 'FREE' : `$${order.shipping?.toFixed(2) || '0.00'}`}
───────────────────────────────────────
TOTAL:              $${order.total?.toFixed(2) || '0.00'}
═══════════════════════════════════════

═══════════════════════════════════════
💊 NEXT STEPS
═══════════════════════════════════════

• Inspect your items upon arrival
• Follow the storage instructions provided
• Contact us immediately if there are any issues

Shop more products: ${import.meta.env.VITE_WEBSITE_URL || window.location.origin}/products

We'd love to hear about your experience! Consider leaving us a review.

Thank you for choosing SRI SARATHAA AGENCIES! �

═══════════════════════════════════════

Best regards,
SRI SARATHAA AGENCIES

📍 Madurai, Tamil Nadu
📧 ${import.meta.env.VITE_OWNER_EMAIL || 'srisarathaaagencies28@gmail.com'}
📞 +61 420 817 303

This is an automated email. Please do not reply directly to this message.`
      },
      cancelled: {
        subject: `Order Cancelled - #${orderId}`,
        body: `Hi ${customerName},

This is to confirm that your order #${orderId} has been cancelled as requested.

═══════════════════════════════════════
📦 ORDER DETAILS
═══════════════════════════════════════

Order ID: #${orderId}
Status: ❌ Cancelled

═══════════════════════════════════════
💊 CANCELLED ITEMS
═══════════════════════════════════════

${itemsList}

───────────────────────────────────────
Subtotal:           $${order.subtotal?.toFixed(2) || '0.00'}
Shipping:           ${order.shipping === 0 ? 'FREE' : `$${order.shipping?.toFixed(2) || '0.00'}`}
───────────────────────────────────────
REFUND AMOUNT:      $${order.total?.toFixed(2) || '0.00'}
═══════════════════════════════════════

═══════════════════════════════════════
💳 REFUND INFORMATION
═══════════════════════════════════════

${order.paymentStatus === 'paid' ?
            'Your refund will be processed within 5-7 business days to your original payment method.' :
            'Since payment was not completed, no refund is necessary.'
          }

Browse our products: ${import.meta.env.VITE_WEBSITE_URL || window.location.origin}/products

If you have any questions about this cancellation or would like to place a new order, please don't hesitate to contact us.

We hope to serve you again in the future.

═══════════════════════════════════════

Best regards,
SRI SARATHAA AGENCIES

📍 Madurai, Tamil Nadu
📧 ${import.meta.env.VITE_OWNER_EMAIL || 'srisarathaaagencies28@gmail.com'}
📞 +61 420 817 303

This is an automated email. Please do not reply directly to this message.`
      }
    };

    return templates[status] || templates.pending;
  };

  const handleSendEmail = (order) => {
    const email = order.shippingDetails?.email || order.userEmail;

    if (!email) {
      alert('Customer email not found for this order.');
      return;
    }

    const emailContent = getEmailContent(order.status, order);

    // Create a mailto link with plain text body
    const mailtoLink = `mailto:${email}?subject=${encodeURIComponent(emailContent.subject)}&body=${encodeURIComponent(emailContent.body)}`;

    // Open mail client
    window.location.href = mailtoLink;
  };

  const filterOrdersByDate = (orders) => {
    if (dateFilter === 'all') return orders;

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    return orders.filter(order => {
      if (!order.createdAt) return false;
      const orderDate = new Date(order.createdAt);

      switch (dateFilter) {
        case 'today':
          return orderDate >= startOfToday;
        case 'week':
          return orderDate >= startOfWeek;
        case 'month':
          return orderDate >= startOfMonth;
        case 'year':
          return orderDate >= startOfYear;
        default:
          return true;
      }
    });
  };

  const statusFilteredOrders = filter === 'all'
    ? orders
    : orders.filter(order => order.status === filter);

  const filteredOrders = filterOrdersByDate(statusFilteredOrders);

  // Pagination calculations
  const totalPages = Math.ceil(filteredOrders.length / ordersPerPage);
  const indexOfLastOrder = currentPage * ordersPerPage;
  const indexOfFirstOrder = indexOfLastOrder - ordersPerPage;
  const currentOrders = filteredOrders.slice(indexOfFirstOrder, indexOfLastOrder);

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, dateFilter]);

  if (loading) {
    return <div className="loading">Loading orders...</div>;
  }

  return (
    <div className="admin-page-wrapper">
      <div className="admin-module">
        <div className="module-header">
          <h1>Orders Management</h1>
          <div className="orders-stats">
            <div className="stat-badge">
              <span className="stat-label">Total Orders</span>
              <span className="stat-value">{orders.length}</span>
            </div>
            <div className="stat-badge pending">
              <span className="stat-label">Pending</span>
              <span className="stat-value">{orders.filter(o => o.status === 'pending').length}</span>
            </div>
            <div className="stat-badge processing">
              <span className="stat-label">Processing</span>
              <span className="stat-value">{orders.filter(o => o.status === 'processing').length}</span>
            </div>
          </div>
        </div>

        <div className="filter-bar">

          <button
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All Orders
          </button>
          <button
            className={`filter-btn ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            Pending
          </button>
          <button
            className={`filter-btn ${filter === 'processing' ? 'active' : ''}`}
            onClick={() => setFilter('processing')}
          >
            Processing
          </button>
          <button
            className={`filter-btn ${filter === 'shipped' ? 'active' : ''}`}
            onClick={() => setFilter('shipped')}
          >
            Shipped
          </button>
          <button
            className={`filter-btn ${filter === 'delivered' ? 'active' : ''}`}
            onClick={() => setFilter('delivered')}
          >
            Delivered
          </button>
          <button
            className={`filter-btn ${filter === 'cancelled' ? 'active' : ''}`}
            onClick={() => setFilter('cancelled')}
          >
            Cancelled
          </button>


          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="date-filter-select"
          >
            <option value="all">All Time</option>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="year">This Year</option>
          </select>
        </div>

        <div className="orders-list-container">
          {filteredOrders.length === 0 ? (
            <div className="no-data">
              <Package size={64} strokeWidth={1} />
              <p>No orders found</p>
            </div>
          ) : (
            <>
              <div className="orders-cards">
                {currentOrders.map(order => (
                  <div key={order.id} className="order-card-admin">
                    <div className="order-card-header">
                      <div className="order-id-section">
                        <Package size={20} />
                        <span className="order-id">#{order.id.slice(0, 8).toUpperCase()}</span>
                      </div>
                      <div className="order-header-actions">
                        {/* <span 
                        className="status-badge-admin"
                        style={{ backgroundColor: `${getStatusBadge(order.status)}20`, color: getStatusBadge(order.status) }}
                      >
                        {order.status}
                      </span> */}
                        <span
                          className={`payment-badge ${order.paymentStatus === 'paid' ? 'paid' : 'pending'}`}
                        >
                          {order.paymentStatus === 'paid' ? '✓ Paid' : '⏳ Payment Pending'}
                        </span>
                      </div>
                    </div>

                    <div className="order-card-quick-info">
                      <div className="quick-info-item">
                        <User size={16} />
                        <span>{order.shippingDetails?.fullName || 'N/A'}</span>
                      </div>
                      <div className="quick-info-item">
                        <Calendar size={16} />
                        <span>{order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'N/A'}</span>
                      </div>
                      <div className="quick-info-item">
                        <DollarSign size={16} />
                        <span className="order-total">{order.total?.toFixed(2) || '0.00'}</span>
                      </div>
                    </div>

                    <div className="order-card-actions">
                      <select
                        value={order.status || 'pending'}
                        onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                        className="status-select-admin"
                      >
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                      <button
                        className="btn-send-email"
                        onClick={() => handleSendEmail(order)}
                        title="Send email to customer"
                      >
                        <Send size={18} />
                        Email
                      </button>
                      <button
                        className="btn-view-details"
                        onClick={() => viewOrderDetails(order)}
                      >
                        <Eye size={18} />
                        Full Details
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {totalPages > 1 && (
                <div className="pagination-container">
                  <button
                    className="pagination-btn"
                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </button>

                  <div className="pagination-numbers">
                    {[...Array(totalPages)].map((_, index) => {
                      const page = index + 1;
                      // Show first page, last page, current page, and pages around current
                      if (
                        page === 1 ||
                        page === totalPages ||
                        (page >= currentPage - 1 && page <= currentPage + 1)
                      ) {
                        return (
                          <button
                            key={page}
                            className={`pagination-number ${currentPage === page ? 'active' : ''}`}
                            onClick={() => setCurrentPage(page)}
                          >
                            {page}
                          </button>
                        );
                      } else if (page === currentPage - 2 || page === currentPage + 2) {
                        return <span key={page} className="pagination-ellipsis">...</span>;
                      }
                      return null;
                    })}
                  </div>

                  <button
                    className="pagination-btn"
                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {showModal && selectedOrder && (
        <div className="modal-overlay" onClick={closeModal}>
          <div className="modal-content-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-admin">
              <h2>Order Details #{selectedOrder.id.slice(0, 8).toUpperCase()}</h2>
              <button className="btn-close-modal" onClick={closeModal}>
                <X size={24} />
              </button>
            </div>
            <div className="modal-body-admin">
              <div className="modal-section">
                <h3>
                  <Package size={20} />
                  Order Information
                </h3>
                <div className="info-grid">
                  <div className="info-item">
                    <label>Order ID:</label>
                    <span>#{selectedOrder.id.slice(0, 8).toUpperCase()}</span>
                  </div>
                  <div className="info-item">
                    <label>Status:</label>
                    <span
                      className="status-badge-modal"
                      style={{ backgroundColor: `${getStatusBadge(selectedOrder.status)}20`, color: getStatusBadge(selectedOrder.status) }}
                    >
                      {selectedOrder.status}
                    </span>
                  </div>
                  <div className="info-item">
                    <label>Order Date:</label>
                    <span>{selectedOrder.createdAt ? new Date(selectedOrder.createdAt).toLocaleString() : 'N/A'}</span>
                  </div>
                  <div className="info-item">
                    <label>Payment Method:</label>
                    <span>{selectedOrder.paymentMethod || 'Cash on Delivery'}</span>
                  </div>
                  <div className="info-item">
                    <label>Payment Status:</label>
                    <span className={`payment-badge-modal ${selectedOrder.paymentStatus === 'paid' ? 'paid' : 'pending'}`}>
                      {selectedOrder.paymentStatus === 'paid' ? '✓ Paid' : '⏳ Pending'}
                    </span>
                  </div>
                  {selectedOrder.paymentStatus === 'paid' && selectedOrder.paidAt && (
                    <div className="info-item">
                      <label>Paid At:</label>
                      <span>{new Date(selectedOrder.paidAt).toLocaleString()}</span>
                    </div>
                  )}
                  {selectedOrder.stripeSessionId && (
                    <div className="info-item full-width">
                      <label>Stripe Session:</label>
                      <span className="stripe-id">{selectedOrder.stripeSessionId}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-section">
                <h3>
                  <User size={20} />
                  Customer Information
                </h3>
                <div className="info-grid">
                  <div className="info-item">
                    <label>Name:</label>
                    <span>{selectedOrder.shippingDetails?.fullName || 'N/A'}</span>
                  </div>
                  <div className="info-item">
                    <label>Email:</label>
                    <span>{selectedOrder.shippingDetails?.email || selectedOrder.userEmail || 'N/A'}</span>
                  </div>
                  <div className="info-item">
                    <label>Phone:</label>
                    <span>{selectedOrder.shippingDetails?.phone || 'N/A'}</span>
                  </div>
                </div>
              </div>

              <div className="modal-section">
                <h3>
                  <MapPin size={20} />
                  Shipping Address
                </h3>
                <div className="address-box">
                  <p>{selectedOrder.shippingDetails?.fullName}</p>
                  <p>{selectedOrder.shippingDetails?.address}</p>
                  <p>
                    {selectedOrder.shippingDetails?.city}, {selectedOrder.shippingDetails?.state} {selectedOrder.shippingDetails?.postcode}
                  </p>
                  <p>{selectedOrder.shippingDetails?.country || 'India'}</p>
                  {selectedOrder.shippingDetails?.notes && (
                    <div className="notes-box">
                      <FileText size={16} />
                      <p><strong>Notes:</strong> {selectedOrder.shippingDetails.notes}</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="modal-section">
                <h3>
                  <Package size={20} />
                  Order Items
                </h3>
                <table className="items-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Price</th>
                      <th>Quantity</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items?.map((item, index) => (
                      <tr key={index}>
                        <td>{item.productName}</td>
                        <td>${item.price?.toFixed(2)}</td>
                        <td>{item.quantity}</td>
                        <td>${(item.price * item.quantity).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan="3">Subtotal:</td>
                      <td>${selectedOrder.subtotal?.toFixed(2)}</td>
                    </tr>
                    <tr>
                      <td colSpan="3">Shipping:</td>
                      <td>${selectedOrder.shipping?.toFixed(2)}</td>
                    </tr>
                    <tr className="total-row">
                      <td colSpan="3"><strong>Total:</strong></td>
                      <td><strong>${selectedOrder.total?.toFixed(2)}</strong></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default Orders;
