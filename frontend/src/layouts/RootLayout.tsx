import { Link, Outlet, useNavigate } from 'react-router-dom';
import useAuthStore from '../stores/useAuthStore';
import useThemeStore from '../stores/useThemeStore';
import FloatingNavbar from '../components/FloatingNavbar';
import { LogOut, User as UserIcon, Sun, Moon, Sparkles } from 'lucide-react';

export const RootLayout = () => {
  const { isAuthenticated, user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'bg-red-100 text-red-700 dark:bg-red-950/80 dark:text-red-300 border border-red-200 dark:border-red-800';
      case 'ORGANIZER':
        return 'bg-purple-100 text-purple-700 dark:bg-purple-950/80 dark:text-purple-300 border border-purple-200 dark:border-purple-800';
      case 'VENDOR':
        return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800';
      case 'GATE_STAFF':
        return 'bg-blue-100 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 border border-blue-200 dark:border-blue-800';
      default:
        return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800';
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-slate-950 dark:text-slate-100 overflow-x-hidden">
      {/* Interactive Dynamic Animated Rainbow Lembayung Aurora Blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {/* Blob 1: Magenta / Pink / Purple */}
        <div className="absolute -top-24 -left-24 h-[480px] w-[480px] rounded-full bg-gradient-to-tr from-pink-500/25 via-purple-600/25 to-indigo-600/20 blur-3xl animate-blob-1 dark:from-pink-600/30 dark:via-purple-700/30 dark:to-indigo-800/25" />
        
        {/* Blob 2: Cyan / Emerald / Sky Blue */}
        <div className="absolute top-1/4 -right-28 h-[520px] w-[520px] rounded-full bg-gradient-to-br from-cyan-400/20 via-sky-500/20 to-emerald-400/15 blur-3xl animate-blob-2 dark:from-cyan-600/25 dark:via-blue-600/25 dark:to-teal-500/20" />
        
        {/* Blob 3: Amber / Rose / Coral */}
        <div className="absolute bottom-20 left-1/3 h-[450px] w-[450px] rounded-full bg-gradient-to-r from-amber-400/20 via-rose-500/20 to-pink-500/20 blur-3xl animate-blob-3 dark:from-amber-600/20 dark:via-rose-700/25 dark:to-purple-800/20" />
        
        {/* Blob 4: Violet / Indigo / Fuchsia */}
        <div className="absolute -bottom-24 right-1/4 h-[500px] w-[500px] rounded-full bg-gradient-to-tl from-indigo-500/25 via-violet-600/25 to-fuchsia-500/20 blur-3xl animate-blob-4 dark:from-indigo-600/30 dark:via-violet-800/30 dark:to-fuchsia-700/25" />

        {/* Ambient Subtle Grid Overlay for Tech-Fest Aesthetic */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#8080800a_1px,transparent_1px),linear-gradient(to_bottom,#8080800a_1px,transparent_1px)] bg-[size:32px_32px] dark:bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)]" />
      </div>

      {/* Top Header Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/70 backdrop-blur-xl transition-colors duration-300 dark:border-slate-800/80 dark:bg-slate-900/70 shadow-sm relative">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Brand Logo with Rainbow Gradient Accent */}
          <Link to="/" className="group flex items-center space-x-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-pink-500 via-purple-600 to-indigo-600 font-black text-white shadow-md shadow-purple-500/20 transition-transform group-hover:scale-105">
              <Sparkles className="h-5 w-5 animate-pulse" />
            </div>
            <span className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
              Ramai<span className="rainbow-text">Kan</span>
            </span>
          </Link>

          {/* Right Header Controls */}
          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Header Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Toggle Theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {theme === 'dark' ? (
                <Moon className="h-4 w-4 text-indigo-400" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
            </button>

            {/* Auth State in Header */}
            {isAuthenticated && user ? (
              <div className="flex items-center space-x-3 pl-1">
                {/* User Mini Profile */}
                <div className="hidden flex-col items-end sm:flex text-right">
                  <span className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                    {user.name}
                  </span>
                  <span className={`mt-0.5 rounded-full px-2 py-0.2 text-[9px] font-black uppercase tracking-wider ${getRoleBadge(user.role)}`}>
                    {user.role}
                  </span>
                </div>

                {/* Logout Button */}
                <button
                  onClick={handleLogout}
                  title="Keluar Akun"
                  aria-label="Logout"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-red-50 hover:border-red-300 hover:text-red-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-red-950/40 dark:hover:border-red-900 dark:hover:text-red-400"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <Link
                  to="/login"
                  className="flex items-center space-x-1.5 rounded-xl border border-slate-200 bg-white/80 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <UserIcon className="h-4 w-4 text-indigo-500" />
                  <span>Masuk</span>
                </Link>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-4 py-1.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-indigo-500/20 hover:opacity-95 transition"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area (with safe bottom padding for floating dock) */}
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 pb-32">
        <Outlet />
      </main>

      {/* Floating Bottom Navigation Dock */}
      <FloatingNavbar />

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-200/80 bg-white/60 py-6 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/60 pb-28 sm:pb-24">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between px-4 text-xs text-slate-500 sm:flex-row sm:px-6 dark:text-slate-400">
          <p>© 2026 RamaiKan SaaS Platform. All rights reserved.</p>
          <div className="mt-3 flex space-x-6 sm:mt-0">
            <Link to="/terms" className="transition hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
              Terms of Service
            </Link>
            <Link to="/privacy" className="transition hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
              Privacy Policy
            </Link>
            <a href="mailto:support@ramaikan.com" className="transition hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline">
              Support
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default RootLayout;
