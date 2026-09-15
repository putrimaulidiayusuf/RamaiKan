import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import useFavoriteStore from '../../stores/useFavoriteStore';
import { useWallet } from '../../hooks/useCashless';
import { useMyActiveTickets } from '../../hooks/useTicketing';
import { useEvents } from '../../hooks/useEvents';
import { useOrganizers } from '../../hooks/useOrganizers';
import { formatCurrency } from '../../utils';
import {
  Ticket, Wallet, ArrowRight, ShieldCheck,
  Compass, PlusCircle, ArrowUpRight, Search,
  Phone, Mail, Calendar, MapPin,
  Building2, Store, Shield, Star, Heart
} from 'lucide-react';
import type { Ticket as TicketType } from '../../types';
import GlobalSearchModal from '../../components/GlobalSearchModal';
import VenueMapModal from '../../components/VenueMapModal';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat Pagi';
  if (hour < 15) return 'Selamat Siang';
  if (hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
};

export const HomePage = () => {
  const { isAuthenticated, user } = useAuthStore();
  const { favoriteIds, isFavorited, toggleFavorite } = useFavoriteStore();
  const { data: wallet } = useWallet({ enabled: isAuthenticated });
  const { data: ticketData } = useMyActiveTickets({ enabled: isAuthenticated });
  const { data: eventData } = useEvents({ limit: 4 });
  const { data: organizerData } = useOrganizers(1, 6);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isVenueModalOpen, setIsVenueModalOpen] = useState(false);

  const activeTickets = (ticketData?.data || []).filter(
    (t: TicketType) => t.status === 'UNUSED' || t.status === 'ISSUED'
  );

  const rawEvents = eventData?.data || [];
  // Event yang sudah berakhir (endAt sudah lewat) atau COMPLETED / CANCELLED tidak dimunculkan di beranda
  const events = rawEvents.filter((ev) => {
    const isEnded = (ev.endAt && new Date(ev.endAt).getTime() < Date.now()) || ev.status === 'COMPLETED' || ev.status === 'CANCELLED';
    return !isEnded;
  });
  const totalEventsCount = events.length;
  const organizers = organizerData?.data || [];

  return (
    <div className="space-y-10">
      {/* 1. VISITOR LOGGED IN: Dedicated Visitor Dashboard */}
      {isAuthenticated && user && user.role === 'VISITOR' ? (
        <div className="space-y-8 animate-fadeIn">
          {/* Popcorn Ribbon Profile Card */}
          <div className="glass-card-rainbow p-6 sm:p-8 overflow-hidden relative rounded-3xl border border-[#ebdcc4]/80 dark:border-[#45141b]/80 shadow-xl">
            <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-gradient-to-br from-amber-400/20 via-rose-500/15 to-transparent blur-2xl pointer-events-none" />
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              {/* User Avatar & Identity */}
              <div className="flex items-center space-x-4 sm:space-x-5">
                <div className="relative flex h-16 w-16 sm:h-20 sm:w-20 shrink-0 items-center justify-center rounded-3xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 text-2xl sm:text-3xl font-black text-white shadow-xl shadow-red-500/25 ring-4 ring-white/60 dark:ring-white/10">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'V'}
                  <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow ring-2 ring-white dark:ring-slate-900" title="Akun Terverifikasi">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-red-600 dark:text-amber-400">
                      {getGreeting()},
                    </span>
                    <span className="rounded-full bg-gradient-to-r from-amber-100 to-amber-200/80 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-950 dark:from-amber-950/90 dark:to-orange-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shadow-2xs">
                      👑 VIP VISITOR
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                    {user.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#7a5c48] dark:text-[#decbaa] pt-0.5">
                    <span className="flex items-center space-x-1 font-mono">
                      <Mail className="h-3.5 w-3.5 text-[#a88d7b]" />
                      <span>{user.email}</span>
                    </span>
                    {user.phone && (
                      <span className="flex items-center space-x-1 font-mono">
                        <Phone className="h-3.5 w-3.5 text-[#a88d7b]" />
                        <span>{user.phone}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick Actions in Profile */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsSearchOpen(true)}
                  className="flex w-full sm:w-60 md:w-72 items-center justify-between space-x-2 rounded-2xl border border-[#ebdcc4] bg-[#fffdf8]/90 px-4 py-2.5 text-xs sm:text-sm font-medium text-[#7a5c48] backdrop-blur-md shadow-xs transition hover:border-red-400 hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10]/90 dark:text-[#decbaa] dark:hover:bg-[#2d1218] active:scale-95"
                >
                  <div className="flex items-center space-x-2.5 truncate">
                    <Search className="h-4 w-4 text-red-600 dark:text-amber-400 shrink-0" />
                    <span className="truncate">Cari konser, artis, venue...</span>
                  </div>
                  <kbd className="hidden sm:inline-flex items-center rounded-lg border border-[#ebdcc4] bg-[#faf6ee] px-1.5 py-0.5 text-[10px] font-bold text-[#8c715e] dark:border-[#5a1c24] dark:bg-[#1a080b] dark:text-[#c4a993] shrink-0">
                    ⌘K
                  </kbd>
                </button>
                <Link
                  to="/events"
                  className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-red-500/25 transition hover:opacity-95 hover:scale-[1.02] active:scale-95"
                >
                  <Compass className="h-4 w-4" />
                  <span>Beli Tiket Konser</span>
                </Link>
                <Link
                  to="/tickets"
                  className="flex items-center space-x-2 rounded-2xl border border-[#ebdcc4] bg-[#fffdf8]/90 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#422006] backdrop-blur-md shadow-xs transition hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10]/90 dark:text-[#fef08a] dark:hover:bg-[#2d1218] active:scale-95"
                >
                  <Ticket className="h-4 w-4 text-rose-500" />
                  <span>Tiket Saya</span>
                </Link>
                <Link
                  to="/wishlist"
                  title={`Wishlist & Favorit Saya (${favoriteIds.length} tersimpan)`}
                  aria-label="Wishlist Acara"
                  className="relative flex h-10 w-10 sm:h-10 sm:w-10 items-center justify-center rounded-2xl border border-[#ebdcc4] bg-[#fffdf8]/90 text-rose-500 backdrop-blur-md shadow-xs transition hover:bg-rose-50 hover:border-rose-300 hover:text-rose-600 dark:border-[#45141b] dark:bg-[#200c10]/90 dark:text-rose-400 dark:hover:bg-[#2d1218] active:scale-95 shrink-0"
                >
                  <Heart className={`h-5 w-5 transition-transform hover:scale-110 ${favoriteIds.length > 0 ? 'fill-rose-500 text-rose-500' : 'text-rose-500'}`} />
                  {favoriteIds.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-rose-500 text-[9px] font-black text-white shadow-xs animate-pulse">
                      {favoriteIds.length}
                    </span>
                  )}
                </Link>
              </div>
            </div>
          </div>

          {/* Quick Stats Matrix */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Wallet Stat Card (Butter Gold / Caramel) */}
            <div className="glass-card rounded-3xl p-6 relative overflow-hidden group border border-amber-200/80 dark:border-amber-900/60 hover:-translate-y-1.5 hover:shadow-2xl transition-all duration-300 bg-gradient-to-b from-amber-50/40 to-transparent dark:from-amber-950/20">
              <div className="absolute right-0 top-0 -mr-6 -mt-6 h-28 w-28 rounded-full bg-amber-400/10 blur-xl pointer-events-none group-hover:scale-125 transition-transform" />
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-white shadow-md shadow-amber-500/20 group-hover:scale-110 transition-transform">
                  <Wallet className="h-6 w-6" />
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 text-[9px] font-black text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                    Midtrans Snap
                  </span>
                  <Link
                    to="/wallet"
                    className="flex items-center space-x-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 text-xs font-black text-white shadow-xs transition hover:opacity-90 active:scale-95"
                  >
                    <PlusCircle className="h-3.5 w-3.5" />
                    <span>Top-Up</span>
                  </Link>
                </div>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                  Saldo Dompet Cashless
                </p>
                <p className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {wallet ? formatCurrency(wallet.balance) : 'Rp 0'}
                </p>
                <p className="text-[11px] text-[#8c715e] dark:text-[#c4a993]">
                  Bisa langsung dipakai di semua tenant makanan & minuman arena festival.
                </p>
              </div>
            </div>

            {/* Active Tickets Stat Card (Crimson Popcorn Red) */}
            <div className="glass-card rounded-3xl p-6 relative overflow-hidden group border border-rose-200/80 dark:border-rose-900/60 hover:-translate-y-1.5 hover:shadow-2xl transition-all duration-300 bg-gradient-to-b from-rose-50/40 to-transparent dark:from-rose-950/20">
              <div className="absolute right-0 top-0 -mr-6 -mt-6 h-28 w-28 rounded-full bg-rose-500/10 blur-xl pointer-events-none group-hover:scale-125 transition-transform" />
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 to-rose-500 text-white shadow-md shadow-red-500/20 group-hover:scale-110 transition-transform">
                  <Ticket className="h-6 w-6" />
                </div>
                <Link
                  to="/tickets"
                  className="flex items-center space-x-1 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-3 py-1.5 text-xs font-black text-white shadow-xs transition hover:opacity-90 active:scale-95"
                >
                  <span>Buka QR Gate</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                  Tiket Aktif Siap Masuk
                </p>
                <div className="flex items-baseline space-x-2">
                  <p className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                    {activeTickets.length}
                  </p>
                  <span className="text-xs font-bold text-[#8c715e] dark:text-[#c4a993]">Tiket Terbit</span>
                  {activeTickets.length > 0 && (
                    <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                  )}
                </div>
                <p className="text-[11px] text-[#8c715e] dark:text-[#c4a993]">
                  {activeTickets.length > 0
                    ? 'Tiket siap discan di pintu masuk (gate) dengan dynamic QR aman.'
                    : 'Belum ada tiket aktif. Pesan tiket konser impian Anda sekarang!'}
                </p>
              </div>
            </div>

            {/* Event Exploration Stat Card (Sunset Coral / Amber) */}
            <div className="glass-card rounded-3xl p-6 relative overflow-hidden group sm:col-span-2 lg:col-span-1 border border-orange-200/80 dark:border-orange-900/60 hover:-translate-y-1.5 hover:shadow-2xl transition-all duration-300 bg-gradient-to-b from-orange-50/40 to-transparent dark:from-orange-950/20">
              <div className="absolute right-0 top-0 -mr-6 -mt-6 h-28 w-28 rounded-full bg-orange-500/10 blur-xl pointer-events-none group-hover:scale-125 transition-transform" />
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-rose-500 text-white shadow-md shadow-orange-500/20 group-hover:scale-110 transition-transform">
                  <Compass className="h-6 w-6" />
                </div>
                <Link
                  to="/events"
                  className="flex items-center space-x-1 rounded-xl bg-[#fffdf8] dark:bg-[#200c10] border border-[#ebdcc4] dark:border-[#45141b] px-3 py-1.5 text-xs font-bold text-rose-600 dark:text-amber-400 shadow-2xs transition hover:bg-rose-50 dark:hover:bg-[#2d1218] active:scale-95"
                >
                  <span>Semua Event</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                  Katalog Konser & Acara
                </p>
                <p className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {totalEventsCount} <span className="text-xs font-bold text-[#8c715e] dark:text-[#c4a993]">Event Tersedia</span>
                </p>
                <p className="text-[11px] text-[#8c715e] dark:text-[#c4a993]">
                  Pilih denah kursi interaktif (numbered seats) atau festival standing area.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Action Dock Buttons */}
          <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-4 border border-[#ebdcc4]/80 dark:border-[#45141b]/80 shadow-md">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fef08a] flex items-center space-x-2">
                <span>🍿 Pusat Akses Cepat Festival</span>
              </h3>
              <span className="text-[11px] font-bold text-[#8c715e] dark:text-[#c4a993]">Pintasan Utama</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              <Link
                to="/events"
                className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-[#fffdf8] to-[#faf6ee] dark:from-[#200c10]/80 dark:to-[#1a080b]/90 border border-[#ebdcc4]/80 dark:border-[#45141b]/80 text-center transition hover:-translate-y-1 hover:shadow-lg hover:border-red-400 group cursor-pointer"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 mb-2 group-hover:scale-110 transition-transform">
                  <span className="text-2xl">🎪</span>
                </div>
                <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Katalog Acara</span>
                <span className="text-[10px] text-[#8c715e] dark:text-[#c4a993] mt-0.5">Beli tiket resmi</span>
              </Link>

              <Link
                to="/tickets"
                className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-[#fffdf8] to-[#faf6ee] dark:from-[#200c10]/80 dark:to-[#1a080b]/90 border border-[#ebdcc4]/80 dark:border-[#45141b]/80 text-center transition hover:-translate-y-1 hover:shadow-lg hover:border-red-400 group cursor-pointer"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 mb-2 group-hover:scale-110 transition-transform">
                  <span className="text-2xl">🎟️</span>
                </div>
                <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Tiket Saya</span>
                <span className="text-[10px] text-[#8c715e] dark:text-[#c4a993] mt-0.5">QR scanner gate</span>
              </Link>

              <Link
                to="/wallet"
                className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-[#fffdf8] to-[#faf6ee] dark:from-[#200c10]/80 dark:to-[#1a080b]/90 border border-[#ebdcc4]/80 dark:border-[#45141b]/80 text-center transition hover:-translate-y-1 hover:shadow-lg hover:border-red-400 group cursor-pointer"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 mb-2 group-hover:scale-110 transition-transform">
                  <span className="text-2xl">💳</span>
                </div>
                <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Dompet Digital</span>
                <span className="text-[10px] text-[#8c715e] dark:text-[#c4a993] mt-0.5">Top-up & saldo</span>
              </Link>

              <button
                type="button"
                onClick={() => setIsVenueModalOpen(true)}
                className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-[#fffdf8] to-[#faf6ee] dark:from-[#200c10]/80 dark:to-[#1a080b]/90 border border-[#ebdcc4]/80 dark:border-[#45141b]/80 text-center transition hover:-translate-y-1 hover:shadow-lg hover:border-red-400 group cursor-pointer"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300 mb-2 group-hover:scale-110 transition-transform">
                  <span className="text-2xl">📍</span>
                </div>
                <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Denah Venue</span>
                <span className="text-[10px] text-[#8c715e] dark:text-[#c4a993] mt-0.5">Peta & titik gerbang</span>
              </button>
            </div>
          </div>
        </div>
      ) : isAuthenticated && user && user.role !== 'VISITOR' ? (
        /* 2. NON-VISITOR ROLES (Organizer, Vendor, Staff, Admin) */
        <div className="space-y-6">
          <div className="glass-card-rainbow p-8 rounded-3xl space-y-4">
            <div className="flex items-center space-x-3">
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-black text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                PORTAL OPERASIONAL {user.role}
              </span>
            </div>
            <h1 className="text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
              Selamat Datang, {user.name}
            </h1>
            <p className="text-sm text-[#7a5c48] dark:text-[#decbaa] max-w-xl">
              Anda saat ini masuk dengan akun operasional platform <strong>{user.role}</strong>. Silakan akses dashboard khusus role Anda di bawah ini:
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              {user.role === 'ORGANIZER' && (
                <Link
                  to="/organizer"
                  className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-amber-600/30 hover:opacity-95"
                >
                  <Building2 className="h-5 w-5" />
                  <span>Buka Dashboard Organizer →</span>
                </Link>
              )}
              {user.role === 'VENDOR' && (
                <Link
                  to="/vendor"
                  className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-700 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-orange-600/30 hover:opacity-95"
                >
                  <Store className="h-5 w-5" />
                  <span>Buka Dashboard Vendor POS →</span>
                </Link>
              )}
              {user.role === 'GATE_STAFF' && (
                <Link
                  to="/gate"
                  className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-rose-600 to-red-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-rose-600/30 hover:opacity-95"
                >
                  <Shield className="h-5 w-5" />
                  <span>Buka Scanner Gate Staff →</span>
                </Link>
              )}
              {user.role === 'SUPER_ADMIN' && (
                <Link
                  to="/admin"
                  className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-700 to-red-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-red-700/30 hover:opacity-95"
                >
                  <Shield className="h-5 w-5" />
                  <span>Buka Super Admin Console →</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* 3. GUEST / PUBLIC HERO: Popcorn Bucket Red & Cream Gradient */
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 p-8 text-white shadow-2xl md:p-12 border border-red-500/20 dark:from-red-950 dark:via-red-900 dark:to-amber-950">
          <div className="absolute -right-12 -top-12 h-80 w-80 rounded-full bg-amber-300/20 blur-3xl pointer-events-none" />
          <div className="absolute left-1/3 -bottom-16 h-64 w-64 rounded-full bg-rose-400/20 blur-2xl pointer-events-none" />
          
          <div className="relative z-10 max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center space-x-1.5 rounded-full bg-white/20 px-4 py-1 text-xs font-black uppercase tracking-wider backdrop-blur-md text-[#fffef0] shadow-2xs">
                <span>🍿</span>
                <span>RamaiKan Event Ticketing & Cashless SaaS</span>
              </span>
              <span className="inline-flex items-center space-x-1 rounded-full bg-emerald-500/30 border border-emerald-300/40 px-3 py-1 text-[11px] font-bold text-emerald-100 backdrop-blur-md">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                <span>100% Tiket Resmi</span>
              </span>
            </div>

            <h1 className="text-4xl font-black tracking-tight sm:text-5xl md:text-6xl leading-[1.1] text-white">
              Nikmati Euforia Konser & Festival Terbaik
            </h1>
            <p className="text-base text-red-50 sm:text-lg leading-relaxed opacity-95 max-w-2xl">
              Platform all-in-one konser Indonesia: reservasi nomor kursi interaktif, validasi tiket QR dynamic anti-calo, dan transaksi kuliner cashless instan.
            </p>

            {/* Feature Highlight Pills */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <span className="rounded-xl bg-black/20 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-white/90 border border-white/10">
                ✨ Tanpa Biaya Tersembunyi
              </span>
              <span className="rounded-xl bg-black/20 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-white/90 border border-white/10">
                💺 Denah Kursi Interaktif
              </span>
              <span className="rounded-xl bg-black/20 backdrop-blur-md px-3 py-1.5 text-xs font-semibold text-white/90 border border-white/10">
                💳 Top-Up Midtrans Instant
              </span>
            </div>

            <div className="flex flex-wrap gap-3 pt-3">
              <button
                type="button"
                onClick={() => setIsSearchOpen(true)}
                className="flex items-center space-x-2.5 rounded-2xl bg-white/20 border border-white/40 px-5 py-3.5 text-sm font-black text-white shadow-xl transition-all hover:bg-white/30 hover:scale-[1.02] active:scale-95 backdrop-blur-md cursor-pointer"
              >
                <Search className="h-4 w-4 text-amber-300" />
                <span>Cari Konser & Festival...</span>
                <kbd className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">⌘K</kbd>
              </button>
              <Link
                to="/events"
                className="flex items-center space-x-2 rounded-2xl bg-white px-6 py-3.5 text-sm font-black text-red-700 shadow-xl transition-all hover:bg-[#fffbf0] hover:scale-[1.02] active:scale-95"
              >
                <Compass className="h-4 w-4 text-red-600" />
                <span>Jelajahi Event</span>
                <ArrowRight className="h-4 w-4 text-red-600" />
              </Link>
              <Link
                to="/login"
                className="flex items-center space-x-2 rounded-2xl border border-white/40 bg-white/10 px-6 py-3.5 text-sm font-bold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95"
              >
                <span>Masuk Akun</span>
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Browse Penyelenggara Acara Resmi (Organizer Directory Showcase) */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight flex items-center space-x-2">
              <Building2 className="h-6 w-6 text-red-600 dark:text-amber-400" />
              <span>🎪 Penyelenggara & Promotor Resmi</span>
            </h2>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
              Jelajahi akun promotor terpercaya, reputasi rating ulasan pengunjung, dan daftar konser mereka.
            </p>
          </div>
        </div>

        {organizers.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center space-y-2">
            <Building2 className="mx-auto h-8 w-8 text-[#a88d7b]" />
            <p className="text-sm font-bold text-[#422006] dark:text-[#decbaa]">Belum Ada Penyelenggara</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {organizers.map(({ organizer, averageRating, totalRatings, totalEvents }) => (
              <Link
                key={organizer.id}
                to={`/organizers/${organizer.id}`}
                className="glass-card rounded-3xl p-5 flex flex-col justify-between space-y-4 group transition-all duration-300 hover:scale-[1.02] border border-[#ebdcc4]/80 dark:border-[#381015]/80"
              >
                <div className="space-y-3">
                  {/* Top: Logo & Verified Badge */}
                  <div className="flex items-center space-x-3.5">
                    <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 text-xl font-black text-white shadow-md overflow-hidden shrink-0">
                      {organizer.logoUrl ? (
                        <img src={organizer.logoUrl} alt={organizer.companyName} className="h-full w-full object-cover" />
                      ) : (
                        <span>{organizer.companyName.charAt(0)}</span>
                      )}
                      <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-white ring-1 ring-white">
                        <ShieldCheck className="h-2.5 w-2.5" />
                      </span>
                    </div>

                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center space-x-1.5">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9px] font-black uppercase text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                          PROMOTOR
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          ✓ Terverifikasi
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate group-hover:text-red-600 dark:group-hover:text-amber-400 transition-colors">
                        {organizer.companyName}
                      </h3>
                    </div>
                  </div>

                  {/* Bio */}
                  {organizer.description && (
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] line-clamp-2">
                      {organizer.description}
                    </p>
                  )}
                </div>

                {/* Bottom: Rating & Event Count */}
                <div className="pt-3 border-t border-[#f0e4cf] dark:border-[#381015]/80 flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 bg-[#fef9c3] dark:bg-amber-950/60 px-2.5 py-1 rounded-xl border border-[#fef08a] dark:border-amber-900/60">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    <span className="text-xs font-black text-[#422006] dark:text-[#fff8eb]">
                      {averageRating > 0 ? averageRating.toFixed(1) : '5.0'}
                    </span>
                    <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                      ({totalRatings} ulasan)
                    </span>
                  </div>

                  <span className="flex items-center space-x-1 text-xs font-bold text-red-600 dark:text-amber-400 group-hover:translate-x-1 transition-transform">
                    <span>{totalEvents} Event</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Events Showcase Grid */}
      <section className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight flex items-center space-x-2">
              <span>🍿 Acara Konser & Festival Populer</span>
            </h2>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
              Pilihan event konser musik dan festival terpopuler di RamaiKan
            </p>
          </div>

          <Link
            to="/events"
            className="flex items-center space-x-1 text-xs sm:text-sm font-bold text-red-600 hover:underline dark:text-amber-400"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center space-y-3">
            <span className="text-4xl">🎪</span>
            <p className="text-base font-bold text-[#422006] dark:text-[#decbaa]">Belum Ada Event Tersedia</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <Link
                key={event.id}
                to={`/events/${event.id}`}
                className="glass-card rounded-3xl overflow-hidden flex flex-col group border border-[#ebdcc4]/80 dark:border-[#381015]/80"
              >
                {/* Event Banner */}
                <div className="relative h-48 bg-gradient-to-tr from-red-950 via-rose-900 to-amber-950 overflow-hidden">
                  {event.bannerUrl ? (
                    <img
                      src={event.bannerUrl}
                      alt={event.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-5xl opacity-40">
                      🎪
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  {/* Top Bar: Heart Toggle & Status Badge */}
                  <div className="absolute top-3 inset-x-3 flex items-center justify-between z-10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleFavorite(event.id, isAuthenticated);
                      }}
                      title={isFavorited(event.id) ? 'Hapus dari Wishlist / Favorit' : 'Simpan ke Wishlist / Favorit'}
                      className={`flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-md shadow-md transition-all duration-200 ${
                        isFavorited(event.id)
                          ? 'bg-rose-600 text-white scale-105 shadow-rose-600/40'
                          : 'bg-black/40 text-white hover:bg-rose-600 hover:text-white'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isFavorited(event.id) ? 'fill-white' : ''}`} />
                    </button>

                    <span className="rounded-full bg-black/45 backdrop-blur-md px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white border border-white/20">
                      {event.status}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="font-black text-lg line-clamp-1 group-hover:text-amber-300 transition-colors">
                      {event.title}
                    </h3>
                  </div>
                </div>

                {/* Event Body Info */}
                <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
                  <div className="space-y-2 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4 text-red-500 shrink-0" />
                      <span>{new Date(event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                    {event.venue && (
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-4 w-4 text-amber-500 shrink-0" />
                        <span className="line-clamp-1">{event.venue.name}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#f0e4cf] dark:border-[#381015]/80 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-[#8c715e] dark:text-[#c4a993] block">Kategori Pilihan</span>
                      <span className="text-xs font-black text-red-600 dark:text-amber-400">VIP Skybox / Seated / Festival</span>
                    </div>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-600 group-hover:bg-red-600 group-hover:text-white transition-colors dark:bg-red-950 dark:text-red-400">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Global Search Omnibox Modal */}
      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      {/* Interactive Venue & Stage Layout Modal */}
      <VenueMapModal isOpen={isVenueModalOpen} onClose={() => setIsVenueModalOpen(false)} />
    </div>
  );
};

export default HomePage;
