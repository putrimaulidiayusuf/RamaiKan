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
      shortLabel: 'Beranda',
      path: '/',
      icon: Home,
      activeBg: 'bg-indigo-500/15 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300',
    },
    {
      label: 'Events',
      shortLabel: 'Event',
      path: '/events',
      icon: Compass,
      activeBg: 'bg-pink-500/15 text-pink-600 dark:bg-pink-500/20 dark:text-pink-300',
    },
    {
      label: 'Tiket Saya',
      shortLabel: 'Tiket',
      path: isAuthenticated ? '/tickets' : '/login',
      icon: Ticket,
      activeBg: 'bg-purple-500/15 text-purple-600 dark:bg-purple-500/20 dark:text-purple-300',
      badge: isAuthenticated && activeTicketsCount > 0 ? activeTicketsCount : undefined,
    },
    {
      label: 'Dompet',
      shortLabel: 'Dompet',
      path: isAuthenticated ? '/wallet' : '/login',
      icon: Wallet,
      activeBg: 'bg-cyan-500/15 text-cyan-600 dark:bg-cyan-500/20 dark:text-cyan-300',
    },
  ];

  // Specific role shortcuts for staff/organizer/vendor
  if (user?.role === 'ORGANIZER') {
    navItems.push({
      label: 'Organizer',
      shortLabel: 'Org',
      path: '/organizer',
      icon: Building2,
      activeBg: 'bg-amber-500/15 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300',
    });
  } else if (user?.role === 'VENDOR') {
    navItems.push({
      label: 'Vendor',
      shortLabel: 'POS',
      path: '/vendor',
      icon: Store,
      activeBg: 'bg-emerald-500/15 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300',
    });
  } else if (user?.role === 'GATE_STAFF' || user?.role === 'SUPER_ADMIN') {
    navItems.push({
      label: user.role === 'GATE_STAFF' ? 'Gate' : 'Admin',
      shortLabel: user.role === 'GATE_STAFF' ? 'Gate' : 'Admin',
      path: user.role === 'GATE_STAFF' ? '/gate' : '/admin',
      icon: Shield,
      activeBg: 'bg-red-500/15 text-red-600 dark:bg-red-500/20 dark:text-red-300',
    });
  }

  return (
    <div className="fixed bottom-3 sm:bottom-5 inset-x-0 z-50 flex justify-center px-2 sm:px-4 pointer-events-none">
      <nav
        aria-label="Navigasi Utama Mengambang"
        className="glass-dock pointer-events-auto flex items-center justify-between sm:justify-center gap-0.5 sm:gap-1.5 rounded-full px-2 sm:px-4 py-1.5 sm:py-2.5 shadow-2xl transition-all duration-300 max-w-[98vw] sm:max-w-fit w-auto"
      >
        {navItems.map((item) => {
          const active = isActive(item.path);
          const Icon = item.icon;

          return (
            <Link
              key={item.label}
              to={item.path}
              className={`relative flex items-center space-x-1 sm:space-x-1.5 rounded-full px-2 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-sm font-bold transition-all duration-300 ${
                active
                  ? `${item.activeBg} shadow-sm ring-1 ring-white/30 dark:ring-white/10 scale-[1.02] sm:scale-105`
                  : 'text-slate-600 hover:bg-black/5 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
              }`}
            >
              <div className="relative flex items-center justify-center shrink-0">
                <Icon className={`h-4 w-4 sm:h-4.5 sm:w-4.5 transition-transform duration-300 ${active ? 'scale-110' : ''}`} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-rose-600 text-[9px] font-black text-white shadow-md animate-pulse">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className={`inline-block ${active ? 'font-black tracking-tight' : 'font-medium'}`}>
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </span>

              {/* Active rainbow glow underline dot */}
              {active && (
                <span className="absolute -bottom-0.5 sm:-bottom-1 left-1/2 h-0.5 sm:h-1 w-4 sm:w-5 -translate-x-1/2 rounded-full bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 shadow-sm" />
              )}
            </Link>
          );
        })}

        {/* Vertical Divider */}
        <div className="mx-0.5 sm:mx-1 h-5 sm:h-6 w-px bg-slate-300/60 dark:bg-slate-700/60 shrink-0" />

        {/* Theme Toggle Button (Light / Dark Mode Switcher) */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Ganti ke Mode Terang (Light)' : 'Ganti ke Mode Gelap (Dark)'}
          aria-label="Toggle Theme"
          className="group relative flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-gradient-to-tr from-amber-400/10 via-purple-500/10 to-pink-500/10 text-slate-700 transition-all hover:bg-black/5 hover:scale-110 active:scale-95 dark:text-amber-300 dark:hover:bg-white/10 shrink-0"
        >
          {theme === 'dark' ? (
            <Moon className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 transition-transform duration-500 group-hover:-rotate-12 text-indigo-400" />
          ) : (
            <Sun className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 transition-transform duration-500 group-hover:rotate-45 text-amber-500" />
          )}
          <span className="sr-only">Toggle theme</span>
        </button>
      </nav>
    </div>
  );
};

export default FloatingNavbar;
