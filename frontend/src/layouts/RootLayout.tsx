import { Link, Outlet, useNavigate } from 'react-router-dom';
import useAuthStore from '../stores/useAuthStore';
import { LogOut, User as UserIcon, Shield, Store, Ticket, Building2, Wallet } from 'lucide-react';

export const RootLayout = () => {
  const { isAuthenticated, user, logout } = useAuthStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300';
      case 'ORGANIZER':
        return 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300';
      case 'VENDOR':
        return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300';
      case 'GATE_STAFF':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300';
      default:
        return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300';
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      {/* Header Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-600 to-purple-600 font-bold text-white shadow-md">
              R
            </span>
            <span className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              Ramai<span className="text-indigo-600 dark:text-indigo-400">Kan</span>
            </span>
          </Link>

          {/* Navigation Links */}
          <nav className="flex items-center space-x-1 sm:space-x-4">
            <Link
              to="/events"
              className="flex items-center space-x-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Ticket className="h-4 w-4 text-indigo-500" />
              <span>Events</span>
            </Link>

            {isAuthenticated && (
              <>
                <Link
                  to="/tickets"
                  className="flex items-center space-x-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Ticket className="h-4 w-4 text-emerald-500" />
                  <span>Tiket Saya</span>
                </Link>
                <Link
                  to="/wallet"
                  className="flex items-center space-x-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Wallet className="h-4 w-4 text-purple-500" />
                  <span>Dompet</span>
                </Link>
              </>
            )}

            {user?.role === 'ORGANIZER' && (
              <Link
                to="/organizer"
                className="flex items-center space-x-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Building2 className="h-4 w-4 text-purple-500" />
                <span>Organizer</span>
              </Link>
            )}

            {user?.role === 'VENDOR' && (
              <Link
                to="/vendor"
                className="flex items-center space-x-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Store className="h-4 w-4 text-emerald-500" />
                <span>Vendor</span>
              </Link>
            )}

            {user?.role === 'GATE_STAFF' && (
              <Link
                to="/gate"
                className="flex items-center space-x-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Shield className="h-4 w-4 text-blue-500" />
                <span>Gate Staff</span>
              </Link>
            )}

            {user?.role === 'SUPER_ADMIN' && (
              <Link
                to="/admin"
                className="flex items-center space-x-1.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Shield className="h-4 w-4 text-red-500" />
                <span>Super Admin</span>
              </Link>
            )}

            <div className="ml-2 hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-800" />

            {/* Auth Actions */}
            {isAuthenticated && user ? (
              <div className="flex items-center space-x-3 pl-2">
                <div className="hidden flex-col items-end sm:flex">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">{user.name}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${getRoleBadge(user.role)}`}>
                    {user.role}
                  </span>
                </div>
                <button
                  onClick={handleLogout}
                  title="Keluar Akun"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <Link
                  to="/login"
                  className="flex items-center space-x-1.5 rounded-xl border border-slate-300 px-3.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <UserIcon className="h-4 w-4" />
                  <span>Masuk</span>
                </Link>
                <Link
                  to="/register"
                  className="hidden rounded-xl bg-indigo-600 px-3.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 sm:inline-block"
                >
                  Daftar
                </Link>
              </div>
            )}
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between px-4 text-sm text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <p>© 2026 RamaiKan SaaS Platform. All rights reserved.</p>
          <div className="mt-4 flex space-x-6 sm:mt-0">
            <Link to="/terms" className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
              Terms of Service
            </Link>
            <Link to="/privacy" className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
              Privacy Policy
            </Link>
            <a href="mailto:support@ramaikan.com" className="transition-colors hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default RootLayout;
