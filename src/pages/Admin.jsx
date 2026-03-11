import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '../config/firebase';
import { useAdmin } from '../hooks/useAdmin';
import AdminSidebar from '../components/AdminSidebar';
import Orders from '../admin/Orders';
import ProductManagement from '../admin/ProductManagement';
import Analytics from '../admin/Analytics';
import UserManagement from '../admin/UserManagement';
import Content from '../admin/Content';
import './Admin.css';

const Admin = () => {
  const [activeTab, setActiveTab] = useState('products');
  const [user] = useAuthState(auth);
  const { isAdmin, loading } = useAdmin(user);
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && !isAdmin) {
      navigate('/');
    }
  }, [isAdmin, loading, navigate]);

  const renderContent = () => {
    switch (activeTab) {
      case 'orders':
        return <Orders />;
      case 'products':
        return <ProductManagement />;
      case 'analytics':
        return <Analytics />;
      case 'users':
        return <UserManagement />;
      case 'content':
        return <Content />;
      default:
        return <ProductManagement />;
    }
  };

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        minHeight: 'calc(100vh - 60px)',
        fontSize: '1.1rem',
        color: 'var(--color-primary)'
      }}>
        Loading dashboard...
      </div>
    );
  }

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="admin-layout">
      <AdminSidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      <main className="admin-main-content">
        {renderContent()}
      </main>
    </div>
  );
};

export default Admin;
