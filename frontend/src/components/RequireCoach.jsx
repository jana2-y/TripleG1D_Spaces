import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getToken, getStoredUser } from '../api/client';

export default function RequireCoach() {
    const location = useLocation();
    if (!getToken()) return <Navigate to="/login" replace state={{ from: location }} />;
    if (getStoredUser()?.role !== 'COACH') return <Navigate to="/home" replace />;
    return <Outlet />;
}