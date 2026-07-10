import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext.jsx';
import { PageLoader } from '../../components/Spinner.jsx';

// Route guard (FE §3). Waits out the initial silent refresh, then:
//  - no session  → redirect to /login?next=<path> (returned to after login)
//  - wrong role  → /403
//  - otherwise   → render the protected route.
export function RequireAuth({ role, children }) {
  const { user, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <PageLoader />;

  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to="/403" replace />;
  }

  return children;
}

export default RequireAuth;
