import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useEvent, useEventCategories, useEventSeatMap } from '../../hooks/useEvents';
import { formatCurrency } from '../../utils';
import {
  Clock, MapPin, ArrowLeft, AlertCircle,
  ChevronLeft, ChevronRight,
  Sparkles, Crown, Armchair, Footprints,
  Navigation, ExternalLink,
  Timer, ArrowRight
} from 'lucide-react';
import type { CategoryColor } from '../../types';

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

const colorThemes: Record<CategoryColor, {
  bg: string;
  badge: string;
  glow: string;
  border: string;
  pill: string;
  button: string;
  lightBg: string;
  mapColor: string;
}> = {
  amber: {
    bg: 'from-amber-500/20 via-yellow-500/10 to-amber-950/30',
    badge: 'bg-amber-500 text-white',
    glow: 'shadow-amber-500/20',
    border: 'border-amber-400 dark:border-amber-500',
    pill: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
    button: 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/30',
    lightBg: 'bg-amber-50 dark:bg-amber-950/30',
    mapColor: 'bg-amber-400/80 border-amber-500 text-amber-950',
  },
  pink: {
    bg: 'from-pink-500/20 via-rose-500/10 to-pink-950/30',
    badge: 'bg-pink-500 text-white',
    glow: 'shadow-pink-500/20',
    border: 'border-pink-400 dark:border-pink-500',
    pill: 'bg-pink-100 text-pink-900 dark:bg-pink-950/60 dark:text-pink-300',
    button: 'bg-pink-600 hover:bg-pink-500 text-white shadow-pink-600/30',
    lightBg: 'bg-pink-50 dark:bg-pink-950/30',
    mapColor: 'bg-pink-400/80 border-pink-500 text-pink-950',
  },
  purple: {
    bg: 'from-purple-500/20 via-indigo-500/10 to-purple-950/30',
    badge: 'bg-purple-600 text-white',
    glow: 'shadow-purple-500/20',
    border: 'border-purple-400 dark:border-purple-500',
    pill: 'bg-purple-100 text-purple-900 dark:bg-purple-950/60 dark:text-purple-300',
    button: 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-600/30',
    lightBg: 'bg-purple-50 dark:bg-purple-950/30',
    mapColor: 'bg-purple-400/80 border-purple-500 text-purple-950',
  },
  blue: {
    bg: 'from-blue-500/20 via-cyan-500/10 to-blue-950/30',
    badge: 'bg-blue-600 text-white',
    glow: 'shadow-blue-500/20',
    border: 'border-blue-400 dark:border-blue-500',
    pill: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
    button: 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30',
    lightBg: 'bg-blue-50 dark:bg-blue-950/30',
    mapColor: 'bg-blue-400/80 border-blue-500 text-blue-950',
  },
  yellow: {
    bg: 'from-yellow-500/20 via-amber-500/10 to-yellow-950/30',
    badge: 'bg-yellow-500 text-slate-900 font-bold',
    glow: 'shadow-yellow-500/20',
    border: 'border-yellow-400 dark:border-yellow-500',
    pill: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/60 dark:text-yellow-300',
    button: 'bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold shadow-yellow-500/30',
    lightBg: 'bg-yellow-50 dark:bg-yellow-950/30',
    mapColor: 'bg-yellow-300/90 border-yellow-500 text-yellow-950',
  },
  green: {
    bg: 'from-emerald-500/20 via-teal-500/10 to-emerald-950/30',
    badge: 'bg-emerald-600 text-white',
    glow: 'shadow-emerald-500/20',
    border: 'border-emerald-400 dark:border-emerald-500',
    pill: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
    button: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30',
    lightBg: 'bg-emerald-50 dark:bg-emerald-950/30',
    mapColor: 'bg-emerald-400/80 border-emerald-500 text-emerald-950',
  },
};

