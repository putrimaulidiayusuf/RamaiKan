import { Link } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import { useWallet } from '../../hooks/useCashless';
import { useTickets } from '../../hooks/useTicketing';
import { useEvents } from '../../hooks/useEvents';
import { useOrganizers } from '../../hooks/useOrganizers';
import { formatCurrency } from '../../utils';
import {
  Ticket, Wallet, ArrowRight, ShieldCheck,
  Compass, PlusCircle, ArrowUpRight,
  Phone, Mail, Calendar, MapPin,
  Building2, Store, Shield, Star
} from 'lucide-react';
import type { Ticket as TicketType } from '../../types';

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat Pagi';
  if (hour < 15) return 'Selamat Siang';
  if (hour < 18) return 'Selamat Sore';
  return 'Selamat Malam';
};

export const HomePage = () => {
  const { isAuthenticated, user } = useAuthStore();
  const { data: wallet } = useWallet();
  const { data: ticketData } = useTickets(1, 10);
  const { data: eventData } = useEvents({ limit: 4 });
  const { data: organizerData } = useOrganizers(1, 6);

  const activeTickets = (ticketData?.data || []).filter(
    (t: TicketType) => t.status === 'UNUSED' || t.status === 'ISSUED'
  );

  const events = eventData?.data || [];
  const organizers = organizerData?.data || [];

  return (
    <div className="space-y-10">
      {/* 1. VISITOR LOGGED IN: Dedicated Visitor Dashboard */}
      {isAuthenticated && user && user.role === 'VISITOR' ? (
        <div className="space-y-8">
          {/* Rainbow Lembayung Profile Card */}
          <div className="glass-card-rainbow p-6 sm:p-8 overflow-hidden">
            <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
              {/* User Avatar & Identity */}
              <div className="flex items-center space-x-4 sm:space-x-5">
                <div className="relative flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-pink-500 via-purple-600 to-indigo-600 text-2xl sm:text-3xl font-black text-white shadow-xl shadow-purple-500/30 ring-4 ring-white/50 dark:ring-white/10">
                  {user.name ? user.name.charAt(0).toUpperCase() : 'V'}
                  <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow ring-2 ring-white dark:ring-slate-900">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                      {getGreeting()},
                    </span>
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/80 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                      VISITOR
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                    {user.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400 pt-0.5">
                    <span className="flex items-center space-x-1">
                      <Mail className="h-3.5 w-3.5 text-slate-400" />
                      <span>{user.email}</span>
                    </span>
                    {user.phone && (
                      <span className="flex items-center space-x-1">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{user.phone}</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Quick Actions in Profile */}
              <div className="flex flex-wrap gap-2.5">
                <Link
                  to="/events"
                  className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-indigo-500/25 transition hover:opacity-95 active:scale-95"
                >
                  <Compass className="h-4 w-4" />
                  <span>Beli Tiket Konser</span>
                </Link>
                <Link
                  to="/tickets"
                  className="flex items-center space-x-2 rounded-2xl border border-slate-200 bg-white/80 px-4 py-2.5 text-xs sm:text-sm font-bold text-slate-700 backdrop-blur-md shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:bg-slate-800 active:scale-95"
                >
                  <Ticket className="h-4 w-4 text-pink-500" />
                  <span>Tiket Saya</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Quick Stats Matrix */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Wallet Stat Card */}
            <div className="glass-card rounded-3xl p-6 relative overflow-hidden group">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cyan-100 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400">
                  <Wallet className="h-6 w-6" />
                </div>
                <Link
                  to="/wallet"
                  className="flex items-center space-x-1 rounded-xl bg-cyan-50 px-2.5 py-1 text-xs font-bold text-cyan-700 transition hover:bg-cyan-100 dark:bg-cyan-950/80 dark:text-cyan-300"
                >
                  <PlusCircle className="h-3.5 w-3.5" />
                  <span>Top Up</span>
                </Link>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Saldo Dompet Cashless
                </p>
                <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {wallet ? formatCurrency(wallet.balance) : 'Rp 0'}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Gunakan untuk transaksi kuliner & tenant di arena festival.
                </p>
              </div>
            </div>

            {/* Active Tickets Stat Card */}
            <div className="glass-card rounded-3xl p-6 relative overflow-hidden group">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400">
                  <Ticket className="h-6 w-6" />
                </div>
                <Link
                  to="/tickets"
                  className="flex items-center space-x-1 rounded-xl bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 transition hover:bg-purple-100 dark:bg-purple-950/80 dark:text-purple-300"
                >
                  <span>Buka QR Gate</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Tiket Aktif Siap Scan
                </p>
                <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {activeTickets.length} <span className="text-sm font-semibold text-slate-500">Tiket</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeTickets.length > 0
                    ? 'Tiket siap discan di pintu masuk (gate) dengan dynamic QR.'
                    : 'Belum ada tiket aktif. Pesan tiket event pilihan Anda!'}
                </p>
              </div>
            </div>

            {/* Event Exploration Stat Card */}
            <div className="glass-card rounded-3xl p-6 relative overflow-hidden group sm:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-100 text-pink-600 dark:bg-pink-950/60 dark:text-pink-400">
                  <Compass className="h-6 w-6" />
                </div>
                <Link
                  to="/events"
                  className="flex items-center space-x-1 rounded-xl bg-pink-50 px-2.5 py-1 text-xs font-bold text-pink-700 transition hover:bg-pink-100 dark:bg-pink-950/80 dark:text-pink-300"
                >
                  <span>Katalog</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Katalog Konser & Festival
                </p>
                <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {events.length} <span className="text-sm font-semibold text-slate-500">Event Tayang</span>
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Jelajahi konser dengan visual seatmap & kategori standing/seated.
                </p>
              </div>
            </div>
          </div>

          {/* Quick Action Dock Buttons */}
          <div className="glass-card rounded-3xl p-6 space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
              ⚡ Akses Cepat Pengunjung
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <Link
                to="/events"
                className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center transition hover:scale-[1.03] hover:shadow-md group"
              >
                <span className="text-2xl mb-1.5 group-hover:scale-110 transition">🎪</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Cari Tiket Event</span>
              </Link>

              <Link
                to="/tickets"
                className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center transition hover:scale-[1.03] hover:shadow-md group"
              >
                <span className="text-2xl mb-1.5 group-hover:scale-110 transition">🎟️</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Tiket QR Gate</span>
              </Link>

              <Link
                to="/wallet"
                className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center transition hover:scale-[1.03] hover:shadow-md group"
              >
                <span className="text-2xl mb-1.5 group-hover:scale-110 transition">💳</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Dompet Cashless</span>
              </Link>

              <Link
                to="/events"
                className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-center transition hover:scale-[1.03] hover:shadow-md group"
              >
                <span className="text-2xl mb-1.5 group-hover:scale-110 transition">📍</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">Denah Arena Venue</span>
              </Link>
            </div>
          </div>
        </div>
      ) : isAuthenticated && user && user.role !== 'VISITOR' ? (
        /* 2. NON-VISITOR ROLES (Organizer, Vendor, Staff, Admin) */
        <div className="space-y-6">
          <div className="glass-card-rainbow p-8 rounded-3xl space-y-4">
            <div className="flex items-center space-x-3">
              <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-black text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                PORTAL {user.role}
              </span>
            </div>
            <h1 className="text-3xl font-black text-slate-900 dark:text-white">
              Selamat Datang, {user.name}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-xl">
              Anda saat ini masuk dengan akun operasional platform <strong>{user.role}</strong>. Silakan akses dashboard khusus role Anda di bawah ini:
            </p>

            <div className="pt-2 flex flex-wrap gap-3">
              {user.role === 'ORGANIZER' && (
                <Link
                  to="/organizer"
                  className="flex items-center space-x-2 rounded-2xl bg-purple-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-purple-600/30 hover:bg-purple-700"
                >
                  <Building2 className="h-5 w-5" />
                  <span>Buka Dashboard Organizer →</span>
                </Link>
              )}
              {user.role === 'VENDOR' && (
                <Link
                  to="/vendor"
                  className="flex items-center space-x-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/30 hover:bg-emerald-700"
                >
                  <Store className="h-5 w-5" />
                  <span>Buka Dashboard Vendor POS →</span>
                </Link>
              )}
              {user.role === 'GATE_STAFF' && (
                <Link
                  to="/gate"
                  className="flex items-center space-x-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/30 hover:bg-blue-700"
                >
                  <Shield className="h-5 w-5" />
                  <span>Buka Scanner Gate Staff →</span>
                </Link>
              )}
              {user.role === 'SUPER_ADMIN' && (
                <Link
                  to="/admin"
                  className="flex items-center space-x-2 rounded-2xl bg-red-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 hover:bg-red-700"
                >
                  <Shield className="h-5 w-5" />
                  <span>Buka Super Admin Console →</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* 3. GUEST / PUBLIC HERO */
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-8 text-white shadow-2xl md:p-12">
          <div className="lembayung-aura -right-10 -top-10 h-72 w-72 opacity-40" />
          <div className="relative z-10 max-w-2xl space-y-5">
            <span className="inline-block rounded-full bg-white/20 px-4 py-1 text-xs font-black uppercase tracking-wider backdrop-blur-md">
              ✨ RamaiKan Event Ticketing
            </span>
            <h1 className="text-4xl font-black tracking-tight sm:text-5xl leading-tight">
              Nikmati Euforia Konser & Festival Seru
            </h1>
            <p className="text-base text-indigo-100 sm:text-lg leading-relaxed">
              Pemesanan tiket instan dengan kategori duduk & festival berdiri, sistem QR gate dynamic, dan dompet kuliner cashless.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/events"
                className="flex items-center space-x-2 rounded-2xl bg-white px-6 py-3 text-sm font-black text-indigo-600 shadow-xl transition-all hover:bg-slate-100 active:scale-95"
              >
                <Compass className="h-4 w-4" />
                <span>Jelajahi Event Konser</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="flex items-center space-x-2 rounded-2xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95"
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
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
              <Building2 className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              <span>🎪 Penyelenggara & Promotor Resmi</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Jelajahi akun promotor terpercaya, reputasi rating ulasan pengunjung, dan daftar konser mereka.
            </p>
          </div>
        </div>

        {organizers.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center space-y-2">
            <Building2 className="mx-auto h-8 w-8 text-slate-400" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Belum Ada Penyelenggara</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {organizers.map(({ organizer, averageRating, totalRatings, totalEvents }) => (
              <Link
                key={organizer.id}
                to={`/organizers/${organizer.id}`}
                className="glass-card rounded-3xl p-5 flex flex-col justify-between space-y-4 group transition-all duration-300 hover:scale-[1.02] border border-slate-200/60 dark:border-slate-800/80"
              >
                <div className="space-y-3">
                  {/* Top: Logo & Verified Badge */}
                  <div className="flex items-center space-x-3.5">
                    <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-pink-600 text-xl font-black text-white shadow-md overflow-hidden shrink-0">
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
                        <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[9px] font-black uppercase text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                          PROMOTOR
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                          ✓ Terverifikasi
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                        {organizer.companyName}
                      </h3>
                    </div>
                  </div>

                  {/* Bio */}
                  {organizer.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                      {organizer.description}
                    </p>
                  )}
                </div>

                {/* Bottom: Rating & Event Count */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div className="flex items-center space-x-1.5 bg-amber-50 dark:bg-amber-950/60 px-2.5 py-1 rounded-xl border border-amber-200/60 dark:border-amber-900/60">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      {averageRating > 0 ? averageRating.toFixed(1) : '5.0'}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      ({totalRatings} ulasan)
                    </span>
                  </div>

                  <span className="flex items-center space-x-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform">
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
            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center space-x-2">
              <span>🔥 Acara Konser & Festival Populer</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Pilihan event konser musik dan festival terpopuler di RamaiKan
            </p>
          </div>

          <Link
            to="/events"
            className="flex items-center space-x-1 text-xs sm:text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-400"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {events.length === 0 ? (
          <div className="glass-card rounded-3xl p-10 text-center space-y-3">
            <span className="text-4xl">🎪</span>
            <p className="text-base font-bold text-slate-700 dark:text-slate-300">Belum Ada Event Tersedia</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <Link
                key={event.id}
                to={`/events/${event.id}`}
                className="glass-card rounded-3xl overflow-hidden flex flex-col group"
              >
                {/* Event Banner */}
                <div className="relative h-48 bg-gradient-to-tr from-indigo-800 to-purple-800 overflow-hidden">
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
                  <div className="absolute top-3 right-3">
                    <span className="rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white">
                      {event.status}
                    </span>
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="font-black text-lg line-clamp-1 group-hover:text-pink-300 transition-colors">
                      {event.title}
                    </h3>
                  </div>
                </div>

                {/* Event Body Info */}
                <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
                  <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4 text-indigo-500 shrink-0" />
                      <span>{new Date(event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                    </div>
                    {event.venue && (
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-4 w-4 text-pink-500 shrink-0" />
                        <span className="line-clamp-1">{event.venue.name}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 block">Kategori Pilihan</span>
                      <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">VIP Skybox / Seated / Festival</span>
                    </div>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors dark:bg-indigo-950 dark:text-indigo-400">
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default HomePage;
