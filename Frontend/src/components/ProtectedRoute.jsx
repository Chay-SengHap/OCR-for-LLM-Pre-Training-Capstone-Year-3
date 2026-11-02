import { useEffect, useRef } from 'react';
import { Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

/**
 * ProtectedRoute: Checks role and authentication using in-memory AuthContext (zero localStorage)
 */
export const ProtectedRoute = ({ children, allowedRoles, redirectTo }) => {
  const { user, loading } = useAuth();
  const hadUser = useRef(Boolean(user));

  useEffect(() => {
    if (user) {
      hadUser.current = true;
    }
  }, [user]);

  const role = user?.role?.toUpperCase();
  const isNotLoggedIn = !user && !loading;
  const isUnauthorizedRole = Boolean(user && allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(role));

  useEffect(() => {
    if (!loading) {
      if (isUnauthorizedRole) {
        const msg = role === 'ADMIN'
          ? 'Access denied. Annotator workspace is restricted to annotators.'
          : 'Access denied. Admin privileges required.';
        toast.error(msg, { id: 'role-denied' });
      } else if (isNotLoggedIn && !hadUser.current) {
        toast.error('Please log in to continue.', { id: 'auth-required' });
      }
    }
  }, [isUnauthorizedRole, isNotLoggedIn, role, loading]);

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--page)', color: 'var(--muted)', fontSize: '14px' }}>
        Authenticating session...
      </div>
    );
  }

  // 1. If not authenticated -> redirect to login
  if (isNotLoggedIn) {
    return <Navigate to="/login" replace />;
  }

  // 2. If role is not allowed -> redirect to authorized dashboard
  if (isUnauthorizedRole) {
    if (role === 'ANNOTATOR') {
      return <Navigate to="/annotator" replace />;
    }
    if (role === 'ADMIN') {
      return <Navigate to="/admin" replace />;
    }
    return <Navigate to={redirectTo || '/login'} replace />;
  }

  return children;
};

/**
 * PublicRoute: Redirects already authenticated users away from Login/Landing pages
 */
export const PublicRoute = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--page)', color: 'var(--muted)', fontSize: '14px' }}>
        Verifying session...
      </div>
    );
  }

  if (user) {
    const role = user.role?.toUpperCase();
    if (role === 'ADMIN') return <Navigate to="/admin" replace />;
    if (role === 'ANNOTATOR') return <Navigate to="/annotator" replace />;
  }

  return children;
};

export default ProtectedRoute;
