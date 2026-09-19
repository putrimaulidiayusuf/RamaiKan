import { useState, useEffect, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useEvent, useEventCategories, useEventSeatMap } from '../../hooks/useEvents';
import useAuthStore from '../../stores/useAuthStore';
import useFavoriteStore from '../../stores/useFavoriteStore';
import { formatCurrency } from '../../utils';
import {
  Clock, MapPin, ArrowLeft, AlertCircle,
  ChevronLeft, ChevronRight,
  Sparkles, Crown, Armchair, Footprints,
  Navigation, ExternalLink,
  Timer, Ticket, Heart, CheckCircle2, X, Lock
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
  const { user } = useAuthStore();
  const { isFavorited, toggleFavorite, toastMessage, clearToast } = useFavoriteStore();

  const { data: event, isLoading, isError } = useEvent(id);
  const { data: categories, isLoading: isCategoriesLoading } = useEventCategories(id);
  const { data: seatMap } = useEventSeatMap(id);

  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'TICKETS' | 'VENUE_MAP' | 'MAPS'>('TICKETS');

  const catList = useMemo(() => categories || [], [categories]);
  const activeCategory = catList[activeCategoryIndex] || null;

  const calcTimeLeft = (targetIso?: string | null) => {
    if (!targetIso) return { days: 0, hours: 0, minutes: 0, seconds: 0, isLive: true };
    const now = Date.now();
    const target = new Date(targetIso).getTime();
    const diff = target - now;
    if (diff <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, isLive: true };
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    return { days, hours, minutes, seconds, isLive: false };
  };

  const targetWarTime = activeCategory?.saleStartAt || event?.startAt;

  // Countdown timer state initialized synchronously to avoid 1-second delay flash
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number; isLive: boolean }>(() =>
    calcTimeLeft(targetWarTime)
  );

  // Dynamic ticket war countdown timer
  useEffect(() => {
    setTimeLeft(calcTimeLeft(targetWarTime));
    const timer = setInterval(() => {
      setTimeLeft(calcTimeLeft(targetWarTime));
    }, 1000);

    return () => clearInterval(timer);
  }, [targetWarTime]);

  const leftIndex = (activeCategoryIndex - 1 + catList.length) % (catList.length || 1);
  const rightIndex = (activeCategoryIndex + 1) % (catList.length || 1);
  const leftCategory = catList[leftIndex] || null;
  const rightCategory = catList[rightIndex] || null;

  const leftTheme = leftCategory ? colorThemes[leftCategory.color || 'blue'] : colorThemes.blue;
  const rightTheme = rightCategory ? colorThemes[rightCategory.color || 'blue'] : colorThemes.blue;
  const leftIsStanding = leftCategory?.posture === 'BERDIRI';
  const rightIsStanding = rightCategory?.posture === 'BERDIRI';

  const handlePrevSlide = () => {
    setActiveCategoryIndex((prev) => (prev > 0 ? prev - 1 : catList.length - 1));
  };

  const handleNextSlide = () => {
    setActiveCategoryIndex((prev) => (prev < catList.length - 1 ? prev + 1 : 0));
  };

  if (isLoading || isCategoriesLoading) {
    return (
      <div className="space-y-6">
        <div className="h-64 animate-pulse rounded-3xl bg-slate-200 dark:bg-[#200c10]" />
        <div className="h-20 animate-pulse rounded-3xl bg-slate-200 dark:bg-[#200c10]" />
        <div className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-[#200c10]" />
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
        <Link to="/events" className="rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2 text-sm font-bold text-white shadow-md">
          Kembali ke Jelajah Acara
        </Link>
      </div>
    );
  }

  const theme = activeCategory ? colorThemes[activeCategory.color || 'blue'] : colorThemes.blue;
  const isStanding = activeCategory?.posture === 'BERDIRI';

  return (
    <div className="space-y-8">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-4 sm:right-8 z-50 flex items-center space-x-3 rounded-2xl bg-[#2c1710] text-[#fff8eb] dark:bg-[#fff8eb] dark:text-[#2c1710] px-5 py-3 shadow-2xl border border-red-500/30 backdrop-blur-xl animate-slideDown">
          <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
          <span className="text-xs sm:text-sm font-bold">{toastMessage}</span>
          <button
            type="button"
            onClick={clearToast}
            className="p-1 rounded-full hover:bg-white/10 dark:hover:bg-black/10 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Back Button */}
      <Link
        to="/events"
        className="inline-flex items-center space-x-2 text-sm font-bold text-[#5a3825] transition hover:text-red-600 dark:text-[#decbaa] dark:hover:text-amber-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Jelajah Acara</span>
      </Link>

      {/* Hero Banner Section */}
      <div className="glass-card rounded-3xl overflow-hidden relative shadow-2xl border border-[#ebdcc4] dark:border-[#45141b]">
        <div className="relative h-72 sm:h-96 w-full bg-gradient-to-tr from-red-950 via-rose-950 to-amber-950">
          {event.bannerUrl ? (
            <img src={event.bannerUrl} alt={event.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-7xl opacity-40">🎪</div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

          {/* Status & Badges */}
          <div className="absolute top-4 left-4 flex items-center space-x-2">
            <span className="rounded-full bg-red-600 px-3 py-1 text-xs font-black uppercase tracking-wider text-white shadow-md">
              {event.status}
            </span>
          </div>

          {/* Top-Right: Wishlist Action & Verified Badge */}
          <div className="absolute top-4 right-4 flex items-center space-x-2 z-10">
            <button
              type="button"
              onClick={() => toggleFavorite(event.id, !!user)}
              className={`flex items-center space-x-1.5 rounded-full px-4 py-1.5 text-xs font-black shadow-lg backdrop-blur-md transition-all active:scale-95 ${
                isFavorited(event.id)
                  ? 'bg-rose-600 text-white shadow-rose-600/40 ring-2 ring-rose-300'
                  : 'bg-black/50 text-white hover:bg-rose-600/90 border border-white/20'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavorited(event.id) ? 'fill-white' : ''}`} />
              <span>{isFavorited(event.id) ? 'Tersimpan di Wishlist' : 'Tambah ke Wishlist'}</span>
            </button>

            <span className={`flex items-center space-x-1.5 rounded-full backdrop-blur-md px-3 py-1.5 text-xs font-bold ${
              event.isVerified
                ? 'bg-emerald-600/90 text-white border border-emerald-400/60 shadow-md'
                : 'bg-amber-500/80 text-white border border-amber-400/40'
            }`}>
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>{event.isVerified ? '🛡️ Terverifikasi Resmi' : '⚡ Belum Terverifikasi'}</span>
            </span>
          </div>

          {/* Title & Metadata Overlay */}
          <div className="absolute bottom-6 left-6 right-6 text-white space-y-3">
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
              {event.title}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-200">
              <span className="flex items-center space-x-1.5 bg-white/15 backdrop-blur-md px-3 py-1.5 rounded-xl">
                <Clock className="h-4 w-4 text-amber-400" />
                <span>{fmtDate(event.startAt)} · {fmtTime(event.startAt)} WIB</span>
              </span>

              {event.venue && (
                <span className="flex items-center space-x-1.5 bg-white/15 backdrop-blur-md px-3 py-1.5 rounded-xl">
                  <MapPin className="h-4 w-4 text-rose-400" />
                  <span>{event.venue.name} · {event.venue.address}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-1 no-scrollbar border-b border-[#ebdcc4] dark:border-[#381015]">
        <button
          type="button"
          onClick={() => setActiveTab('TICKETS')}
          className={`flex shrink-0 items-center space-x-2 px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-px ${
            activeTab === 'TICKETS'
              ? 'border-red-600 text-red-600 dark:border-amber-400 dark:text-amber-400 font-black'
              : 'border-transparent text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa] dark:hover:text-white'
          }`}
        >
          <span>🎟️ Info & Kategori Tiket</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('VENUE_MAP')}
          className={`flex shrink-0 items-center space-x-2 px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-px ${
            activeTab === 'VENUE_MAP'
              ? 'border-red-600 text-red-600 dark:border-amber-400 dark:text-amber-400 font-black'
              : 'border-transparent text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa] dark:hover:text-white'
          }`}
        >
          <span>📍 Denah Lokasi Arena (Stage & Seating)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('MAPS')}
          className={`flex shrink-0 items-center space-x-2 px-5 py-3 text-xs sm:text-sm font-bold transition-all border-b-2 -mb-px ${
            activeTab === 'MAPS'
              ? 'border-red-600 text-red-600 dark:border-amber-400 dark:text-amber-400 font-black'
              : 'border-transparent text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa] dark:hover:text-white'
          }`}
        >
          <span>🗺️ Google Maps Asli</span>
        </button>
      </div>

      {/* TAB 1: 3-Card Focus Carousel & Dynamic Action Button */}
      {activeTab === 'TICKETS' && (
        <div className="space-y-8">
          {/* Section Header */}
          <div className="text-center max-w-xl mx-auto space-y-1">
            <h2 className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center justify-center space-x-2">
              <Sparkles className="h-6 w-6 text-amber-500" />
              <span>Katalog Kategori Tiket Konser</span>
            </h2>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
              Pilih dan geser kartu tiket untuk melihat fasilitas zona festival atau kursi bernomor.
            </p>
          </div>

          {/* 3-Card Focused Carousel Container */}
          <div className="relative overflow-hidden py-4 px-2 sm:px-4">
            <div className="flex items-center justify-center gap-3 sm:gap-6">
              {/* Left Card: Blurred Preview */}
              {catList.length > 1 && leftCategory && (
                <div
                  onClick={handlePrevSlide}
                  className={`w-1/4 max-w-[240px] shrink-0 rounded-3xl border-2 ${leftTheme.border} bg-gradient-to-br ${leftTheme.bg} p-4 sm:p-5 opacity-40 blur-[1.5px] scale-[0.88] hover:opacity-70 hover:scale-[0.92] transition-all duration-300 cursor-pointer hidden md:flex flex-col justify-between select-none shadow-md`}
                  title={`Geser ke ${leftCategory.name}`}
                >
                  <div className="space-y-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${leftTheme.badge} inline-block truncate`}>
                      {leftCategory.name}
                    </span>
                    <div>
                      <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white block truncate">
                        {formatCurrency(leftCategory.price)}
                      </span>
                      <span className="text-[10px] text-slate-500 font-bold block">/ tiket</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={`inline-flex items-center space-x-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${leftTheme.pill}`}>
                        {leftIsStanding ? 'Standing' : 'Seated'}
                      </span>
                      {leftCategory.isRefundable && (
                        <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[8px] font-bold text-emerald-800 dark:text-emerald-300">
                          Refund
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Center Card: Sharp, Focused, and Prominent */}
              {activeCategory && (
                <div
                  className={`w-full md:w-1/2 max-w-xl shrink-0 rounded-3xl border-2 ${theme.border} bg-gradient-to-br ${theme.bg} p-6 sm:p-8 backdrop-blur-2xl shadow-2xl ${theme.glow} scale-100 z-10 transition-all duration-300 flex flex-col justify-between space-y-6 ring-4 ring-red-500/20`}
                >
                  {/* Category Header Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-black uppercase tracking-wider ${theme.badge} shadow-xs`}>
                        {activeCategory.name}
                      </span>
                      <span className={`flex items-center space-x-1.5 rounded-full px-3.5 py-1 text-xs font-bold ${theme.pill}`}>
                        {isStanding ? (
                          <>
                            <Footprints className="h-4 w-4 shrink-0" />
                            <span>Free Standing (Area Depan Panggung)</span>
                          </>
                        ) : (
                          <>
                            <Armchair className="h-4 w-4 shrink-0" />
                            <span>Bernomor (Duduk Kursi Nyaman)</span>
                          </>
                        )}
                      </span>
                    </div>

                    {activeCategory.name.includes('Skybox') && (
                      <span className="flex items-center space-x-1 rounded-full bg-amber-400 text-amber-950 px-3 py-1 text-xs font-black uppercase tracking-wider">
                        <Crown className="h-4 w-4" />
                        <span>VIP Premium Lounge</span>
                      </span>
                    )}

                    {/* Category Sale Window Status Badge */}
                    {activeCategory.saleStartAt && new Date(activeCategory.saleStartAt).getTime() > Date.now() ? (
                      <span className="flex items-center space-x-1 rounded-full bg-amber-500/20 text-amber-900 dark:text-amber-300 px-3 py-1 text-xs font-black border border-amber-500/40">
                        <Lock className="h-3.5 w-3.5 text-amber-600" />
                        <span>Terkunci (Buka: {fmtDate(activeCategory.saleStartAt)} · {fmtTime(activeCategory.saleStartAt)})</span>
                      </span>
                    ) : activeCategory.saleEndAt && new Date(activeCategory.saleEndAt).getTime() < Date.now() ? (
                      <span className="flex items-center space-x-1 rounded-full bg-slate-500/20 text-slate-800 dark:text-slate-300 px-3 py-1 text-xs font-black border border-slate-500/40">
                        <Clock className="h-3.5 w-3.5 text-slate-500" />
                        <span>Penjualan Berakhir</span>
                      </span>
                    ) : activeCategory.available <= 5 ? (
                      <span className="flex items-center space-x-1 rounded-full bg-rose-500/20 text-rose-800 dark:text-rose-300 px-3 py-1 text-xs font-black border border-rose-500/40 animate-pulse">
                        <span>🔥 Sisa {activeCategory.available} tiket lagi! (Kuota Terbatas)</span>
                      </span>
                    ) : (
                      <span className="flex items-center space-x-1 rounded-full bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 px-3 py-1 text-xs font-bold border border-emerald-500/40">
                        <span>📦 Kuota tersedia: {activeCategory.available} tiket</span>
                      </span>
                    )}

                    <span className={`inline-flex items-center space-x-1 rounded-full px-3 py-1 text-xs font-bold ${
                      activeCategory.isRefundable
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                        : 'bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800'
                    }`}>
                      {activeCategory.isRefundable ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Dapat Direfund (S&K)</span>
                        </>
                      ) : (
                        <>
                          <X className="h-3.5 w-3.5" />
                          <span>Non-refundable</span>
                        </>
                      )}
                    </span>
                  </div>

                  {/* Price & Description */}
                  <div className="space-y-2">
                    <div className="flex items-baseline space-x-2">
                      <span className="text-3xl sm:text-5xl font-black text-slate-900 dark:text-white">
                        {formatCurrency(activeCategory.price)}
                      </span>
                      <span className="text-xs text-slate-500 font-bold">/ tiket resmi</span>
                    </div>

                    {/* Sisa Stok Badge */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <div className="inline-flex items-center space-x-2 rounded-2xl bg-neutral-100/90 dark:bg-neutral-900/90 px-3.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-200/80 dark:border-neutral-800">
                        <span>📦 Sisa Stok:</span>
                        <span className={`font-mono font-black text-sm ${
                          activeCategory.available <= 0
                            ? 'text-red-600 dark:text-red-400'
                            : activeCategory.available <= 5
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}>
                          {activeCategory.available}
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">/ {activeCategory.capacity} tiket</span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {(() => {
                        const desc = activeCategory.description;
                        if (!desc) return 'Kategori tiket resmi dengan fasilitas konser terverifikasi.';
                        const parts = desc.split('|');
                        if (parts.length >= 4) return `${parts[0]} - ${parts[3]}`;
                        return parts[0];
                      })()}
                    </p>

                    {/* What's Included Card */}
                    {activeCategory.whatsIncluded && (
                      <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-xs space-y-1 backdrop-blur-sm">
                        <span className="font-black text-amber-900 dark:text-amber-300 flex items-center space-x-1.5">
                          <Sparkles className="h-4 w-4 text-amber-500" />
                          <span>Fasilitas Termasuk (What's Included):</span>
                        </span>
                        <p className="text-slate-700 dark:text-slate-200 text-xs font-medium leading-relaxed">
                          {activeCategory.whatsIncluded}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Perks / Benefits Grid */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1 text-[11px]">
                    <div className="rounded-2xl bg-white dark:bg-[#200c10] p-3 border border-[#ebdcc4] dark:border-[#381015] space-y-1">
                      <span className="font-bold text-slate-900 dark:text-white block">🚪 Akses Gate</span>
                      <p className="text-slate-500 dark:text-[#a88d7b] text-[10px] leading-tight">Jalur QR dynamic pass</p>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-[#200c10] p-3 border border-[#ebdcc4] dark:border-[#381015] space-y-1">
                      <span className="font-bold text-slate-900 dark:text-white block">👀 Sudut Stage</span>
                      <p className="text-slate-500 dark:text-[#a88d7b] text-[10px] leading-tight">Optimal pandangan panggung</p>
                    </div>
                    <div className="rounded-2xl bg-white dark:bg-[#200c10] p-3 border border-[#ebdcc4] dark:border-[#381015] space-y-1">
                      <span className="font-bold text-slate-900 dark:text-white block">💳 Cashless</span>
                      <p className="text-slate-500 dark:text-[#a88d7b] text-[10px] leading-tight">Belanja tenant instan</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Right Card: Blurred Preview */}
              {catList.length > 1 && rightCategory && (
                <div
                  onClick={handleNextSlide}
                  className={`w-1/4 max-w-[240px] shrink-0 rounded-3xl border-2 ${rightTheme.border} bg-gradient-to-br ${rightTheme.bg} p-4 sm:p-5 opacity-40 blur-[1.5px] scale-[0.88] hover:opacity-70 hover:scale-[0.92] transition-all duration-300 cursor-pointer hidden md:flex flex-col justify-between select-none shadow-md`}
                  title={`Geser ke ${rightCategory.name}`}
                >
                  <div className="space-y-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${rightTheme.badge} inline-block truncate`}>
                      {rightCategory.name}
                    </span>
                    <div>
                      <span className="text-base sm:text-lg font-black text-slate-900 dark:text-white block truncate">
                        {formatCurrency(rightCategory.price)}
                      </span>
                      <span className="text-[10px] text-slate-500 font-bold block">/ tiket</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      <span className={`inline-flex items-center space-x-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${rightTheme.pill}`}>
                        {rightIsStanding ? 'Standing' : 'Seated'}
                      </span>
                      {rightCategory.isRefundable && (
                        <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[8px] font-bold text-emerald-800 dark:text-emerald-300">
                          Refund
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Glassmorphism Navigation Buttons Over Blurred Side Cards */}
            {catList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  className="absolute left-1 sm:left-4 lg:left-8 top-1/2 -translate-y-1/2 z-30 flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-full backdrop-blur-2xl bg-white/40 dark:bg-[#200c10]/60 border border-white/60 dark:border-white/20 text-[#2c1710] dark:text-white shadow-2xl hover:bg-white/70 dark:hover:bg-[#2d1218] hover:scale-110 active:scale-95 transition-all cursor-pointer"
                  aria-label="Kategori Sebelumnya"
                  title="Kategori Sebelumnya"
                >
                  <ChevronLeft className="h-6 w-6 sm:h-7 sm:w-7" />
                </button>

                <button
                  type="button"
                  onClick={handleNextSlide}
                  className="absolute right-1 sm:right-4 lg:right-8 top-1/2 -translate-y-1/2 z-30 flex h-11 w-11 sm:h-14 sm:w-14 items-center justify-center rounded-full backdrop-blur-2xl bg-white/40 dark:bg-[#200c10]/60 border border-white/60 dark:border-white/20 text-[#2c1710] dark:text-white shadow-2xl hover:bg-white/70 dark:hover:bg-[#2d1218] hover:scale-110 active:scale-95 transition-all cursor-pointer"
                  aria-label="Kategori Berikutnya"
                  title="Kategori Berikutnya"
                >
                  <ChevronRight className="h-6 w-6 sm:h-7 sm:w-7" />
                </button>
              </>
            )}
          </div>

          {/* Category Dots Bar */}
          {catList.length > 1 && (
            <div className="flex items-center justify-center space-x-2 pt-1">
              {catList.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCategoryIndex(idx)}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    idx === activeCategoryIndex
                      ? 'w-8 bg-gradient-to-r from-red-600 to-amber-500 shadow-xs'
                      : 'w-2.5 bg-[#ebdcc4] dark:bg-[#381015] hover:bg-[#d8c3a5]'
                  }`}
                  title={c.name}
                />
              ))}
            </div>
          )}

          {/* Integrated Dynamic Action Button: Timer Countdown ATAU Beli Sekarang ATAU Notice Organizer */}
          <div className="max-w-xl mx-auto w-full pt-2">
            {user?.role === 'ORGANIZER' ? (
              <div className="w-full rounded-2xl bg-orange-50/90 dark:bg-orange-950/40 border-2 border-orange-300 dark:border-orange-800/80 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
                <div className="space-y-0.5 text-center sm:text-left">
                  <span className="text-xs font-black uppercase text-orange-700 dark:text-orange-400 block">
                    🚫 Akun Penyelenggara (Promotor)
                  </span>
                  <p className="text-xs text-orange-900 dark:text-orange-200">
                    Akun promotor tidak dapat memesan tiket konser pengunjung.
                  </p>
                </div>
                <Link
                  to="/organizer"
                  className="rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 px-4 py-2 text-xs font-black text-white shadow-md hover:opacity-95 transition shrink-0"
                >
                  Buka Dashboard Promotor →
                </Link>
              </div>
            ) : (event.endAt && new Date(event.endAt).getTime() < Date.now()) || event.status === 'COMPLETED' ? (
              <div className="w-full flex items-center justify-center space-x-3 rounded-2xl bg-zinc-500/20 border border-zinc-500/40 py-4 px-6 text-sm sm:text-base font-bold text-zinc-700 dark:text-zinc-300 text-center">
                <AlertCircle className="h-5 w-5 text-zinc-500 shrink-0" />
                <span>Acara Telah Berakhir — Penjualan tiket dan reservasi telah ditutup</span>
              </div>
            ) : event.status === 'DRAFT' || event.status === 'CANCELLED' ? (
              <div className="w-full flex items-center justify-center space-x-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 py-4 px-6 text-sm sm:text-base font-bold text-amber-900 dark:text-amber-200 text-center">
                <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />
                <span>Acara Masih Berstatus Draft ({event.status}) — Belum dipublikasikan oleh Organizer</span>
              </div>
            ) : !timeLeft.isLive ? (
              <div className="w-full rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-800/80 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg">
                <div className="flex items-center space-x-2 text-amber-900 dark:text-amber-300 font-bold text-xs sm:text-sm">
                  <Timer className="h-5 w-5 text-amber-600 animate-pulse shrink-0" />
                  <span>War Tiket {activeCategory ? `(${activeCategory.name})` : ''} Dibuka Dalam:</span>
                </div>
                <div className="flex items-center space-x-1.5 font-mono text-xs sm:text-sm font-black text-red-600 dark:text-amber-400 bg-white dark:bg-[#200c10] px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-900 shadow-xs">
                  <span>{String(timeLeft.days).padStart(2, '0')}h</span>
                  <span>:</span>
                  <span>{String(timeLeft.hours).padStart(2, '0')}j</span>
                  <span>:</span>
                  <span>{String(timeLeft.minutes).padStart(2, '0')}m</span>
                  <span>:</span>
                  <span className="text-red-600">{String(timeLeft.seconds).padStart(2, '0')}d</span>
                </div>
              </div>
            ) : activeCategory && activeCategory.saleEndAt && new Date(activeCategory.saleEndAt).getTime() < Date.now() ? (
              <div className="w-full flex items-center justify-center space-x-3 rounded-2xl bg-zinc-500/20 border border-zinc-500/40 py-4 px-6 text-sm sm:text-base font-bold text-zinc-700 dark:text-zinc-300 text-center">
                <Clock className="h-5 w-5 text-zinc-500 shrink-0" />
                <span>Penjualan Tiket Kategori {activeCategory.name} Telah Berakhir</span>
              </div>
            ) : activeCategory && activeCategory.available <= 0 ? (
              <div className="w-full flex items-center justify-center space-x-3 rounded-2xl bg-red-500/20 border border-red-500/40 py-4 px-6 text-sm sm:text-base font-bold text-red-800 dark:text-red-300 text-center">
                <AlertCircle className="h-5 w-5 text-red-500 shrink-0" />
                <span>Tiket Kategori {activeCategory.name} Telah Habis (Sold Out)</span>
              </div>
            ) : (
              <Link
                to={`/events/${id}/buy`}
                className="group w-full flex items-center justify-center space-x-3 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-4 px-6 text-sm sm:text-base font-black text-white shadow-xl shadow-red-500/30 hover:opacity-95 active:scale-[0.99] transition-all duration-200 text-center"
              >
                <Ticket className="h-5 w-5 group-hover:rotate-12 transition-transform" />
                <span>Beli Tiket Sekarang ({activeCategory?.name || 'Pilih Kategori'}) →</span>
              </Link>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Denah Lokasi Arena (Visual Stage Layout & 3:4 Blueprint) */}
      {activeTab === 'VENUE_MAP' && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 border border-[#ebdcc4] dark:border-[#45141b]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-2">
                <span>📍 Denah Tata Letak Arena & Panggung</span>
              </h2>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                Blueprint resmi rasio 3:4 denah kursi & panggung utama yang diunggah penyelenggara acara.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-red-100 dark:bg-red-950/60 px-3 py-1 text-xs font-bold text-red-900 dark:text-red-300 border border-red-200 dark:border-red-800">
                Rasio Resmi 3:4
              </span>
              {seatMap && (
                <span className="rounded-full bg-amber-100 dark:bg-amber-950 px-3 py-1 text-xs font-bold text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  {seatMap.rows} Baris × {seatMap.cols} Kolom ({seatMap.rows * seatMap.cols} Kursi)
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left side: Seating Blueprint Display (Rasio 3:4) */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative mx-auto w-full max-w-[420px] aspect-[3/4] rounded-3xl overflow-hidden shadow-2xl border-2 border-[#ebdcc4] dark:border-[#381015] bg-[#0c0506] flex items-center justify-center group">
                {event?.seatLayoutUrl ? (
                  <>
                    <img
                      src={event.seatLayoutUrl}
                      alt={`Denah Kursi ${event.title}`}
                      className="w-full h-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <div className="absolute top-3 left-3 bg-black/75 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider text-amber-400 border border-amber-500/30">
                      📐 Blueprint Resmi (3:4)
                    </div>
                    <a
                      href={event.seatLayoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="absolute bottom-3 right-3 bg-black/80 hover:bg-black text-white px-3 py-1.5 rounded-full text-xs font-bold flex items-center space-x-1.5 backdrop-blur-md border border-white/20 shadow-lg transition-transform hover:scale-105"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-amber-400" />
                      <span>Buka Ukuran Penuh</span>
                    </a>
                  </>
                ) : (
                  /* Fallback interactive visual stage if custom blueprint has not been uploaded */
                  <div className="w-full h-full p-6 flex flex-col justify-between text-white bg-gradient-to-b from-[#1a080c] via-[#120508] to-[#0d0406]">
                    <div className="text-center space-y-2">
                      <span className="text-[10px] font-mono text-amber-400 font-bold uppercase tracking-widest block">
                        Denah Resmi Arena (Rasio 3:4)
                      </span>
                      <div className="rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 p-3.5 text-center font-black text-xs uppercase tracking-widest shadow-lg shadow-red-500/30 flex items-center justify-center space-x-2">
                        <Sparkles className="h-4 w-4 text-amber-300" />
                        <span>🎤 PANGGUNG UTAMA (MAIN STAGE)</span>
                        <Sparkles className="h-4 w-4 text-amber-300" />
                      </div>
                    </div>

                    <div className="space-y-3 py-4">
                      <div className="rounded-2xl border-2 border-amber-400/70 bg-amber-950/40 p-3.5 text-center space-y-0.5">
                        <span className="text-xs font-black text-amber-300 block">FESTIVAL STANDING (FRONT PIT)</span>
                        <span className="text-[10px] text-amber-200/70">Area Berdiri Bebas di Depan Panggung</span>
                      </div>
                      <div className="rounded-2xl border-2 border-red-500/70 bg-red-950/40 p-4 text-center space-y-1">
                        <span className="text-xs font-black text-red-300 block">VIP & TRIBUN SEATING</span>
                        <span className="text-[10px] text-slate-300">Kursi Bernomor Tengah & Sayap</span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-xl border border-dashed border-[#45141b] text-center text-[10px] font-mono text-[#decbaa] bg-[#200c10]/40">
                      🎛️ FOH Control / Sound System Mixing Tower
                    </div>
                  </div>
                )}
              </div>
              <p className="text-center text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                * Denah di atas merupakan panduan tata letak posisi panggung dan zona nomor kursi resmi dari penyelenggara.
              </p>
            </div>

            {/* Right side: Synchronized Ticket Category Legend & Quota */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] dark:border-[#381015] dark:bg-[#1a0a0d] p-5 shadow-xs space-y-4">
                <div className="border-b border-[#ebdcc4] dark:border-[#2d0f14] pb-3">
                  <h3 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-2">
                    <Ticket className="h-4 w-4 text-red-600 dark:text-red-400" />
                    <span>Keterangan & Legenda Zona Tiket</span>
                  </h3>
                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                    Hubungan zona denah dengan kuota kursi & fasilitas tiket
                  </p>
                </div>

                <div className="space-y-3">
                  {catList.length === 0 ? (
                    <p className="text-xs text-neutral-400 italic py-2 text-center">Belum ada kategori tiket terdaftar.</p>
                  ) : (
                    catList.map((cat, idx) => {
                      const isStanding = cat.posture === 'BERDIRI' || cat.name.toLowerCase().includes('festival') || cat.name.toLowerCase().includes('standing');
                      const dotBg = [
                        'bg-red-500',
                        'bg-amber-500',
                        'bg-emerald-500',
                        'bg-blue-500',
                        'bg-purple-500',
                      ][idx % 5];

                      return (
                        <div
                          key={cat.id || idx}
                          onClick={() => {
                            setActiveCategoryIndex(idx);
                            setActiveTab('TICKETS');
                          }}
                          className="group relative cursor-pointer rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#140709] p-3.5 transition-all duration-200 hover:border-red-500 dark:hover:border-red-500/70 hover:shadow-md"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center space-x-2.5">
                              <span className={`h-3.5 w-3.5 rounded-full shrink-0 ${dotBg} shadow-xs ring-2 ring-white/20`} />
                              <div>
                                <div className="flex items-center space-x-2">
                                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] group-hover:text-red-600 dark:group-hover:text-red-400 transition-colors">
                                    {cat.name}
                                  </h4>
                                  {cat.isRefundable && (
                                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                      Refundable
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center space-x-2 text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                                  <span className="flex items-center space-x-1">
                                    {isStanding ? <Footprints className="h-3 w-3" /> : <Armchair className="h-3 w-3" />}
                                    <span>{isStanding ? 'Festival Berdiri' : 'Kursi Duduk'}</span>
                                  </span>
                                  <span>•</span>
                                  <span className="font-bold text-red-600 dark:text-red-400">
                                    {cat.capacity || 0} Kursi/Tiket
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="font-black text-xs text-slate-900 dark:text-white block">
                                {formatCurrency(cat.price)}
                              </span>
                              <span className="text-[10px] text-neutral-400 group-hover:text-red-600 dark:group-hover:text-red-400 font-bold transition-colors">
                                Pilih Tiket →
                              </span>
                            </div>
                          </div>

                          {cat.whatsIncluded && (
                            <p className="mt-2 text-[10px] text-neutral-500 dark:text-neutral-400 line-clamp-1 border-t border-neutral-100 dark:border-[#381015]/80 pt-1.5">
                              🎁 {cat.whatsIncluded}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('TICKETS')}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-amber-600 text-white font-bold text-xs shadow-md hover:from-red-700 hover:to-amber-700 transition-all flex items-center justify-center space-x-1.5"
                  >
                    <Ticket className="h-3.5 w-3.5" />
                    <span>Lanjutkan Pembelian Tiket</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Real Google Maps Integration */}
      {activeTab === 'MAPS' && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6 border border-[#ebdcc4] dark:border-[#45141b]">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-2">
                <Navigation className="h-5 w-5 text-red-500" />
                <span>Lokasi Venue Acara (Google Maps)</span>
              </h2>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                {event.venue ? `${event.venue.name} · ${event.venue.address}` : 'Lokasi Acara'}
              </p>
            </div>

            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                `${event.venue?.name || ''} ${event.venue?.address || ''}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center space-x-1.5 rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-red-500/20 hover:opacity-95 transition"
            >
              <span>Buka di Aplikasi Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* Embedded Google Maps Iframe */}
          <div className="relative h-96 w-full overflow-hidden rounded-3xl border border-[#ebdcc4] dark:border-[#45141b] shadow-inner">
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
