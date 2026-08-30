import { Link } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import { Ticket, Wallet, ArrowRight, ShieldCheck, QrCode, Store } from 'lucide-react';

export const HomePage = () => {
  const { isAuthenticated, user } = useAuthStore();

  return (
    <div className="space-y-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-8 text-white shadow-xl md:p-12">
        <div className="absolute -right-10 -top-10 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
        <div className="relative z-10 max-w-2xl space-y-4">
          <span className="inline-block rounded-full bg-white/20 px-3.5 py-1 text-xs font-bold uppercase tracking-wider backdrop-blur-md">
            RamaiKan SaaS Ecosystem
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight md:text-5xl">
            White-Label Event Ticketing & Cashless Platform
          </h1>
          <p className="text-base text-indigo-100 md:text-lg">
            Jelajahi konser, festival, & pameran seru. Sistem tiket interaktif, gate access QR dinamis, dan transaksi kuliner cashless dalam satu platform.
          </p>

          <div className="flex flex-wrap gap-3 pt-4">
            <Link
              to="/events"
              className="flex items-center space-x-2 rounded-xl bg-white px-6 py-3 text-sm font-extrabold text-indigo-600 shadow-md transition-all hover:bg-slate-100 active:scale-95"
            >
              <span>Jelajahi Event</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            {isAuthenticated ? (
              <Link
                to="/tickets"
                className="flex items-center space-x-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95"
              >
                <Ticket className="h-4 w-4" />
                <span>Tiket Saya</span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="flex items-center space-x-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95"
              >
                <span>Masuk / Daftar</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Role Quick Portals for Logged In Users */}
      {isAuthenticated && user && (
        <section className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-6 dark:border-indigo-900/40 dark:bg-indigo-950/20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Selamat Datang Kembali</p>
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">{user.name} ({user.role})</h2>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/wallet"
                className="flex items-center space-x-1.5 rounded-xl bg-white px-4 py-2 text-xs font-bold text-purple-700 shadow-sm hover:bg-slate-50 dark:bg-slate-900 dark:text-purple-400"
              >
                <Wallet className="h-4 w-4" />
                <span>Dompet Cashless</span>
              </Link>

              {user.role === 'ORGANIZER' && (
                <Link
                  to="/organizer"
                  className="flex items-center space-x-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-purple-700"
                >
                  <span>Portal Organizer →</span>
                </Link>
              )}

              {user.role === 'VENDOR' && (
                <Link
                  to="/vendor"
                  className="flex items-center space-x-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                >
                  <span>Portal Vendor →</span>
                </Link>
              )}

              {user.role === 'GATE_STAFF' && (
                <Link
                  to="/gate"
                  className="flex items-center space-x-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700"
                >
                  <span>Portal Gate Staff →</span>
                </Link>
              )}

              {user.role === 'SUPER_ADMIN' && (
                <Link
                  to="/admin"
                  className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-700"
                >
                  <span>Portal Super Admin →</span>
                </Link>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Feature Highlights Grid */}
      <section className="grid gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <Ticket className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Ticket & Seat Holding</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Pesan tiket umum atau pilih nomor kursi interaktif dengan proteksi hold Redis otomatis untuk mencegah double booking.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
            <QrCode className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Dynamic QR Gate Control</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Sistem pintu masuk aman dengan Dynamic QR Token berputar dan dukungan validasi offline scanner dengan Replay Protection.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-pink-50 text-pink-600 dark:bg-pink-950 dark:text-pink-400">
            <Store className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Cashless Wallet & Merchant POS</h3>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Top-up saldo dompet digital untuk bayar makanan & merchandise di area event dengan sekali scan kasir booth POS.
          </p>
        </div>
      </section>

      {/* Security & Concurrency Guarantee */}
      <section className="flex flex-col items-center justify-between rounded-3xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900 sm:flex-row gap-4">
        <div className="flex items-center space-x-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 shrink-0">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white">Enterprise Security & Isolation</h4>
            <p className="text-xs text-slate-500">Multi-tenant context isolation, Idempotency-Key headers, & pessimistic locking.</p>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
