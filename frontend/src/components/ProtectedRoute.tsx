import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../stores/useAuthStore';
import type { UserRole } from '../types';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute = ({ children, allowedRoles }: ProtectedRouteProps) => {
  const { isAuthenticated, isInitialized, isLoading, user } = useAuthStore();
  const location = useLocation();

  if (!isInitialized || (isLoading && !user)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center space-y-4">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Memuat sesi pengguna...</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-2xl text-red-600 dark:bg-red-950 dark:text-red-400">
          🚫
        </div>
        <h2 className="mt-4 text-2xl font-bold text-slate-900 dark:text-white">Akses Ditolak (403 Forbidden)</h2>
        <p className="mt-2 max-w-md text-sm text-slate-600 dark:text-slate-400">
          Akun Anda dengan peran <span className="font-semibold text-slate-900 dark:text-white">{user.role}</span> tidak memiliki izin untuk mengakses portal ini.
        </p>
      </div>
    );
  }

  return <>{children}</>;
};

export default ProtectedRoute;
