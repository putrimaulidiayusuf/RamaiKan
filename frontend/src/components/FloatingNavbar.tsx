import { Link, useLocation } from 'react-router-dom';
import useAuthStore from '../stores/useAuthStore';
import useThemeStore from '../stores/useThemeStore';
import { useTickets } from '../hooks/useTicketing';
import {
  Compass, Ticket, Wallet, Home, Sun, Moon,
  Building2, Store, Shield
} from 'lucide-react';
import type { Ticket as TicketType } from '../types';

export const FloatingNavbar = () => {
  const location = useLocation();
  const { isAuthenticated, user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  // Fetch ticket count if visitor is logged in
  const { data: ticketData } = useTickets(1, 10);
  const activeTicketsCount = (ticketData?.data || []).filter(
    (t: TicketType) => t.status === 'UNUSED' || t.status === 'ISSUED'
  ).length;

  const isActive = (path: string) => {
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  const navItems = [
    {
      label: 'Beranda',
      path: '/',
      icon: Home,
      color: 'text-indigo-600 dark:text-indigo-400',
      activeBg: 'bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300',
      glow: 'shadow-indigo-500/30',
    },
    {
      label: 'Events',
      path: '/events',
      icon: Compass,
      color: 'text-pink-600 dark:text-pink-400',
      activeBg: 'bg-pink-500/15 text-pink-600 dark:bg-pink-500/20 dark:text-pink-300',
      glow: 'shadow-pink-500/30',
    },
    {
      label: 'Tiket Saya',
      path: isAuthenticated ? '/tickets' : '/login',
      icon: Ticket,
      color: 'text-purple-600 dark:text-purple-400',
      activeBg: 'bg-purple-500/15 text-purple-600 dark:bg-purple-500/20 dark:text-purple-300',
      glow: 'shadow-purple-500/30',
      badge: isAuthenticated && activeTicketsCount > 0 ? activeTicketsCount : undefined,
    },
    {
      label: 'Dompet',
      path: isAuthenticated ? '/wallet' : '/login',
      icon: Wallet,
      color: 'text-cyan-600 dark:text-cyan-400',
      activeBg: 'bg-cyan-500/15 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-300',
      glow: 'shadow-cyan-500/30',
    },
  ];

  // Specific role shortcuts for staff/organizer/vendor
  if (user?.role === 'ORGANIZER') {
    navItems.push({
      label: 'Organizer',
      path: '/organizer',
      icon: Building2,
      color: 'text-amber-600 dark:text-amber-400',
      activeBg: 'bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
      glow: 'shadow-amber-500/30',
    });
  } else if (user?.role === 'VENDOR') {
    navItems.push({
      label: 'Vendor',
      path: '/vendor',
      icon: Store,
      color: 'text-emerald-600 dark:text-emerald-400',
      activeBg: 'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
      glow: 'shadow-emerald-500/30',
    });
  } else if (user?.role === 'GATE_STAFF' || user?.role === 'SUPER_ADMIN') {
    navItems.push({
      label: user.role === 'GATE_STAFF' ? 'Gate' : 'Admin',
      path: user.role === 'GATE_STAFF' ? '/gate' : '/admin',
      icon: Shield,
      color: 'text-red-600 dark:text-red-400',
      activeBg: 'bg-red-500/15 text-red-600 dark:bg-red-500/20 dark:text-red-300',
      glow: 'shadow-red-500/30',
    });
  }

  return (
    <div className="fixed bottom-5 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
      <nav
        aria-label="Navigasi Utama Mengambang"
        className="glass-dock pointer-events-auto flex items-center gap-1 sm:gap-2 rounded-full px-3 sm:px-4 py-2 sm:py-2.5 shadow-2xl transition-all duration-300 hover:scale-[1.02]"
      >
        {navItems.map((item) => {
          const active = isActive(item.path);
          const Icon = item.icon;

          return (
            <Link
              key={item.label}
              to={item.path}
              className={`relative flex items-center space-x-1.5 rounded-full px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition-all duration-300 ${
                active
                  ? `${item.activeBg} shadow-sm ring-1 ring-white/30 dark:ring-white/10 scale-105`
                  : 'text-slate-600 hover:bg-black/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon className={`h-4 w-4 sm:h-4.5 sm:w-4.5 transition-transform duration-300 ${active ? 'scale-110' : ''}`} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-rose-600 text-[9px] font-black text-white shadow-md animate-pulse">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className={`inline-block ${active ? 'font-black tracking-tight' : 'font-medium'}`}>
                {item.label}
              </span>

              {/* Active rainbow glow underline dot */}
              {active && (
                <span className="absolute -bottom-1 left-1/2 h-1 w-5 -translate-x-1/2 rounded-full bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 shadow-sm" />
              )}
            </Link>
          );
        })}

        {/* Vertical Divider */}
        <div className="mx-1 h-6 w-px bg-slate-300/60 dark:bg-slate-700/60" />

        {/* Theme Toggle Button (Light / Dark Mode Switcher) */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Ganti ke Mode Terang (Light)' : 'Ganti ke Mode Gelap (Dark)'}
          aria-label="Toggle Theme"
          className="group relative flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-gradient-to-tr from-amber-400/10 via-purple-500/10 to-pink-500/10 text-slate-700 transition-all hover:bg-black/5 hover:scale-110 active:scale-95 dark:text-amber-300 dark:hover:bg-white/10"
        >
          {theme === 'dark' ? (
            <Moon className="h-4.5 w-4.5 transition-transform duration-500 group-hover:-rotate-12 text-indigo-400" />
          ) : (
            <Sun className="h-4.5 w-4.5 transition-transform duration-500 group-hover:rotate-45 text-amber-500" />
          )}
          <span className="sr-only">Toggle theme</span>
        </button>
      </nav>
    </div>
  );
};

export default FloatingNavbar;
