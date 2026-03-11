import { Navigate } from 'react-router-dom';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth } from '../config/firebase';
import { useAdmin } from '../hooks/useAdmin';

const ProtectedRoute = ({ children, adminOnly = false, restrictAdmin = false }) => {
  const [user, loading] = useAuthState(auth);
  const { isAdmin, loading: adminLoading } = useAdmin(user);

  if (loading || adminLoading) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        minHeight: '100vh' 
      }}>
        Loading...
      </div>
    );
  }

  // If route requires admin and user is not admin
  if (adminOnly && !isAdmin) {
    return <Navigate to="/" replace />;
  }

  // If route restricts admin and user is admin (redirect to dashboard)
  if (restrictAdmin && isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  // If route requires authentication
  if (!user && (adminOnly || restrictAdmin)) {
    return <Navigate to="/" replace />;
  }

  return children;
};

export default ProtectedRoute;