export const EventDetailPage = () => {
  const { id = '' } = useParams<{ id: string }>();

  const { data: event, isLoading, isError } = useEvent(id);
  const { data: categories, isLoading: isCategoriesLoading } = useEventCategories(id);
  const { data: seatMap } = useEventSeatMap(id);

  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'TICKETS' | 'VENUE_MAP' | 'MAPS'>('TICKETS');

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number; isLive: boolean }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isLive: true,
  });

  const catList = useMemo(() => categories || [], [categories]);

  // Dynamic ticket war countdown timer
  useEffect(() => {
    if (!event) return;

    const timer = setInterval(() => {
      const now = new Date().getTime();
      const targetTime = event.startAt ? new Date(event.startAt).getTime() : now;
      const difference = targetTime - now;

      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isLive: true });
      } else {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((difference % (1000 * 60)) / 1000);
        setTimeLeft({ days, hours, minutes, seconds, isLive: false });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [event]);

  const activeCategory = catList[activeCategoryIndex] || null;

  const handlePrevSlide = () => {
    setActiveCategoryIndex((prev) => (prev > 0 ? prev - 1 : catList.length - 1));
  };

  const handleNextSlide = () => {
    setActiveCategoryIndex((prev) => (prev < catList.length - 1 ? prev + 1 : 0));
  };

  if (isLoading || isCategoriesLoading) {
    return (
      <div className="space-y-6">
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-20 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Event Tidak Ditemukan</h2>
        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
          Event yang Anda cari tidak ditemukan atau telah berakhir.
        </p>
        <Link to="/events" className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white">
          Kembali ke Jelajah Acara
        </Link>
      </div>
    );
  }

  const theme = activeCategory ? colorThemes[activeCategory.color || 'blue'] : colorThemes.blue;
  const isStanding = activeCategory?.posture === 'BERDIRI';

  return (
    <div className="space-y-8">
      {/* Back Button */}
      <Link
        to="/events"
        className="inline-flex items-center space-x-2 text-sm font-bold text-slate-600 transition hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Jelajah Acara</span>
      </Link>

      {/* Hero Banner Section */}
      <div className="glass-card rounded-3xl overflow-hidden relative shadow-2xl">
        <div className="relative h-72 sm:h-96 w-full bg-gradient-to-tr from-indigo-950 via-purple-950 to-pink-950">
          {event.bannerUrl ? (
            <img src={event.bannerUrl} alt={event.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-7xl opacity-40">🎪</div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />

          {/* Status & Badges */}
          <div className="absolute top-4 left-4 flex items-center space-x-2">
            <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-black uppercase tracking-wider text-white shadow-md">
              {event.status}
            </span>
          </div>

          <div className="absolute top-4 right-4">
            <span className="flex items-center space-x-1 rounded-full bg-black/40 backdrop-blur-md px-3 py-1 text-xs font-bold text-amber-400 border border-amber-400/30">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Verified Concert</span>
            </span>
          </div>

          {/* Title & Metadata Overlay */}
          <div className="absolute bottom-6 left-6 right-6 text-white space-y-3">
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              {event.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-200">
              <span className="flex items-center space-x-1.5 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-xl">
                <Clock className="h-4 w-4 text-pink-400" />
                <span>{fmtDate(event.startAt)} · {fmtTime(event.startAt)} WIB</span>
              </span>

              {event.venue && (
                <span className="flex items-center space-x-1.5 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-xl">
                  <MapPin className="h-4 w-4 text-indigo-400" />
                  <span>{event.venue.name} · {event.venue.address}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Ticket War Countdown Bar */}
      <div className="glass-card-rainbow rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2 text-xs font-black uppercase tracking-wider text-pink-600 dark:text-pink-400">
            <Timer className="h-4 w-4 animate-pulse" />
            <span>Ticket Sales & Allocation Status</span>
          </div>
          <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
            {timeLeft.isLive
              ? 'Penjualan Tiket Aktif (Maks 6 Tiket / Transaksi)'
              : 'Penjualan Tiket Dibuka Dalam:'}
          </h2>
        </div>

        {/* Timer Box */}
        <div className="flex items-center space-x-2 font-mono">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-900/80 px-3 py-2 border border-slate-200 dark:border-slate-800 shadow-sm min-w-[54px]">
            <span className="text-lg font-black text-slate-900 dark:text-white">{String(timeLeft.days).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase">Hari</span>
          </div>
          <span className="font-black text-slate-400">:</span>
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-900/80 px-3 py-2 border border-slate-200 dark:border-slate-800 shadow-sm min-w-[54px]">
            <span className="text-lg font-black text-slate-900 dark:text-white">{String(timeLeft.hours).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase">Jam</span>
          </div>
          <span className="font-black text-slate-400">:</span>
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-900/80 px-3 py-2 border border-slate-200 dark:border-slate-800 shadow-sm min-w-[54px]">
            <span className="text-lg font-black text-slate-900 dark:text-white">{String(timeLeft.minutes).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase">Menit</span>
          </div>
          <span className="font-black text-slate-400">:</span>
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-900/80 px-3 py-2 border border-slate-200 dark:border-slate-800 shadow-sm min-w-[54px]">
            <span className="text-lg font-black text-pink-600 dark:text-pink-400">{String(timeLeft.seconds).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-400 uppercase">Detik</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1 no-scrollbar border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('TICKETS')}
          className={`flex shrink-0 items-center space-x-2 px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-px ${
            activeTab === 'TICKETS'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <span>🎟️ Info & Kategori Tiket</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('VENUE_MAP')}
          className={`flex shrink-0 items-center space-x-2 px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-px ${
            activeTab === 'VENUE_MAP'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <span>📍 Denah Lokasi Arena (Stage & Seating)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('MAPS')}
          className={`flex shrink-0 items-center space-x-2 px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-px ${
            activeTab === 'MAPS'
              ? 'border-indigo-600 text-indigo-600 dark:border-indigo-400 dark:text-indigo-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
          }`}
        >
          <span>🗺️ Google Maps Asli</span>
        </button>
      </div>

      {/* TAB 1: Slideable Category Overview & Information Cards */}
      {activeTab === 'TICKETS' && (
        <div className="space-y-8">
          {/* Section Header & Slide Navigation */}
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <Sparkles className="h-6 w-6 text-indigo-500" />
                <span>Katalog Kategori Tiket Konser</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Geser kartu untuk mempelajari detail zona, fasilitas duduk/berdiri, dan posisi panggung.
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={handlePrevSlide}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <span className="text-xs font-black text-slate-500 px-1">
                {activeCategoryIndex + 1} / {catList.length}
              </span>
              <button
                type="button"
                onClick={handleNextSlide}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Active Category Slide Card */}
          {activeCategory && (
            <div
              className={`relative overflow-hidden rounded-3xl border-2 ${theme.border} bg-gradient-to-br ${theme.bg} p-6 sm:p-10 backdrop-blur-xl shadow-2xl ${theme.glow} transition-all duration-300 space-y-6`}
            >
              {/* Category Top Banner & Badges */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-black uppercase tracking-wider ${theme.badge}`}>
                    {activeCategory.name}
                  </span>
                  <span className={`flex items-center space-x-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${theme.pill}`}>
                    {isStanding ? (
                      <>
                        <Footprints className="h-4 w-4" />
                        <span>Free Standing (Area Berdiri Depan Panggung)</span>
                      </>
                    ) : (
                      <>
                        <Armchair className="h-4 w-4" />
                        <span>Bernomor (Duduk Kursi Nyaman)</span>
                      </>
                    )}
                  </span>
                </div>

                {activeCategory.name.includes('Skybox') && (
                  <span className="flex items-center space-x-1.5 rounded-full bg-amber-400 text-amber-950 px-3 py-1 text-xs font-black uppercase tracking-wider">
                    <Crown className="h-4 w-4" />
                    <span>VIP Premium Lounge</span>
                  </span>
                )}
              </div>

              {/* Price & Description */}
              <div className="space-y-3">
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white">
                    {formatCurrency(activeCategory.price)}
                  </span>
                  <span className="text-xs text-slate-500 font-bold">/ tiket resmi</span>
                </div>

                <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed max-w-3xl">
                  {(() => {
                    const desc = activeCategory.description;
                    if (!desc) return 'Kategori tiket resmi dengan fasilitas standar konser musik.';
                    const parts = desc.split('|');
                    if (parts.length >= 4) return `${parts[0]} - ${parts[3]}`;
                    return parts[0];
                  })()}
                </p>
              </div>

              {/* Perks / Benefits Grid */}
              <div className="grid gap-3 sm:grid-cols-3 pt-2">
                <div className="rounded-2xl bg-white/70 dark:bg-slate-900/70 p-4 border border-white/40 dark:border-slate-800 text-xs space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">🚪 Akses Gate Masuk</span>
                  <p className="text-slate-500">Jalur gate scanner khusus dengan verifikasi tiket dynamic QR.</p>
                </div>
                <div className="rounded-2xl bg-white/70 dark:bg-slate-900/70 p-4 border border-white/40 dark:border-slate-800 text-xs space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">👀 Sudut Pandang Stage</span>
                  <p className="text-slate-500">Pandangan optimal ke panggung utama dan layar multimedia konser.</p>
                </div>
                <div className="rounded-2xl bg-white/70 dark:bg-slate-900/70 p-4 border border-white/40 dark:border-slate-800 text-xs space-y-1">
                  <span className="font-bold text-slate-900 dark:text-white block">💳 Fasilitas Cashless</span>
                  <p className="text-slate-500">Akses belanja instan di seluruh tenant kuliner arena konser.</p>
                </div>
              </div>

              {/* Action Button inside Category Card */}
              <div className="pt-4 border-t border-slate-200/60 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-bold">✨ Ketentuan Pemesanan:</span> Maksimal 6 tiket per akun pengunjung.
                </div>

                <Link
                  to={`/events/${id}/buy`}
                  className="flex items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-6 py-3 text-xs sm:text-sm font-black text-white shadow-lg shadow-purple-500/25 transition hover:opacity-95 active:scale-95"
                >
                  <span>Pilih Kategori Ini & Beli Tiket →</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          )}

          {/* Category Dots Bar */}
          <div className="flex items-center justify-center space-x-2 pt-2">
            {catList.map((c, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveCategoryIndex(idx)}
                className={`h-2.5 rounded-full transition-all ${
                  idx === activeCategoryIndex
                    ? 'w-8 bg-gradient-to-r from-indigo-600 to-pink-600'
                    : 'w-2.5 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
                }`}
                title={c.name}
              />
            ))}
          </div>

          {/* Big Direct Action Bar */}
          <div className="glass-card rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 border border-indigo-200/60 dark:border-indigo-900/60">
            <div className="space-y-1">
              <span className="text-xs font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                SIAP MENGHADIRI KONSER?
              </span>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                Dapatkan Tiket Resmi {event.title} Sekarang
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pilih kombinasi kategori tiket hingga maksimal 6 tiket per transaksi.
              </p>
            </div>

            <Link
              to={`/events/${id}/buy`}
              className="flex items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 px-8 py-4 text-sm sm:text-base font-black text-white shadow-xl shadow-purple-500/30 transition hover:opacity-95 active:scale-95 shrink-0"
            >
              <span>🎟️ Beli Tiket Konser Sekarang →</span>
            </Link>
          </div>
        </div>
      )}

      {/* TAB 2: Denah Lokasi Arena (Visual Stage Layout) */}
      {activeTab === 'VENUE_MAP' && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <span>📍 Denah Tata Letak Arena & Panggung</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Lokasi kategori duduk, festival berdiri, VIP lounge, dan arah panggung utama.
              </p>
            </div>

            {seatMap && (
              <span className="rounded-full bg-indigo-50 dark:bg-indigo-950 px-3 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                Kapasitas: {seatMap.rows * seatMap.cols} Kursi
              </span>
            )}
          </div>

          {/* Interactive Visual Arena Layout */}
          <div className="rounded-3xl bg-slate-950 p-6 sm:p-8 border border-slate-800 text-white space-y-6 max-w-4xl mx-auto shadow-2xl">
            {/* Main Stage Graphic */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 p-4 text-center shadow-lg shadow-purple-500/30">
              <div className="flex items-center justify-center space-x-2 font-black text-sm uppercase tracking-widest text-white">
                <Sparkles className="h-4 w-4" />
                <span>🎤 PANGGUNG UTAMA (MAIN STAGE)</span>
                <Sparkles className="h-4 w-4" />
              </div>
            </div>

            {/* Seating & Standing Layout Graphic */}
            <div className="grid gap-4 sm:grid-cols-12 items-center">
              {/* Left Wing (CAT 2 Purple - Tribun Barat) */}
              <div className="sm:col-span-3 rounded-2xl border-2 border-purple-500 bg-purple-950/40 p-4 text-center space-y-1">
                <span className="text-xs font-black text-purple-300 block">CAT 2 PURPLE</span>
                <span className="text-[10px] text-slate-400 block">Tribun Barat (Duduk)</span>
              </div>

              {/* Center Zone (CAT 1 Pink & Festival Yellow/Green) */}
              <div className="sm:col-span-6 space-y-3">
                {/* Front Standing Pit (Festival Yellow) */}
                <div className="rounded-2xl border-2 border-yellow-400 bg-yellow-950/40 p-3.5 text-center space-y-0.5">
                  <span className="text-xs font-black text-yellow-300 block">FESTIVAL YELLOW (FRONT STANDING PIT)</span>
                  <span className="text-[10px] text-slate-400 block">Berdiri Bebas di Depan Panggung</span>
                </div>

                {/* VIP Seated (CAT 1 Pink) */}
                <div className="rounded-2xl border-2 border-pink-500 bg-pink-950/40 p-3.5 text-center space-y-0.5">
                  <span className="text-xs font-black text-pink-300 block">CAT 1 PINK (VIP SEATED)</span>
                  <span className="text-[10px] text-slate-400 block">Baris Kursi Tengah Bernomor</span>
                </div>

                {/* General Standing (Festival Green) */}
                <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-950/40 p-3.5 text-center space-y-0.5">
                  <span className="text-xs font-black text-emerald-300 block">FESTIVAL GREEN (GENERAL STANDING)</span>
                  <span className="text-[10px] text-slate-400 block">Area Berdiri Belakang</span>
                </div>
              </div>

              {/* Right Wing (CAT 3 Blue - Tribun Timur) */}
              <div className="sm:col-span-3 rounded-2xl border-2 border-blue-500 bg-blue-950/40 p-4 text-center space-y-1">
                <span className="text-xs font-black text-blue-300 block">CAT 3 BLUE</span>
                <span className="text-[10px] text-slate-400 block">Tribun Timur (Duduk)</span>
              </div>
            </div>

            {/* Elevated VIP Skybox Lounge */}
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-950/30 p-4 text-center space-y-1 shadow-md shadow-amber-500/10">
              <div className="flex items-center justify-center space-x-2 text-xs font-black text-amber-300 uppercase tracking-wider">
                <Crown className="h-4 w-4 text-amber-400" />
                <span>👑 VIP SKYBOX (LANTAI 2 PRIVATE BALCONY)</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Lounge Eksklusif dengan Sofa Nyaman & Pandangan Panggung Tanpa Halangan.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Real Google Maps Integration */}
      {activeTab === 'MAPS' && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <Navigation className="h-5 w-5 text-indigo-500" />
                <span>Lokasi Venue Acara (Google Maps)</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {event.venue ? `${event.venue.name} · ${event.venue.address}` : 'Lokasi Acara'}
              </p>
            </div>

            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${event.venue?.name || ''} ${event.venue?.address || ''}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center space-x-1.5 rounded-2xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 transition"
            >
              <span>Buka di Aplikasi Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Embedded Google Maps Iframe */}
          <div className="relative h-96 w-full overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 shadow-inner">
            <iframe
              title="Google Maps Location"
              width="100%"
              height="100%"
              style={{ border: 0 }}
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(
                `${event.venue?.name || 'Gelora Bung Karno'} ${event.venue?.address || 'Jakarta'}`
              )}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default EventDetailPage;
