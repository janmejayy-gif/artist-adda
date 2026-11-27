import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { dashboardPath } from '../lib/format.js';
import { Loading } from './ui.jsx';

/**
 * Route guard. `roles` restricts by account role; without it any signed-in
 * account may pass. Unauthenticated visitors are sent to /login and returned
 * here afterwards.
 */
export function ProtectedRoute({ roles, children }) {
  const auth = useAuth();
  const location = useLocation();

  if (auth.status === 'loading') {
    return (
      <div className="container" style={{ paddingBlock: '4rem' }}>
        <Loading label="Restoring your session" rows={2} />
      </div>
    );
  }

  if (!auth.isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(auth.user.role)) {
    return <Navigate to={dashboardPath(auth.user.role)} replace />;
  }

  return children;
}

export default ProtectedRoute;
