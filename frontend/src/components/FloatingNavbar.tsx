import { Link, useLocation } from 'react-router-dom';
import useAuthStore from '../stores/useAuthStore';
import useThemeStore from '../stores/useThemeStore';
import { useTickets } from '../hooks/useTicketing';
import {
  Compass, Ticket, Wallet, Home, Sun, Moon,
  Building2, Store, Shield, LayoutDashboard, Calendar, DollarSign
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

  const isOrganizer = user?.role === 'ORGANIZER';

  const isActive = (path: string) => {
    if (isOrganizer) {
      const currentTab = new URLSearchParams(location.search).get('tab') || 'overview';
      if (path === '/organizer') return location.pathname === '/organizer' && (currentTab === 'overview' || !location.search);
      if (path.includes('tab=')) {
        const itemTab = new URLSearchParams(path.split('?')[1]).get('tab');
        return location.pathname === '/organizer' && currentTab === itemTab;
      }
      return location.pathname === path;
    }
    if (path === '/') return location.pathname === '/';
    return location.pathname.startsWith(path);
  };

  // Nav Items configured specifically based on role
  let navItems: Array<{
    label: string;
    shortLabel: string;
    path: string;
    icon: any;
    activeBg: string;
    badge?: number;
  }> = [];

  if (isOrganizer) {
    navItems = [
      {
        label: 'Dashboard',
        shortLabel: 'Overview',
        path: '/organizer',
        icon: LayoutDashboard,
        activeBg: 'bg-amber-500/15 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300',
      },
      {
        label: 'Kelola Event',
        shortLabel: 'Event',
        path: '/organizer?tab=events',
        icon: Calendar,
        activeBg: 'bg-orange-500/15 text-orange-700 dark:bg-orange-500/25 dark:text-orange-300',
      },
      {
        label: 'Tiket & Sesi',
        shortLabel: 'Tiket',
        path: '/organizer?tab=tickets',
        icon: Ticket,
        activeBg: 'bg-rose-500/15 text-rose-600 dark:bg-rose-500/25 dark:text-rose-300',
      },
      {
        label: 'Venue & Denah',
        shortLabel: 'Venue',
        path: '/organizer?tab=venues',
        icon: Building2,
        activeBg: 'bg-red-500/15 text-red-600 dark:bg-red-500/25 dark:text-red-300',
      },
      {
        label: 'Pencairan Dana',
        shortLabel: 'Payout',
        path: '/organizer?tab=payouts',
        icon: DollarSign,
        activeBg: 'bg-yellow-500/15 text-yellow-800 dark:bg-yellow-500/25 dark:text-yellow-300',
      },
    ];
  } else {
    navItems = [
      {
        label: 'Beranda',
        shortLabel: 'Beranda',
        path: '/',
        icon: Home,
        activeBg: 'bg-red-500/15 text-red-600 dark:bg-red-500/25 dark:text-red-300',
      },
      {
        label: 'Events',
        shortLabel: 'Event',
        path: '/events',
        icon: Compass,
        activeBg: 'bg-amber-500/15 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300',
      },
      {
        label: 'Tiket Saya',
        shortLabel: 'Tiket',
        path: isAuthenticated ? '/tickets' : '/login',
        icon: Ticket,
        activeBg: 'bg-rose-500/15 text-rose-600 dark:bg-rose-500/25 dark:text-rose-300',
        badge: isAuthenticated && activeTicketsCount > 0 ? activeTicketsCount : undefined,
      },
      {
        label: 'Dompet',
        shortLabel: 'Dompet',
        path: isAuthenticated ? '/wallet' : '/login',
        icon: Wallet,
        activeBg: 'bg-yellow-500/15 text-yellow-800 dark:bg-yellow-500/25 dark:text-yellow-300',
      },
    ];

    if (user?.role === 'VENDOR') {
      navItems.push({
        label: 'Vendor',
        shortLabel: 'POS',
        path: '/vendor',
        icon: Store,
        activeBg: 'bg-amber-600/15 text-amber-800 dark:bg-amber-600/25 dark:text-amber-300',
      });
    } else if (user?.role === 'GATE_STAFF' || user?.role === 'SUPER_ADMIN') {
      navItems.push({
        label: user.role === 'GATE_STAFF' ? 'Gate' : 'Admin',
        shortLabel: user.role === 'GATE_STAFF' ? 'Gate' : 'Admin',
        path: user.role === 'GATE_STAFF' ? '/gate' : '/admin',
        icon: Shield,
        activeBg: 'bg-red-600/15 text-red-700 dark:bg-red-600/25 dark:text-red-300',
      });
    }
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
                  ? `${item.activeBg} shadow-xs ring-1 ring-red-500/20 dark:ring-red-400/20 scale-[1.02] sm:scale-105`
                  : 'text-[#6a4833] hover:bg-red-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/10 dark:hover:text-[#fff8eb]'
              }`}
            >
              <div className="relative flex items-center justify-center shrink-0">
                <Icon className={`h-4 w-4 sm:h-4.5 sm:w-4.5 transition-transform duration-300 ${active ? 'scale-110' : ''}`} />
                {item.badge !== undefined && (
                  <span className="absolute -top-1.5 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-[9px] font-black text-white shadow-md animate-pulse">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className={`inline-block ${active ? 'font-black tracking-tight' : 'font-medium'}`}>
                <span className="sm:hidden">{item.shortLabel}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </span>

              {/* Active Popcorn Box Red-to-Cream glow underline dot */}
              {active && (
                <span className="absolute -bottom-0.5 sm:-bottom-1 left-1/2 h-0.5 sm:h-1 w-4 sm:w-5 -translate-x-1/2 rounded-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-400 shadow-xs" />
              )}
            </Link>
          );
        })}

        {/* Vertical Divider in warm beige */}
        <div className="mx-0.5 sm:mx-1 h-5 sm:h-6 w-px bg-[#ebdcc4] dark:bg-[#45141b] shrink-0" />

        {/* Theme Toggle Button (Light / Dark Mode Switcher) */}
        <button
          type="button"
          onClick={toggleTheme}
          title={theme === 'dark' ? 'Ganti ke Mode Terang (Light)' : 'Ganti ke Mode Gelap (Dark)'}
          aria-label="Toggle Theme"
          className="group relative flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center rounded-full bg-gradient-to-tr from-amber-400/20 via-yellow-500/15 to-red-500/15 text-[#5a3825] transition-all hover:bg-black/5 hover:scale-110 active:scale-95 dark:text-[#fef08a] dark:hover:bg-white/10 shrink-0"
        >
          {theme === 'dark' ? (
            <Moon className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 transition-transform duration-500 group-hover:-rotate-12 text-amber-300" />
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
