import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../untils/AuthContext';

/**
 * Route-level authentication guard.
 *
 * The old code left `privateRoutes` empty and only guarded inside AppShell,
 * after the page component had already mounted (and fired its API calls).
 * This wrapper checks before rendering anything, so internal screens are
 * unreachable for anonymous visitors.
 */
const RequireAuth = ({ children }) => {
    const auth = useAuth();
    const location = useLocation();

    if (!auth || !auth.state.isAuthenticated) {
        return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }
    return children;
};

export default RequireAuth;
