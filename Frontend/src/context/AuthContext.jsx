import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { getCurrentUser, logout } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Authenticate session from backend via httpOnly cookie (zero localStorage)
  const checkAuth = useCallback(async () => {
    try {
      const data = await getCurrentUser();
      setUser(data.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Set user directly into React in-memory state upon login
  const loginUser = (userData) => {
    setUser(userData);
  };

  // Logout clears backend httpOnly cookie and wipes React in-memory state
  const logoutUser = async () => {
    try {
      await logout();
    } catch {
      // ignore
    } finally {
      toast.dismiss('auth-required');
      toast.dismiss('role-denied');
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, checkAuth, loginUser, logoutUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
