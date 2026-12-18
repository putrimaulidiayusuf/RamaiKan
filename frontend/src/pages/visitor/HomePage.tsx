import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import useFavoriteStore from '../../stores/useFavoriteStore';
import { useMyActiveTickets } from '../../hooks/useTicketing';
import { useEvents } from '../../hooks/useEvents';
import { useOrganizers } from '../../hooks/useOrganizers';
import {
  Ticket, Wallet, ArrowRight, ShieldCheck,
  Compass, ArrowUpRight, Search,
  Phone, Mail, Calendar, MapPin,
  Building2, Store, Shield, Star, Heart,
  Zap, QrCode, CreditCard, Users,
  CheckCircle2, Clock, Sparkles, TrendingUp,
  Globe, Lock, Headphones, ChevronRight
} from 'lucide-react';
import type { Ticket as TicketType } from '../../types';
import GlobalSearchModal from '../../components/GlobalSearchModal';
import VenueMapModal from '../../components/VenueMapModal';
import FloatingTicket3D from '../../components/visitor/FloatingTicket3D';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat Pagi';
  if (hour < 15) return 'Selamat Siang';
  if (hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
};

/* ───────── Animated Counter Hook ───────── */
const useCountUp = (end: number, duration = 2000) => {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const counted = useRef(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !counted.current) {
          counted.current = true;
          const startTime = performance.now();
          const animate = (now: number) => {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setCount(Math.floor(eased * end));
            if (progress < 1) requestAnimationFrame(animate);
          };
          requestAnimationFrame(animate);
        }
      },
      { threshold: 0.3 }
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [end, duration]);

  return { count, ref };
};

/* ───────── Feature Card Data ───────── */
const FEATURES = [
  {
    icon: QrCode,
    title: 'Dynamic QR Anti-Calo',
    description: 'Setiap tiket punya QR code unik yang berubah setiap 30 detik. Mustahil dipalsukan, mustahil dijual ulang.',
    color: 'from-red-500 to-rose-600',
    bgLight: 'bg-red-50',
    bgDark: 'dark:bg-red-950/40',
    textColor: 'text-red-600 dark:text-red-400',
  },
  {
    icon: CreditCard,
    title: 'Cashless Instan',
    description: 'Top-up saldo sekali, belanja makanan & minuman di semua tenant festival tanpa antri kasir.',
    color: 'from-amber-500 to-orange-600',
    bgLight: 'bg-amber-50',
    bgDark: 'dark:bg-amber-950/40',
    textColor: 'text-amber-600 dark:text-amber-400',
  },
  {
    icon: Users,
    title: 'War Ticket Fair Queue',
    description: 'Sistem antrian real-time berbasis latensi jaringan. Siapa koneksi tercepat, dia yang masuk duluan.',
    color: 'from-violet-500 to-purple-600',
    bgLight: 'bg-violet-50',
    bgDark: 'dark:bg-violet-950/40',
    textColor: 'text-violet-600 dark:text-violet-400',
  },
  {
    icon: MapPin,
    title: 'Denah Kursi Interaktif',
    description: 'Pilih nomor kursi favorit langsung dari peta venue 3D. Numbered seats atau standing area.',
    color: 'from-emerald-500 to-teal-600',
    bgLight: 'bg-emerald-50',
    bgDark: 'dark:bg-emerald-950/40',
    textColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    icon: Lock,
    title: 'Pembayaran Aman',
    description: 'Terintegrasi Midtrans Snap untuk semua metode: QRIS, Transfer Bank, E-Wallet, dan Kartu Kredit.',
    color: 'from-blue-500 to-indigo-600',
    bgLight: 'bg-blue-50',
    bgDark: 'dark:bg-blue-950/40',
    textColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    icon: TrendingUp,
    title: 'Dashboard Organizer',
    description: 'Pantau penjualan real-time, kelola staff gate, atur kategori tiket, dan tarik revenue instan.',
    color: 'from-rose-500 to-pink-600',
    bgLight: 'bg-rose-50',
    bgDark: 'dark:bg-rose-950/40',
    textColor: 'text-rose-600 dark:text-rose-400',
  },
];

