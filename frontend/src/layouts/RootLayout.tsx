import { useEffect } from 'react';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import useAuthStore from '../stores/useAuthStore';
import useThemeStore from '../stores/useThemeStore';
import useFavoriteStore from '../stores/useFavoriteStore';
import FloatingNavbar from '../components/FloatingNavbar';
import { RamaiKanChatbot } from '../components/common/RamaiKanChatbot';
import { LogOut, User as UserIcon, Sun, Moon, Sparkles, Heart, Store, ShieldCheck, QrCode, Settings } from 'lucide-react';

export const RootLayout = () => {
  const { isAuthenticated, user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const { favoriteIds, fetchFavoriteIds } = useFavoriteStore();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (isAuthenticated) {
      fetchFavoriteIds();
    }
  }, [isAuthenticated, fetchFavoriteIds]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const isOperationalPortal =
    location.pathname.startsWith('/organizer') ||
    location.pathname.startsWith('/vendor') ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/gate');

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'bg-red-100 text-red-800 dark:bg-red-950/90 dark:text-red-300 border border-red-200 dark:border-red-900';
      case 'ORGANIZER':
        return 'bg-amber-100 text-amber-900 dark:bg-amber-950/90 dark:text-amber-300 border border-amber-200 dark:border-amber-900';
      case 'VENDOR':
        return 'bg-orange-100 text-orange-900 dark:bg-orange-950/90 dark:text-orange-300 border border-orange-200 dark:border-orange-900';
      case 'GATE_STAFF':
        return 'bg-rose-100 text-rose-900 dark:bg-rose-950/90 dark:text-rose-300 border border-rose-200 dark:border-rose-900';
      default:
        return 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/90 dark:text-yellow-300 border border-yellow-200 dark:border-yellow-900';
    }
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#faf6ee] text-[#2c1710] transition-colors duration-300 dark:bg-[#140709] dark:text-[#fff8eb] overflow-x-hidden">
      {/* Interactive Dynamic Animated Popcorn Bucket & Butter Blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        {/* Ambient Top Radial Glow spanning full viewport */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[650px] bg-[radial-gradient(ellipse_at_top,rgba(236,91,19,0.18),transparent_70%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(236,91,19,0.25),transparent_70%)] pointer-events-none" />

        {/* Blob 1: Cinema Cherry & Scarlet Red */}
        <div className="absolute -top-24 -left-24 h-[600px] w-[600px] rounded-full bg-gradient-to-tr from-red-600/35 via-rose-600/30 to-amber-500/25 blur-3xl animate-blob-1 dark:from-red-600/40 dark:via-rose-700/35 dark:to-amber-600/25" />
        
        {/* Blob 2: Warm Melted Butter Cream & Popcorn Ivory */}
        <div className="absolute top-1/4 -right-28 h-[600px] w-[600px] rounded-full bg-gradient-to-br from-amber-300/35 via-yellow-400/30 to-orange-400/25 blur-3xl animate-blob-2 dark:from-amber-500/35 dark:via-yellow-600/25 dark:to-orange-700/25" />
        
        {/* Blob 3: Popcorn Box Crimson & Strawberry Popcorn */}
        <div className="absolute bottom-20 left-1/3 h-[550px] w-[550px] rounded-full bg-gradient-to-r from-red-700/30 via-red-500/25 to-rose-400/25 blur-3xl animate-blob-3 dark:from-red-800/35 dark:via-rose-800/30 dark:to-red-950/25" />
        
        {/* Blob 4: Toasted Caramel Beige & Honey Glaze */}
        <div className="absolute -bottom-24 right-1/4 h-[580px] w-[580px] rounded-full bg-gradient-to-tl from-amber-400/30 via-orange-500/25 to-yellow-300/25 blur-3xl animate-blob-4 dark:from-amber-600/35 dark:via-orange-700/30 dark:to-red-950/30" />

        {/* Ambient Warm Popcorn Grid Overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#b91c1c14_1px,transparent_1px),linear-gradient(to_bottom,#b91c1c14_1px,transparent_1px)] bg-[size:32px_32px] dark:bg-[linear-gradient(to_right,#ffffff12_1px,transparent_1px),linear-gradient(to_bottom,#ffffff12_1px,transparent_1px)]" />
      </div>

      {/* Top Header Navbar (Hidden on Operational Portals to allow full-height edge-to-edge layout) */}
      {!isOperationalPortal && (
        <header className="sticky top-0 z-40 border-b border-[#ebdcc4]/80 bg-[#fffdfa]/80 backdrop-blur-xl transition-colors duration-300 dark:border-[#381015]/80 dark:bg-[#1a0a0d]/80 shadow-xs relative">
          <div className="mx-auto flex h-16 max-w-7xl px-4 sm:px-6 lg:px-8 items-center justify-between">
            {/* Brand Logo with Popcorn Box Red-to-Caramel Accent */}
            <Link to="/" className="group flex items-center space-x-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform group-hover:scale-105">
                <Sparkles className="h-5 w-5 animate-pulse text-[#fffdf0]" />
              </div>
              <span className="text-xl font-black tracking-tight text-[#2c1710] dark:text-[#fff8eb]">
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
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs transition hover:bg-[#f7edd9] hover:text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fef08a] dark:hover:bg-[#2d1218] dark:hover:text-white"
              >
                {theme === 'dark' ? (
                  <Moon className="h-4 w-4 text-amber-300" />
                ) : (
                  <Sun className="h-4 w-4 text-amber-500" />
                )}
              </button>

              {/* Header Wishlist / Favorites Button (Visitor Only) */}
              {(!user || user.role === 'VISITOR') && (
                <Link
                  to="/wishlist"
                  title="Favorit & Wishlist Acara"
                  aria-label="Wishlist Acara"
                  className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs transition hover:bg-rose-50 hover:border-rose-300 hover:text-rose-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-rose-950/40 dark:hover:border-rose-900 dark:hover:text-rose-400"
                >
                  <Heart className={`h-4 w-4 transition-transform hover:scale-110 ${favoriteIds.length > 0 ? 'fill-rose-500 text-rose-500' : ''}`} />
                  {favoriteIds.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-rose-500 text-[9px] font-black text-white shadow-xs animate-pulse">
                      {favoriteIds.length}
                    </span>
                  )}
                </Link>
              )}

              {/* Super Admin Dashboard Quick Nav */}
              {user?.role === 'SUPER_ADMIN' && !location.pathname.startsWith('/admin') && (
                <Link
                  to="/admin"
                  className="flex items-center space-x-1.5 rounded-xl border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-black text-red-900 shadow-xs hover:bg-red-100 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
                  <span>🛡️ Portal Admin</span>
                </Link>
              )}

              {/* Gate Staff Dashboard Quick Nav */}
              {user?.role === 'GATE_STAFF' && !location.pathname.startsWith('/gate') && (
                <Link
                  to="/gate"
                  className="flex items-center space-x-1.5 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-black text-rose-900 shadow-xs hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                >
                  <QrCode className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                  <span>🎟️ Scanner Gate</span>
                </Link>
              )}

              {/* Organizer Dashboard Quick Nav */}
              {user?.role === 'ORGANIZER' && !location.pathname.startsWith('/organizer') && (
                <Link
                  to="/organizer"
                  className="flex items-center space-x-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-black text-amber-900 shadow-xs hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  <span>🏢 Portal Organizer</span>
                </Link>
              )}

              {/* Vendor Dashboard Quick Nav */}
              {user?.role === 'VENDOR' && !location.pathname.startsWith('/vendor') && (
                <Link
                  to="/vendor"
                  className="flex items-center space-x-1.5 rounded-xl border border-amber-400/60 bg-amber-500/10 px-3 py-1.5 text-xs font-black text-amber-700 shadow-xs hover:bg-amber-500/20 dark:border-amber-700/60 dark:bg-amber-950/60 dark:text-amber-300"
                >
                  <Store className="h-3.5 w-3.5 text-amber-600" />
                  <span>🏪 Portal Vendor</span>
                </Link>
              )}

              {/* Settings Quick Nav (VISITOR, ORGANIZER, VENDOR) */}
              {(user?.role === 'VISITOR' || user?.role === 'ORGANIZER' || user?.role === 'VENDOR') && !location.pathname.startsWith('/settings') && (
                <Link
                  to="/settings"
                  title="Pengaturan Akun"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs transition hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-amber-950/40 dark:hover:border-amber-900 dark:hover:text-amber-300"
                >
                  <Settings className="h-4 w-4" />
                </Link>
              )}

              {/* Auth State in Header */}
              {isAuthenticated && user ? (
                <div className="flex items-center space-x-3 pl-1">
                  {/* User Mini Profile */}
                  <div className="hidden flex-col items-end sm:flex text-right">
                    <span className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb] leading-tight">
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
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#7a5c48] shadow-xs transition-colors hover:bg-red-50 hover:border-red-300 hover:text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-red-950/40 dark:hover:border-red-900 dark:hover:text-red-400"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <Link
                    to="/login"
                    className="flex items-center space-x-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdf8]/90 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-[#3b1e15] shadow-xs hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10]/90 dark:text-[#fdf2d0] dark:hover:bg-[#2e1218]"
                  >
                    <UserIcon className="h-4 w-4 text-red-500" />
                    <span>Masuk</span>
                  </Link>
                  <Link
                    to="/register"
                    className="hidden sm:inline-flex rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-4 py-1.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-red-500/25 hover:opacity-95 transition"
                  >
                    Daftar
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Content Area */}
      <main className={`relative z-10 w-full flex-1 ${
        isOperationalPortal
          ? 'p-0'
          : 'mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8 pb-32'
      }`}>
        <Outlet />
      </main>

      {/* Floating Bottom Navigation Dock (Hidden on Operational Portals) */}
      {!isOperationalPortal &&
        user?.role !== 'VENDOR' &&
        user?.role !== 'GATE_STAFF' && (
          <FloatingNavbar />
        )}

      {/* Footer (Hidden on Operational Portals: Organizer, Vendor, Admin, Gate) */}
      {!isOperationalPortal && (
        <footer className="relative z-10 border-t border-[#ebdcc4]/80 bg-[#fffdf8]/75 py-6 backdrop-blur-md dark:border-[#381015]/80 dark:bg-[#1a0a0d]/75 pb-28 sm:pb-24">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between px-4 text-xs text-[#7a5c48] sm:flex-row sm:px-6 dark:text-[#decbaa]">
            <p>© 2026 RamaiKan SaaS Platform. All rights reserved.</p>
            <div className="mt-3 flex space-x-6 sm:mt-0">
              <Link to="/terms" className="transition hover:text-red-600 dark:hover:text-amber-400 hover:underline">
                Terms of Service
              </Link>
              <Link to="/privacy" className="transition hover:text-red-600 dark:hover:text-amber-400 hover:underline">
                Privacy Policy
              </Link>
              <a href="mailto:support@ramaikan.com" className="transition hover:text-red-600 dark:hover:text-amber-400 hover:underline">
                Support
              </a>
            </div>
          </div>
        </footer>
      )}

      {/* AI Chatbot & WhatsApp Customer Service across all roles */}
      <RamaiKanChatbot />
    </div>
  );
};

export default RootLayout;
