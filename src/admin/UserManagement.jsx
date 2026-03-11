import { useState, useEffect } from 'react';
import { collection, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import './AdminModules.css';
import './UserManagement.css';

const UserManagement = () => {
  const [users, setUsers] = useState([]);
  const [filteredUsers, setFilteredUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('all'); // 'all', 'admin', 'user'

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'users'), (querySnapshot) => {
      const usersData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setUsers(usersData);
      setFilteredUsers(usersData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let filtered = [...users];

    // Apply role filter
    if (roleFilter === 'admin') {
      filtered = filtered.filter(user => user.isAdmin === true);
    } else if (roleFilter === 'user') {
      filtered = filtered.filter(user => !user.isAdmin);
    }

    // Apply search filter
    if (searchTerm) {
      filtered = filtered.filter(user =>
        user.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.email?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredUsers(filtered);
  }, [searchTerm, roleFilter, users]);

  const toggleAdminStatus = async (userId, currentStatus, userName) => {
    const action = currentStatus ? 'remove admin access from' : 'grant admin access to';
    const confirmMessage = `Are you sure you want to ${action} ${userName}?`;
    
    if (window.confirm(confirmMessage)) {
      try {
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, {
          isAdmin: !currentStatus
        });
      } catch (error) {
        console.error('Error updating admin status:', error);
        alert('Failed to update admin status');
      }
    }
  };

  if (loading) {
    return <div className="loading">Loading users...</div>;
  }

  return (
    <div className="admin-module">
      <div className="module-header">
        <h1>User Management</h1>
      </div>

      <div className="filter-section">
        <input
          type="text"
          placeholder="Search by name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
        
        <div className="filter-buttons">
          <button
            className={`filter-btn ${roleFilter === 'all' ? 'active' : ''}`}
            onClick={() => setRoleFilter('all')}
          >
            All Users ({users.length})
          </button>
          <button
            className={`filter-btn ${roleFilter === 'admin' ? 'active' : ''}`}
            onClick={() => setRoleFilter('admin')}
          >
            Admins ({users.filter(u => u.isAdmin).length})
          </button>
          <button
            className={`filter-btn ${roleFilter === 'user' ? 'active' : ''}`}
            onClick={() => setRoleFilter('user')}
          >
            Users ({users.filter(u => !u.isAdmin).length})
          </button>
        </div>
      </div>

      <div className="table-container">
        <table className="data-table">
          <thead>
            <tr>
              <th>Photo</th>
              <th>Name</th>
              <th>Email</th>
              <th>Admin</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan="5" className="no-data">No users found</td>
              </tr>
            ) : (
              filteredUsers.map(user => (
                <tr key={user.id}>
                  <td>
                    <img 
                      referrerPolicy="no-referrer"
                      src={user.photoURL || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.displayName || user.email) + '&background=4A7C59&color=fff'} 
                      alt={user.displayName}
                      className="user-avatar-small"
                      onError={(e) => {
                        e.target.src = 'https://ui-avatars.com/api/?name=' + encodeURIComponent(user.displayName || user.email) + '&background=4A7C59&color=fff';
                      }}
                    />
                  </td>
                  <td>{user.displayName}</td>
                  <td>{user.email}</td>
                  <td>
                    <button
                      className={`toggle-btn ${user.isAdmin ? 'active' : ''}`}
                      onClick={() => toggleAdminStatus(user.id, user.isAdmin, user.displayName)}
                    >
                      {user.isAdmin ? 'Yes' : 'No'}
                    </button>
                  </td>
                  <td>
                    {user.createdAt ? new Date(user.createdAt).toLocaleDateString() : 'N/A'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default UserManagement;
