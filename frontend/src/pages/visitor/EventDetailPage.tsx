import { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useEvent, useEventSchedules, useEventCategories, useEventSeatMap } from '../../hooks/useEvents';
import { useCreateHold } from '../../hooks/useTicketing';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatCurrency } from '../../utils';
import {
  Clock, MapPin, ArrowLeft, AlertCircle,
  ChevronLeft, ChevronRight, CheckCircle2,
  Sparkles, Crown, Armchair, Footprints,
  Navigation, ExternalLink, ShieldCheck, Check,
  Timer, Lock
} from 'lucide-react';
import type { TicketCategory, CategoryColor } from '../../types';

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
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();

  const { data: event, isLoading, isError } = useEvent(id);
  const { data: schedules } = useEventSchedules(id);
  const { data: categories, isLoading: isCategoriesLoading } = useEventCategories(id);
  const { data: seatMap } = useEventSeatMap(id);

  const [selectedScheduleId, setSelectedScheduleId] = useState<string | undefined>();
  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number>(0);
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});
  const [showAntiBotModal, setShowAntiBotModal] = useState<boolean>(false);
  const [botSliderValue, setBotSliderValue] = useState<number>(0);
  const [isBotVerified, setIsBotVerified] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'TICKETS' | 'VENUE_MAP' | 'MAPS'>('TICKETS');

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState<{ days: number; hours: number; minutes: number; seconds: number; isLive: boolean }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isLive: true,
  });

  const createHoldMutation = useCreateHold();

  const catList = useMemo(() => categories || [], [categories]);
  const effectiveScheduleId = selectedScheduleId || (schedules && schedules.length > 0 ? schedules[0].id : undefined);

  // Dynamic ticket war countdown timer
  useEffect(() => {
    if (!event) return;

    const timer = setInterval(() => {
      // If categories has saleStartAt, use it; else fallback to event startAt or current open state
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
        setTimeLeft({ days, hours, minutes, seconds, isLive: true });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [event]);

  const currentCategory: TicketCategory | undefined = catList[activeCategoryIndex];
  const theme = currentCategory?.color ? colorThemes[currentCategory.color] : colorThemes.blue;

  // Calculate total tickets across all categories
  const totalSelectedTickets = useMemo(() => {
    return Object.values(selectedQuantities).reduce((sum, qty) => sum + qty, 0);
  }, [selectedQuantities]);

  // Calculate total order amount
  const totalAmount = useMemo(() => {
    return catList.reduce((sum, cat) => {
      const qty = selectedQuantities[cat.id] || 0;
      return sum + qty * cat.price;
    }, 0);
  }, [catList, selectedQuantities]);

  const updateQuantity = (catId: string, delta: number) => {
    const current = selectedQuantities[catId] || 0;
    const next = current + delta;
    if (next < 0) return;
    if (delta > 0 && totalSelectedTickets >= 6) return; // Max 6 tickets limit

    setSelectedQuantities((prev) => ({
      ...prev,
      [catId]: next,
    }));
  };

  const handleStartCheckout = () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${id}` } });
      return;
    }
    if (user?.role !== 'VISITOR') {
      alert('Pemesanan tiket hanya dapat dilakukan oleh akun pengunjung (VISITOR).');
      return;
    }
    if (totalSelectedTickets === 0) {
      // Auto pick 1 of active category if none chosen
      if (currentCategory) {
        setSelectedQuantities({ [currentCategory.id]: 1 });
      }
    }
    // Open Anti-Bot Verification
    setBotSliderValue(0);
    setIsBotVerified(false);
    setShowAntiBotModal(true);
  };

  const handleExecuteHold = async () => {
    if (!effectiveScheduleId) {
      alert('Jadwal belum dipilih.');
      return;
    }

    // Determine target category & qty
    let targetCatId = currentCategory?.id;
    let targetQty = totalSelectedTickets > 0 ? totalSelectedTickets : 1;

    // Pick first category with quantity > 0
    const chosenCat = catList.find((c) => (selectedQuantities[c.id] || 0) > 0);
    if (chosenCat) {
      targetCatId = chosenCat.id;
      targetQty = selectedQuantities[chosenCat.id] || 1;
    }

    if (!targetCatId) {
      alert('Pilih kategori tiket terlebih dahulu.');
      return;
    }

    setShowAntiBotModal(false);

    try {
      const hold = await createHoldMutation.mutateAsync({
        scheduleId: effectiveScheduleId,
        ticketCategoryId: targetCatId,
        quantity: Math.min(6, Math.max(1, targetQty)),
      });

      navigate(`/checkout/${hold.id}`);
    } catch (err: unknown) {
      console.error('Failed to hold ticket:', err);
    }
  };

  if (isLoading || isCategoriesLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="h-72 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-80 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
        </div>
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
        <Link to="/events" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
          Kembali ke Daftar Event
        </Link>
      </div>
    );
  }

  const mapsQuery = encodeURIComponent(`${event.venue?.name || ''} ${event.venue?.address || ''}`);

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
      <div className="relative overflow-hidden rounded-3xl bg-slate-900 shadow-2xl">
        <div className="relative h-64 sm:h-80 md:h-96 w-full overflow-hidden">
          {event.bannerUrl ? (
            <img src={event.bannerUrl} alt={event.title} className="h-full w-full object-cover opacity-80" />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-tr from-indigo-900 via-purple-900 to-pink-900 text-7xl opacity-50">
              🎪
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />

          {/* Banner Badges */}
          <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
            <span className="rounded-full bg-indigo-600/90 backdrop-blur-md px-3.5 py-1 text-xs font-black uppercase tracking-wider text-white shadow">
              {event.status}
            </span>
            <div className="flex items-center space-x-2">
              <span className="rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-xs font-bold text-white border border-white/20">
                ⭐ Verified Concert
              </span>
            </div>
          </div>

          {/* Banner Title & Info */}
          <div className="absolute bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 space-y-3 text-white">
            <h1 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight">
              {event.title}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-200">
              <div className="flex items-center space-x-1.5 bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-xl">
                <Clock className="h-4 w-4 text-pink-400" />
                <span>{fmtDate(event.startAt)} · {fmtTime(event.startAt)} WIB</span>
              </div>
              {event.venue && (
                <div className="flex items-center space-x-1.5 bg-black/40 backdrop-blur-md px-3 py-1.5 rounded-xl">
                  <MapPin className="h-4 w-4 text-indigo-400" />
                  <span>{event.venue.name} · {event.venue.address}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Ticket War Countdown Banner */}
      <div className="glass-card-rainbow p-5 sm:p-6 rounded-3xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center space-x-2">
            <Timer className="h-5 w-5 text-pink-500 animate-pulse" />
            <span className="text-xs font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Ticket Sales & Allocation Status
            </span>
          </div>
          <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
            Penjualan Tiket Aktif (Max 6 Tiket / Transaksi)
          </p>
        </div>

        {/* Live Countdown Display */}
        <div className="flex items-center space-x-2">
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-800/80 px-3 py-1.5 min-w-[50px] shadow-sm border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">{String(timeLeft.days).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-500">HARI</span>
          </div>
          <span className="font-black text-slate-400">:</span>
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-800/80 px-3 py-1.5 min-w-[50px] shadow-sm border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-lg font-black text-purple-600 dark:text-purple-400">{String(timeLeft.hours).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-500">JAM</span>
          </div>
          <span className="font-black text-slate-400">:</span>
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-800/80 px-3 py-1.5 min-w-[50px] shadow-sm border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-lg font-black text-pink-600 dark:text-pink-400">{String(timeLeft.minutes).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-500">MENIT</span>
          </div>
          <span className="font-black text-slate-400">:</span>
          <div className="flex flex-col items-center justify-center rounded-2xl bg-white/80 dark:bg-slate-800/80 px-3 py-1.5 min-w-[50px] shadow-sm border border-slate-200/60 dark:border-slate-700/60">
            <span className="text-lg font-black text-rose-600 dark:text-rose-400">{String(timeLeft.seconds).padStart(2, '0')}</span>
            <span className="text-[9px] font-bold text-slate-500">DETIK</span>
          </div>
        </div>
      </div>

      {/* Tabs: Tiket / Denah Arena / Google Maps */}
      <div className="flex items-center space-x-2 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab('TICKETS')}
          className={`flex items-center space-x-2 rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'TICKETS'
              ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <span>🎟️ Pilih Kategori & Beli Tiket</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('VENUE_MAP')}
          className={`flex items-center space-x-2 rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'VENUE_MAP'
              ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <span>📍 Denah Lokasi Arena (Stage & Seating)</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('MAPS')}
          className={`flex items-center space-x-2 rounded-2xl px-5 py-2.5 text-xs sm:text-sm font-bold transition-all ${
            activeTab === 'MAPS'
              ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
          }`}
        >
          <Navigation className="h-4 w-4" />
          <span>Google Maps Asli</span>
        </button>
      </div>

      {/* TAB 1: TICKETS SELECTION */}
      {activeTab === 'TICKETS' && (
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column: Category Carousel Slide & Multi-Category List */}
          <div className="space-y-6 lg:col-span-8">
            {/* Category Slide Carousel */}
            <div className="glass-card rounded-3xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    Pilih Kategori Tiket
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Kategori {activeCategoryIndex + 1} dari {catList.length} kategori tersedia
                  </p>
                </div>

                {/* Carousel Controls */}
                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setActiveCategoryIndex((i) => (i > 0 ? i - 1 : catList.length - 1))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCategoryIndex((i) => (i < catList.length - 1 ? i + 1 : 0))}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Active Category Slide Card */}
              {currentCategory && (
                <div className={`relative overflow-hidden rounded-3xl border-2 p-6 transition-all duration-300 bg-gradient-to-br ${theme.bg} ${theme.border} shadow-lg ${theme.glow}`}>
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <span className={`rounded-full px-3 py-1 text-xs font-black uppercase ${theme.badge}`}>
                          {currentCategory.name}
                        </span>
                        <span className={`flex items-center space-x-1 rounded-full px-3 py-1 text-xs font-bold ${theme.pill}`}>
                          {currentCategory.posture === 'DUDUK' ? (
                            <>
                              <Armchair className="h-3.5 w-3.5" />
                              <span>Bernomor (Duduk)</span>
                            </>
                          ) : (
                            <>
                              <Footprints className="h-3.5 w-3.5" />
                              <span>Festival (Berdiri)</span>
                            </>
                          )}
                        </span>
                      </div>

                      <h4 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                        {formatCurrency(currentCategory.price)}
                      </h4>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                        {currentCategory.section || currentCategory.description}
                      </p>
                    </div>

                    {/* Quantity Picker for Active Category */}
                    <div className="flex items-center space-x-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 p-2 shadow-sm border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => updateQuantity(currentCategory.id, -1)}
                        disabled={(selectedQuantities[currentCategory.id] || 0) <= 0}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 font-black text-slate-700 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-200"
                      >
                        -
                      </button>
                      <span className="w-8 text-center text-sm font-black text-slate-900 dark:text-white">
                        {selectedQuantities[currentCategory.id] || 0}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(currentCategory.id, 1)}
                        disabled={totalSelectedTickets >= 6}
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 font-black text-white disabled:opacity-30"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {currentCategory.perks && (
                    <div className="mt-4 pt-4 border-t border-black/10 dark:border-white/10 flex items-start space-x-2 text-xs text-slate-700 dark:text-slate-300">
                      <Sparkles className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>{currentCategory.perks}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Multi-Category Selector Grid */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Kombinasi Semua Kategori (Max 6 Tiket)
                  </h4>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    Terpilih: {totalSelectedTickets} / 6 Tiket
                  </span>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {catList.map((cat, idx) => {
                    const catTheme = colorThemes[cat.color] || colorThemes.blue;
                    const qty = selectedQuantities[cat.id] || 0;

                    return (
                      <div
                        key={cat.id}
                        onClick={() => setActiveCategoryIndex(idx)}
                        className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all cursor-pointer ${
                          idx === activeCategoryIndex
                            ? `${catTheme.border} bg-white dark:bg-slate-800 shadow-md ring-2 ring-indigo-500/20`
                            : 'border-slate-200/80 bg-slate-50/70 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/40 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="space-y-1">
                          <div className="flex items-center space-x-1.5">
                            <span className={`h-2.5 w-2.5 rounded-full ${catTheme.badge}`} />
                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                              {cat.name}
                            </span>
                          </div>
                          <p className="text-xs font-black text-slate-700 dark:text-slate-300">
                            {formatCurrency(cat.price)}
                          </p>
                        </div>

                        <div className="flex items-center space-x-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => updateQuantity(cat.id, -1)}
                            disabled={qty <= 0}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-200 text-xs font-bold disabled:opacity-20 dark:bg-slate-700"
                          >
                            -
                          </button>
                          <span className="w-5 text-center text-xs font-black">{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(cat.id, 1)}
                            disabled={totalSelectedTickets >= 6}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white disabled:opacity-20"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Event Description & Policies */}
            <div className="glass-card rounded-3xl p-6 space-y-4">
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Tentang Acara</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {event.description || 'Saksikan festival musik akbar RamaiKan dengan tata panggung spektakuler, audio visual bertaraf internasional, serta deretan bintang tamu papan atas.'}
              </p>

              <div className="grid gap-3 sm:grid-cols-2 pt-2 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span>Sistem alokasi kursi berdampingan otomatis</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span>Tiket Dynamic QR anti-screenshot</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span>Integrasi dompet cashless arena</span>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  <span>E-Ticket dapat diunduh langsung</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Order Summary & Checkout Action Box */}
          <div className="space-y-6 lg:col-span-4">
            <div className="glass-card-rainbow rounded-3xl p-6 space-y-5 sticky top-24">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <span>📋 Ringkasan Pesanan Tiket</span>
              </h3>

              {/* Schedule Selector */}
              {schedules && schedules.length > 0 && (
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    Pilih Jadwal Acara:
                  </label>
                  <div className="space-y-2">
                    {schedules.map((sch) => (
                      <button
                        key={sch.id}
                        type="button"
                        onClick={() => setSelectedScheduleId(sch.id)}
                        className={`w-full rounded-2xl p-3 text-left transition-all ${
                          selectedScheduleId === sch.id
                            ? 'bg-indigo-600 text-white shadow-md'
                            : 'border border-slate-200 bg-white/70 text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200'
                        }`}
                      >
                        <p className="text-xs font-black">{fmtDate(sch.startTime)}</p>
                        <p className="text-[11px] opacity-80">{fmtTime(sch.startTime)} – {fmtTime(sch.endTime)} WIB</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Selected Categories Breakdown */}
              <div className="space-y-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/80">
                <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                  <span>Kategori</span>
                  <span>Qty × Harga</span>
                </div>

                {totalSelectedTickets === 0 ? (
                  <p className="text-xs italic text-slate-400 py-2 text-center">
                    Belum ada kategori yang dipilih (Pilih 1–6 tiket).
                  </p>
                ) : (
                  catList.filter((c) => (selectedQuantities[c.id] || 0) > 0).map((cat) => (
                    <div key={cat.id} className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {cat.name} ({selectedQuantities[cat.id]}x)
                      </span>
                      <span className="font-black text-slate-900 dark:text-white">
                        {formatCurrency(cat.price * (selectedQuantities[cat.id] || 0))}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Total Calculation */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-700/80 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total Tiket:</span>
                  <span className="text-xs font-black text-slate-900 dark:text-white">{totalSelectedTickets} Tiket</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900 dark:text-white">Total Pembayaran:</span>
                  <span className="text-xl font-black text-indigo-600 dark:text-indigo-400">
                    {formatCurrency(totalAmount)}
                  </span>
                </div>
              </div>

              {/* Checkout Trigger Button */}
              <button
                type="button"
                onClick={handleStartCheckout}
                disabled={createHoldMutation.isPending}
                className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 py-3.5 text-sm font-black text-white shadow-xl shadow-indigo-500/25 transition hover:opacity-95 active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                <Lock className="h-4 w-4" />
                <span>
                  {createHoldMutation.isPending
                    ? 'Mengamankan Kursi...'
                    : !isAuthenticated
                    ? 'Masuk untuk Beli Tiket'
                    : 'Lanjut Checkout Tiket'}
                </span>
              </button>

              <div className="flex items-center justify-center space-x-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                <span>Verifikasi Anti-Bot & Hold 10 Menit</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: INTERACTIVE VENUE DENAH */}
      {activeTab === 'VENUE_MAP' && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                📍 Denah Tata Letak Arena & Panggung
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lokasi kategori duduk, festival berdiri, VIP lounge, dan arah panggung utama.
              </p>
            </div>
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              Kapasitas: {seatMap ? seatMap.rows * seatMap.cols : 600} Kursi
            </span>
          </div>

          {/* Interactive Arena Graphic */}
          <div className="relative mx-auto max-w-2xl rounded-3xl border-2 border-slate-300 bg-slate-950 p-6 text-white shadow-2xl dark:border-slate-800 space-y-6">
            {/* Panggung Utama */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 py-3 text-center shadow-lg">
              <span className="text-sm font-black tracking-wider uppercase text-white">
                🎤 PANGGUNG UTAMA (MAIN STAGE)
              </span>
            </div>

            {/* Front Stage Pit: Festival Yellow & CAT 1 Pink */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl border-2 border-purple-500 bg-purple-950/60 p-4 text-center">
                <span className="block text-xs font-black text-purple-300">CAT 2 PURPLE</span>
                <span className="text-[10px] text-purple-200">Tribun Barat (Duduk)</span>
              </div>

              <div className="rounded-2xl border-2 border-yellow-400 bg-yellow-950/70 p-4 text-center shadow-yellow-500/20 shadow-md">
                <span className="block text-xs font-black text-yellow-300">FESTIVAL YELLOW</span>
                <span className="text-[10px] text-yellow-200">Front Pit (Berdiri)</span>
              </div>

              <div className="rounded-2xl border-2 border-blue-500 bg-blue-950/60 p-4 text-center">
                <span className="block text-xs font-black text-blue-300">CAT 3 BLUE</span>
                <span className="text-[10px] text-blue-200">Tribun Timur (Duduk)</span>
              </div>
            </div>

            {/* Center Area: CAT 1 Pink */}
            <div className="rounded-2xl border-2 border-pink-500 bg-pink-950/60 p-4 text-center">
              <span className="block text-xs font-black text-pink-300">CAT 1 PINK</span>
              <span className="text-[10px] text-pink-200">VIP Center Seated (Kursi Bernomor)</span>
            </div>

            {/* Back Area: Festival Green */}
            <div className="rounded-2xl border-2 border-emerald-500 bg-emerald-950/60 p-4 text-center">
              <span className="block text-xs font-black text-emerald-300">FESTIVAL GREEN</span>
              <span className="text-[10px] text-emerald-200">General Standing (Berdiri Bebas)</span>
            </div>

            {/* Top Floor Balcony: VIP Skybox */}
            <div className="rounded-2xl border-2 border-amber-400 bg-amber-950/70 p-4 text-center">
              <div className="flex items-center justify-center space-x-1.5">
                <Crown className="h-4 w-4 text-amber-400" />
                <span className="text-xs font-black text-amber-300">VIP SKYBOX</span>
              </div>
              <span className="text-[10px] text-amber-200">Lantai 2 Private Lounge & Balcony Suite</span>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REAL GOOGLE MAPS INTEGRATION */}
      {activeTab === 'MAPS' && (
        <div className="glass-card rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <MapPin className="h-5 w-5 text-pink-500" />
                <span>{event.venue?.name || 'Lokasi Venue Acara'}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {event.venue?.address || 'Jakarta, Indonesia'}
              </p>
            </div>

            <a
              href={`https://www.google.com/maps/search/?api=1&query=${mapsQuery}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-pink-600 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md hover:opacity-90 transition"
            >
              <span>Buka di Aplikasi Google Maps</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>

          {/* Embedded Google Maps iframe */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-700 shadow-inner h-80 sm:h-96 w-full">
            <iframe
              title="Google Maps Location"
              src={`https://maps.google.com/maps?q=${mapsQuery}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
              className="h-full w-full border-0"
              loading="lazy"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* ANTI-BOT SECURITY VERIFICATION MODAL */}
      {showAntiBotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
          <div className="glass-card-rainbow rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center space-x-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Verifikasi Keamanan
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Proteksi Anti-Bot & Scalper RamaiKan
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300">
              Geser slider ke kanan hingga 100% untuk mengonfirmasi bahwa Anda adalah pengunjung manusia yang sah:
            </p>

            {/* Slider Challenge */}
            <div className="space-y-2">
              <div className="relative flex items-center rounded-2xl bg-slate-100 dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={botSliderValue}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setBotSliderValue(val);
                    if (val >= 98) {
                      setIsBotVerified(true);
                    }
                  }}
                  className="w-full accent-indigo-600 h-3 cursor-pointer"
                />
              </div>

              <div className="flex justify-between text-[10px] font-bold text-slate-400">
                <span>0%</span>
                <span>{botSliderValue}%</span>
                <span>100%</span>
              </div>
            </div>

            {isBotVerified ? (
              <div className="flex items-center space-x-2 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <Check className="h-4 w-4" />
                <span>Terverifikasi! Menyiapkan alokasi tiket Anda...</span>
              </div>
            ) : (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">
                ⚠️ Silakan geser slider hingga ujung kanan untuk melanjutkan.
              </p>
            )}

            <div className="flex space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAntiBotModal(false)}
                className="flex-1 rounded-2xl border border-slate-200 bg-white/80 py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!isBotVerified || createHoldMutation.isPending}
                onClick={handleExecuteHold}
                className="flex-1 rounded-2xl bg-gradient-to-r from-indigo-600 to-pink-600 py-3 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-40"
              >
                {createHoldMutation.isPending ? 'Mengamankan...' : 'Lanjut ke Checkout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventDetailPage;