/* ───────── How It Works Steps ───────── */
const STEPS = [
  { step: '01', title: 'Jelajahi Event', desc: 'Temukan konser dan festival impian dari katalog lengkap kami.', icon: Compass },
  { step: '02', title: 'Pilih & Bayar', desc: 'Pilih kategori kursi, masuk antrian fair, bayar dalam 3 menit.', icon: CreditCard },
  { step: '03', title: 'Scan & Masuk', desc: 'Tunjukkan Dynamic QR di ponsel, scan di gate, dan nikmati konser!', icon: QrCode },
];

export const HomePage = () => {
  const { isAuthenticated, user } = useAuthStore();
  const { favoriteIds, isFavorited, toggleFavorite } = useFavoriteStore();
  const { data: ticketData } = useMyActiveTickets({ enabled: isAuthenticated });
  const { data: eventData } = useEvents({ limit: 4 });
  const { data: organizerData } = useOrganizers(1, 6);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isVenueModalOpen, setIsVenueModalOpen] = useState(false);

  const activeTickets = (ticketData?.data || []).filter(
    (t: TicketType) => t.status === 'UNUSED' || t.status === 'ISSUED'
  );

  const rawEvents = eventData?.data || [];
  const events = rawEvents.filter((ev) => {
    const isEnded = (ev.endAt && new Date(ev.endAt).getTime() < Date.now()) || ev.status === 'COMPLETED' || ev.status === 'CANCELLED';
    return !isEnded;
  });
  const totalEventsCount = events.length;
  const organizers = organizerData?.data || [];

  // Counter hooks for stats section
  const eventsCounter = useCountUp(500);
  const visitorsCounter = useCountUp(25000);
  const organizersCounter = useCountUp(120);

  return (
    <div className="space-y-10">
      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* 1. VISITOR LOGGED IN: Dedicated Visitor Dashboard                  */}
      {/* ═══════════════════════════════════════════════════════════════════ */}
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
            {/* Wallet Stat Card — Coming Soon */}
            <div className="glass-card rounded-3xl p-6 relative overflow-hidden group border border-amber-200/80 dark:border-amber-900/60 hover:-translate-y-1.5 hover:shadow-2xl transition-all duration-300 bg-gradient-to-b from-amber-50/40 to-transparent dark:from-amber-950/20">
              <div className="absolute right-0 top-0 -mr-6 -mt-6 h-28 w-28 rounded-full bg-amber-400/10 blur-xl pointer-events-none group-hover:scale-125 transition-transform" />
              <div className="flex items-center justify-between">
                <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-white shadow-md shadow-amber-500/20 group-hover:scale-110 transition-transform">
                  <Wallet className="h-6 w-6" />
                </div>
                <div className="flex items-center space-x-1.5">
                  <span className="rounded-full bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 text-[9px] font-black text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                    🔒 Segera Hadir
                  </span>
                  <Link
                    to="/wallet"
                    className="flex items-center space-x-1 rounded-xl bg-gradient-to-r from-stone-600 to-stone-700 px-3 py-1.5 text-xs font-black text-white shadow-xs transition hover:opacity-90 active:scale-95"
                  >
                    <span>Detail</span>
                  </Link>
                </div>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                  Dompet Digital & Saldo
                </p>
                <p className="text-lg sm:text-xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight flex items-center gap-2">
                  <span>Dalam Pengembangan</span>
                </p>
                <p className="text-[11px] text-[#8c715e] dark:text-[#c4a993]">
                  Pembayaran tiket & F&B saat ini resmi menggunakan Midtrans Payment Gateway.
                </p>
              </div>
            </div>

            {/* Active Tickets Stat Card */}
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

            {/* Event Exploration Stat Card */}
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
                className="flex flex-col items-center justify-center p-4 sm:p-5 rounded-2xl bg-gradient-to-b from-[#fffdf8] to-[#faf6ee] dark:from-[#200c10]/80 dark:to-[#1a080b]/90 border border-[#ebdcc4]/80 dark:border-[#45141b]/80 text-center transition hover:-translate-y-1 hover:shadow-lg hover:border-amber-400 group cursor-pointer"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 mb-2 group-hover:scale-110 transition-transform">
                  <span className="text-2xl">🔒</span>
                </div>
                <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Dompet Digital</span>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold mt-0.5">Segera Hadir</span>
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
        /* ═══════════════════════════════════════════════════════════════ */
        /* 2. NON-VISITOR ROLES (Organizer, Vendor, Staff, Admin)        */
        /* ═══════════════════════════════════════════════════════════════ */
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
        /* ═══════════════════════════════════════════════════════════════════ */
        /* 3. GUEST / PUBLIC: Premium Landing Page                           */
        /* ═══════════════════════════════════════════════════════════════════ */
        <div className="space-y-20 sm:space-y-28 -mt-2">

          {/* ━━━━━━━━━━━━━━━ HERO SECTION ━━━━━━━━━━━━━━━ */}
          <section className="relative overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-br from-red-700 via-rose-600 to-amber-500 dark:from-red-950 dark:via-rose-900 dark:to-amber-950 shadow-2xl border border-red-500/20">
            {/* Mesh Overlay */}
            <div className="absolute inset-0 hero-mesh opacity-60 pointer-events-none" />
            {/* Animated Decorative Blobs */}
            <div className="absolute -right-20 -top-20 h-[420px] w-[420px] rounded-full bg-amber-300/25 blur-3xl animate-blob-1 pointer-events-none" />
            <div className="absolute -left-16 bottom-0 h-[380px] w-[380px] rounded-full bg-rose-400/20 blur-3xl animate-blob-2 pointer-events-none" />
            <div className="absolute right-1/4 bottom-1/4 h-[220px] w-[220px] rounded-full bg-yellow-300/15 blur-2xl animate-blob-3 pointer-events-none" />

            {/* Grid Pattern Overlay */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:36px_36px] pointer-events-none" />

            {/* Content 2-Column Responsive Grid */}
            <div className="relative z-10 w-full px-5 sm:px-8 lg:px-12 py-10 sm:py-14 lg:py-16">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                
                {/* Left Column: Hero Headline & Action Controls */}
                <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
                  {/* Eyebrow Badges */}
                  <div className="animate-fadeInDown flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                    <span className="inline-flex items-center space-x-2 rounded-full bg-white/20 px-3.5 sm:px-4 py-1.5 text-[11px] sm:text-xs font-black uppercase tracking-wider backdrop-blur-md text-white shadow-md border border-white/25">
                      <Sparkles className="h-3.5 w-3.5 text-amber-300 animate-spin" style={{ animationDuration: '6s' }} />
                      <span>Platform Ticketing #1 Indonesia</span>
                    </span>
                    <span className="inline-flex items-center space-x-1.5 rounded-full bg-emerald-500/30 border border-emerald-300/40 px-3 py-1.5 text-[10px] sm:text-[11px] font-bold text-emerald-100 backdrop-blur-md">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                      <span>100% Tiket Resmi & Anti-Calo</span>
                    </span>
                  </div>

                  {/* Main Headline */}
                  <h1 className="animate-fadeInUp text-3xl sm:text-5xl lg:text-6xl xl:text-7xl font-black tracking-tight leading-[1.08] text-white drop-shadow-md">
                    Rasakan Euforia<br />
                    <span className="hero-gradient-text">Konser Impian</span>
                  </h1>

                  {/* Subtitle */}
                  <p className="animate-fadeInUp delay-200 text-sm sm:text-base lg:text-lg text-white/90 leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
                    Ekosistem konser & festival musik Indonesia terpadu. Reservasi denah kursi interaktif, validasi QR dinamis berganti otomatis, antrean war ticket fair 3 menit, serta dompet digital cashless di arena.
                  </p>

                  {/* Feature Highlights Pills */}
                  <div className="animate-fadeInUp delay-300 flex flex-wrap justify-center lg:justify-start gap-2">
                    {[
                      { icon: '✨', text: 'Tanpa Biaya Tersembunyi' },
                      { icon: '💺', text: 'Denah Kursi 3D' },
                      { icon: '⚡', text: 'War Ticket Fair 3 Menit' },
                      { icon: '💳', text: 'Midtrans Instant Pay' },
                    ].map((pill) => (
                      <span
                        key={pill.text}
                        className="rounded-xl bg-black/20 hover:bg-black/30 backdrop-blur-md px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-white/90 border border-white/15 flex items-center space-x-1.5 transition-colors cursor-default"
                      >
                        <span>{pill.icon}</span>
                        <span>{pill.text}</span>
                      </span>
                    ))}
                  </div>

                  {/* Action Buttons */}
                  <div className="animate-fadeInUp delay-400 flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsSearchOpen(true)}
                      className="group flex items-center justify-center space-x-2.5 rounded-2xl bg-white/20 border border-white/35 px-5 sm:px-6 py-3.5 text-xs sm:text-sm font-bold text-white shadow-xl transition-all hover:bg-white/30 hover:scale-[1.02] active:scale-95 backdrop-blur-md cursor-pointer"
                    >
                      <Search className="h-4 w-4 text-amber-300 group-hover:rotate-12 transition-transform" />
                      <span>Cari Konser & Festival</span>
                      <kbd className="hidden sm:inline-flex rounded-lg bg-white/20 px-2 py-0.5 text-[10px] font-bold text-white/80">⌘K</kbd>
                    </button>

                    <Link
                      to="/events"
                      className="group flex items-center justify-center space-x-2 rounded-2xl bg-white px-6 sm:px-8 py-3.5 text-xs sm:text-sm font-black text-red-700 shadow-xl shadow-black/15 transition-all hover:bg-amber-50 hover:scale-[1.02] active:scale-95"
                    >
                      <Compass className="h-4 w-4 text-red-600 group-hover:rotate-45 transition-transform" />
                      <span>Jelajahi Event</span>
                      <ArrowRight className="h-4 w-4 text-red-600 group-hover:translate-x-1 transition-transform" />
                    </Link>

                    <Link
                      to="/login"
                      className="flex items-center justify-center space-x-1.5 rounded-2xl border-2 border-white/30 bg-black/10 px-5 sm:px-6 py-3.5 text-xs sm:text-sm font-bold text-white backdrop-blur-md transition-all hover:bg-white/15 hover:border-white/50 active:scale-95"
                    >
                      <span>Masuk Akun</span>
                      <ChevronRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>

                {/* Right Column: 3D Holographic Interactive Ticket */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center w-full">
                  <FloatingTicket3D />
                  <div className="text-center mt-2 text-[11px] text-white/70 font-mono flex items-center justify-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping" />
                    Gerakkan kursor / sentuh tiket untuk rotasi 3D interaktif
                  </div>
                </div>

              </div>
            </div>
          </section>

          {/* ━━━━━━━━━━━━━━━ TRUST MARQUEE BAR ━━━━━━━━━━━━━━━ */}
          <section className="animate-fadeInUp delay-500">
            <div className="text-center mb-6">
              <p className="text-xs font-bold uppercase tracking-widest text-[#8c715e] dark:text-[#c4a993]">
                Dipercaya oleh ribuan penggemar konser di seluruh Indonesia
              </p>
            </div>
            <div className="marquee-container overflow-hidden rounded-2xl border border-[#ebdcc4]/60 dark:border-[#381015]/60 bg-[#fffdf8]/50 dark:bg-[#1a0a0d]/50 py-5">
              <div className="animate-marquee flex items-center space-x-12 whitespace-nowrap">
                {['🎤 Jakarta Music Fest', '🎸 Bandung Rock Arena', '🎵 Bali Sound Festival', '🎪 Surabaya Concert Hall', '🎶 Yogya Indie Fest', '🎻 Semarang Jazz Night', '🎤 Jakarta Music Fest', '🎸 Bandung Rock Arena', '🎵 Bali Sound Festival', '🎪 Surabaya Concert Hall', '🎶 Yogya Indie Fest', '🎻 Semarang Jazz Night'].map((name, i) => (
                  <span key={i} className="text-sm font-bold text-[#7a5c48]/70 dark:text-[#decbaa]/60 flex items-center space-x-2">
                    <span>{name}</span>
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* ━━━━━━━━━━━━━━━ FEATURES GRID ━━━━━━━━━━━━━━━ */}
          <section className="space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-4">
              <span className="inline-flex items-center space-x-2 rounded-full bg-red-100 dark:bg-red-950/60 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60">
                <Zap className="h-3.5 w-3.5" />
                <span>Fitur Unggulan</span>
              </span>
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight leading-tight">
                Semua yang Kamu Butuhkan{' '}
                <span className="rainbow-text">dalam Satu Platform</span>
              </h2>
              <p className="text-sm sm:text-base text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                Dari pemesanan tiket hingga masuk venue, RamaiKan menghadirkan pengalaman konser digital yang seamless dan aman.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className={`landing-feature-card glass-card rounded-3xl p-7 space-y-4 border border-[#ebdcc4]/80 dark:border-[#381015]/80 animate-slideInScale`}
                    style={{ animationDelay: `${idx * 100}ms` }}
                  >
                    <div className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr ${feature.color} text-white shadow-lg`}>
                      <Icon className="h-7 w-7" />
                    </div>
                    <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                      {feature.description}
                    </p>
                    <div className={`flex items-center space-x-1.5 text-xs font-bold ${feature.textColor} pt-1`}>
                      <span>Pelajari lebih lanjut</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ━━━━━━━━━━━━━━━ HOW IT WORKS ━━━━━━━━━━━━━━━ */}
          <section className="space-y-10">
            <div className="text-center max-w-2xl mx-auto space-y-4">
              <span className="inline-flex items-center space-x-2 rounded-full bg-amber-100 dark:bg-amber-950/60 px-4 py-1.5 text-xs font-black uppercase tracking-wider text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-900/60">
                <Clock className="h-3.5 w-3.5" />
                <span>Cara Kerja</span>
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                3 Langkah Menuju Konser Impian
              </h2>
            </div>

            <div className="grid gap-6 sm:gap-8 md:grid-cols-3">
              {STEPS.map((step, idx) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.step}
                    className="relative group animate-fadeInUp"
                    style={{ animationDelay: `${idx * 150}ms` }}
                  >
                    {/* Connector Line (hidden on last) */}
                    {idx < STEPS.length - 1 && (
                      <div className="absolute top-14 left-1/2 w-full h-px bg-gradient-to-r from-red-300/50 to-amber-300/50 dark:from-red-800/50 dark:to-amber-800/50 hidden md:block z-0 translate-x-[30%]" />
                    )}
                    <div className="relative z-10 glass-card rounded-3xl p-7 sm:p-8 text-center space-y-4 border border-[#ebdcc4]/80 dark:border-[#381015]/80 hover:-translate-y-2 transition-all duration-300 hover:shadow-xl">
                      {/* Step Number */}
                      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-xl shadow-red-500/20 group-hover:scale-110 transition-transform">
                        <Icon className="h-7 w-7" />
                      </div>
                      <div className="inline-flex rounded-full bg-red-100 dark:bg-red-950/60 px-3 py-0.5 text-[11px] font-black text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60">
                        LANGKAH {step.step}
                      </div>
                      <h3 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                        {step.title}
                      </h3>
                      <p className="text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ━━━━━━━━━━━━━━━ SOCIAL PROOF / STATS ━━━━━━━━━━━━━━━ */}
          <section className="relative overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-white/95 dark:bg-[#12141d]/95 border border-stone-200/90 dark:border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.06)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.7)] p-8 sm:p-12 lg:p-16 transition-colors duration-300">
            {/* Ambient Soft Glows */}
            <div className="absolute -right-20 -top-20 h-[280px] w-[280px] rounded-full bg-red-500/10 dark:bg-red-600/15 blur-3xl pointer-events-none" />
            <div className="absolute -left-16 -bottom-16 h-[240px] w-[240px] rounded-full bg-amber-400/10 dark:bg-amber-500/10 blur-3xl pointer-events-none" />

            <div className="relative z-10 grid gap-8 sm:gap-12 md:grid-cols-2 items-center">
              {/* Left: Copy */}
              <div className="space-y-5">
                <span className="inline-flex items-center space-x-2 rounded-full bg-amber-500/10 text-amber-700 border border-amber-500/20 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30 px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>Terpercaya & Terbukti</span>
                </span>
                <h2 className="text-3xl sm:text-4xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
                  Ribuan Penggemar Sudah{' '}
                  <span className="hero-gradient-text">Memilih RamaiKan</span>
                </h2>
                <p className="text-sm sm:text-base text-stone-600 dark:text-slate-300 leading-relaxed max-w-md font-normal">
                  Platform SaaS event ticketing & cashless terdepan di Indonesia dengan reputasi terpercaya dari ribuan organizer dan jutaan penonton.
                </p>
                <div className="flex flex-wrap gap-2.5 pt-2">
                  <div className="flex items-center space-x-2 rounded-xl bg-stone-100/90 border border-stone-200/80 text-stone-700 dark:bg-white/5 dark:border-white/10 dark:text-slate-300 px-3.5 py-1.5 text-xs font-semibold shadow-2xs">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Tiket Terverifikasi</span>
                  </div>
                  <div className="flex items-center space-x-2 rounded-xl bg-stone-100/90 border border-stone-200/80 text-stone-700 dark:bg-white/5 dark:border-white/10 dark:text-slate-300 px-3.5 py-1.5 text-xs font-semibold shadow-2xs">
                    <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>34 Kota di Indonesia</span>
                  </div>
                  <div className="flex items-center space-x-2 rounded-xl bg-stone-100/90 border border-stone-200/80 text-stone-700 dark:bg-white/5 dark:border-white/10 dark:text-slate-300 px-3.5 py-1.5 text-xs font-semibold shadow-2xs">
                    <Headphones className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
                    <span>Support 24/7</span>
                  </div>
                </div>
              </div>

              {/* Right: Stats Grid */}
              <div className="grid grid-cols-2 gap-4 sm:gap-5">
                <div ref={eventsCounter.ref} className="rounded-2xl bg-stone-50/80 border border-stone-200/80 hover:bg-stone-100/80 hover:border-stone-300 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10 p-5 sm:p-6 text-center transition-all shadow-2xs">
                  <p className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white stat-number">
                    {eventsCounter.count}+
                  </p>
                  <p className="text-xs font-semibold text-stone-500 dark:text-slate-400 mt-1 uppercase tracking-wider">Event Sukses</p>
                </div>
                <div ref={visitorsCounter.ref} className="rounded-2xl bg-stone-50/80 border border-stone-200/80 hover:bg-stone-100/80 hover:border-stone-300 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10 p-5 sm:p-6 text-center transition-all shadow-2xs">
                  <p className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white stat-number">
                    {visitorsCounter.count.toLocaleString('id-ID')}+
                  </p>
                  <p className="text-xs font-semibold text-stone-500 dark:text-slate-400 mt-1 uppercase tracking-wider">Pengunjung</p>
                </div>
                <div ref={organizersCounter.ref} className="rounded-2xl bg-stone-50/80 border border-stone-200/80 hover:bg-stone-100/80 hover:border-stone-300 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10 p-5 sm:p-6 text-center transition-all shadow-2xs">
                  <p className="text-3xl sm:text-4xl font-black text-stone-900 dark:text-white stat-number">
                    {organizersCounter.count}+
                  </p>
                  <p className="text-xs font-semibold text-stone-500 dark:text-slate-400 mt-1 uppercase tracking-wider">Organizer</p>
                </div>
                <div className="rounded-2xl bg-stone-50/80 border border-stone-200/80 hover:bg-stone-100/80 hover:border-stone-300 dark:bg-white/5 dark:border-white/10 dark:hover:bg-white/10 p-5 sm:p-6 text-center transition-all shadow-2xs">
                  <p className="text-3xl sm:text-4xl font-black text-amber-600 dark:text-amber-400 stat-number">
                    4.9
                  </p>
                  <div className="flex items-center justify-center space-x-0.5 mt-1">
                    {[1,2,3,4,5].map(s => (
                      <Star key={s} className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    ))}
                  </div>
                  <p className="text-xs font-semibold text-stone-500 dark:text-slate-400 mt-1 uppercase tracking-wider">Rating Kepuasan</p>
                </div>
              </div>
            </div>
          </section>

          {/* ━━━━━━━━━━━━━━━ FINAL CTA SECTION ━━━━━━━━━━━━━━━ */}
          <section className="relative overflow-hidden rounded-[2rem] sm:rounded-[2.5rem] bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 dark:from-red-800 dark:via-rose-700 dark:to-amber-600 p-8 sm:p-12 lg:p-16 text-center animate-borderGlow">
            <div className="absolute -right-12 -top-12 h-60 w-60 rounded-full bg-amber-300/25 blur-3xl pointer-events-none" />
            <div className="absolute -left-12 -bottom-12 h-60 w-60 rounded-full bg-rose-400/25 blur-3xl pointer-events-none" />
            <div className="relative z-10 max-w-2xl mx-auto space-y-6">
              <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
                Siap Merasakan Konser<br />yang Tak Terlupakan?
              </h2>
              <p className="text-base sm:text-lg text-white/85 leading-relaxed">
                Bergabung dengan ribuan penggemar musik. Daftar gratis dan mulai beli tiket konser impian kamu sekarang.
              </p>
              <div className="flex flex-wrap justify-center gap-4 pt-2">
                <Link
                  to="/register"
                  className="group flex items-center space-x-2 rounded-2xl bg-white px-8 py-4 text-base font-black text-red-700 shadow-2xl shadow-black/15 transition-all hover:bg-amber-50 hover:scale-[1.03] active:scale-95"
                >
                  <Sparkles className="h-5 w-5 text-amber-500 group-hover:rotate-12 transition-transform" />
                  <span>Daftar Gratis Sekarang</span>
                  <ArrowRight className="h-5 w-5 text-red-600 group-hover:translate-x-1 transition-transform" />
                </Link>
                <Link
                  to="/events"
                  className="flex items-center space-x-2 rounded-2xl border-2 border-white/40 bg-transparent px-8 py-4 text-base font-bold text-white backdrop-blur-md transition-all hover:bg-white/15 hover:border-white/60 active:scale-95"
                >
                  <Compass className="h-5 w-5" />
                  <span>Lihat Event</span>
                </Link>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════ */}
      {/* SHARED SECTIONS: Organizers & Events (shown for all states)       */}
      {/* ═══════════════════════════════════════════════════════════════════ */}

      {/* Browse Penyelenggara Acara Resmi */}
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

                  {organizer.description && (
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] line-clamp-2">
                      {organizer.description}
                    </p>
                  )}
                </div>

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
                  <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-1 z-10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        toggleFavorite(event.id, isAuthenticated);
                      }}
                      title={isFavorited(event.id) ? 'Hapus dari Wishlist / Favorit' : 'Simpan ke Wishlist / Favorit'}
                      className={`flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-full backdrop-blur-md shadow-md transition-all duration-200 ${
                        isFavorited(event.id)
                          ? 'bg-rose-600 text-white scale-105 shadow-rose-600/40'
                          : 'bg-black/40 text-white hover:bg-rose-600 hover:text-white'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isFavorited(event.id) ? 'fill-white' : ''}`} />
                    </button>

                    <span className={`rounded-full backdrop-blur-md px-2 py-0.5 text-[9px] sm:text-[10px] font-black text-white shadow-xs shrink-0 truncate max-w-[70%] ${
                      event.isVerified
                        ? 'bg-emerald-600/90 border border-emerald-300/40'
                        : 'bg-amber-500/90 border border-amber-300/40'
                    }`}>
                      {event.isVerified ? '🛡️ Terverifikasi' : '⚡ Belum Verifikasi'}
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
