import { Navigate, useLocation, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import type { User } from '../../types';

interface ProtectedRouteProps {
    allowedRoles?: User['role'][];
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles }) => {
    const { user, isLoading } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-gray-50">
                <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-500 border-t-transparent"></div>
            </div>
        );
    }

    // Not logged in → redirect to login page, remember where they wanted to go
    if (!user) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // Logged in, but wrong role → unauthorized page
    if (allowedRoles && !allowedRoles.includes(user.role)) {
        return <Navigate to="/unauthorized" replace />;
    }

    // Logged in with right role → show child routes via Outlet
    return <Outlet />;
};

export default ProtectedRoute;
