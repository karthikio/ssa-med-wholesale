import { useState, useEffect } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Package, DollarSign, BriefcaseMedical, Users, Clock, TrendingUp, ShoppingCart, AlertCircle } from 'lucide-react';
import './AdminModules.css';
import './Analytics.css';


const Analytics = () => {
  const [stats, setStats] = useState({
    totalOrders: 0,
    totalRevenue: 0,
    totalProducts: 0,
    totalUsers: 0,
    pendingOrders: 0,
    completedOrders: 0,
    lowStockProducts: 0,
    totalStock: 0
  });
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());

  useEffect(() => {
    const unsubscribeOrders = onSnapshot(collection(db, 'orders'), (snapshot) => {
      const orders = snapshot.docs.map(doc => doc.data());
      const totalRevenue = orders.reduce((sum, order) => sum + (parseFloat(order.total) || 0), 0);
      const pendingOrders = orders.filter(order => order.status === 'pending').length;
      const completedOrders = orders.filter(order => order.status === 'delivered').length;

      setStats(prev => ({
        ...prev,
        totalOrders: orders.length,
        totalRevenue: totalRevenue.toFixed(2),
        pendingOrders,
        completedOrders
      }));
      setLastUpdate(new Date());
    });

    const unsubscribeProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      const products = snapshot.docs.map(doc => doc.data());
      const lowStockProducts = products.filter(product => parseInt(product.stock) < 10).length;
      const totalStock = products.reduce((sum, product) => sum + (parseInt(product.stock) || 0), 0);

      setStats(prev => ({
        ...prev,
        totalProducts: snapshot.docs.length,
        lowStockProducts,
        totalStock
      }));
      setLastUpdate(new Date());
    });

    const unsubscribeUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
      setStats(prev => ({
        ...prev,
        totalUsers: snapshot.docs.length
      }));
      setLoading(false);
      setLastUpdate(new Date());
    });

    return () => {
      unsubscribeOrders();
      unsubscribeProducts();
      unsubscribeUsers();
    };
  }, []);

  const formatTime = (date) => {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="admin-page-wrapper">
        <div className="loading">
          <TrendingUp size={48} className="loading-icon" />
          <p>Loading analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page-wrapper">
      <div className="admin-module">
        <div className="module-header">
          <div>
            <h1>Analytics Dashboard</h1>
            <p className="last-update">
              <span className="live-indicator"></span>
              Live • Last updated at {formatTime(lastUpdate)}
            </p>
          </div>
        </div>

        <div className="analytics-grid-pro">
          <div className="stat-card-pro primary">
            <div className="stat-header">
              <div className="stat-icon-pro">
                <DollarSign size={24} />
              </div>
              <span style={{ color: "#fff" }} className="stat-label">Total Revenue</span>
            </div>
            <div className="stat-value-pro">${stats.totalRevenue}</div>
            <div className="stat-trend positive">
              <TrendingUp size={16} />
              <span>From {stats.totalOrders} orders</span>
            </div>
          </div>

          <div className="stat-card-pro">
            <div className="stat-header">
              <div className="stat-icon-pro">
                <Package size={24} />
              </div>
              <span className="stat-label">Total Orders</span>
            </div>
            <div className="stat-value-pro">{stats.totalOrders}</div>
            <div className="stat-detail">
              <span>{stats.completedOrders} completed</span>
            </div>
          </div>

          <div className="stat-card-pro">
            <div className="stat-header">
              <div className="stat-icon-pro">
                <BriefcaseMedical size={24} />
              </div>
              <span className="stat-label">Total Products</span>
            </div>
            <div className="stat-value-pro">{stats.totalProducts}</div>
            <div className="stat-detail">
              <span>{stats.totalStock} items in stock</span>
            </div>
          </div>

          <div className="stat-card-pro">
            <div className="stat-header">
              <div className="stat-icon-pro">
                <Users size={24} />
              </div>
              <span className="stat-label">Total Users</span>
            </div>
            <div className="stat-value-pro">{stats.totalUsers}</div>
            <div className="stat-detail">
              <span>Registered customers</span>
            </div>
          </div>

          <div className="stat-card-pro warning">
            <div className="stat-header">
              <div className="stat-icon-pro">
                <Clock size={24} />
              </div>
              <span className="stat-label">Pending Orders</span>
            </div>
            <div className="stat-value-pro">{stats.pendingOrders}</div>
            <div className="stat-detail">
              <span>Awaiting processing</span>
            </div>
          </div>

          <div className="stat-card-pro alert">
            <div className="stat-header">
              <div className="stat-icon-pro">
                <AlertCircle size={24} />
              </div>
              <span className="stat-label">Low Stock Alert</span>
            </div>
            <div className="stat-value-pro">{stats.lowStockProducts}</div>
            <div className="stat-detail">
              <span>Products below 10 units</span>
            </div>
          </div>
        </div>

        <div className="analytics-summary">
          <div className="summary-card">
            <ShoppingCart size={32} strokeWidth={1.5} />
            <div className="summary-content">
              <h3>Order Management</h3>
              <p>You have <strong>{stats.pendingOrders}</strong> orders awaiting processing. Keep your customers happy by processing orders promptly.</p>
            </div>
          </div>

          <div className="summary-card">
            <BriefcaseMedical size={32} strokeWidth={1.5} />
            <div className="summary-content">
              <h3>Inventory Status</h3>
              <p><strong>{stats.lowStockProducts}</strong> products are running low on stock. Consider restocking to maintain availability.</p>
            </div>
          </div>

          <div className="summary-card">
            <DollarSign size={32} strokeWidth={1.5} />
            <div className="summary-content">
              <h3>Revenue Insights</h3>
              <p>Average order value: <strong>${stats.totalOrders > 0 ? (stats.totalRevenue / stats.totalOrders).toFixed(2) : '0.00'}</strong></p>
            </div>
          </div>
        </div>
      </div>


    </div>
  );
};

export default Analytics;
