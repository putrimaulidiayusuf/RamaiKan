import { useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useEvent, useEventSchedules, useEventCategories } from '../../hooks/useEvents';
import { useCreateHold } from '../../hooks/useTicketing';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatCurrency } from '../../utils';
import {
  Clock, MapPin, ArrowLeft, AlertCircle,
  ChevronLeft, ChevronRight,
  Sparkles, Crown, Armchair, Footprints,
  ShieldCheck, Check, Lock, Loader2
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
}> = {
  amber: {
    bg: 'from-amber-500/20 via-yellow-500/10 to-amber-950/30',
    badge: 'bg-amber-500 text-white',
    glow: 'shadow-amber-500/20',
    border: 'border-amber-400 dark:border-amber-500',
    pill: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300',
    button: 'bg-amber-600 hover:bg-amber-500 text-white shadow-amber-600/30',
    lightBg: 'bg-amber-50 dark:bg-amber-950/30',
  },
  pink: {
    bg: 'from-pink-500/20 via-rose-500/10 to-pink-950/30',
    badge: 'bg-pink-500 text-white',
    glow: 'shadow-pink-500/20',
    border: 'border-pink-400 dark:border-pink-500',
    pill: 'bg-pink-100 text-pink-900 dark:bg-pink-950/60 dark:text-pink-300',
    button: 'bg-pink-600 hover:bg-pink-500 text-white shadow-pink-600/30',
    lightBg: 'bg-pink-50 dark:bg-pink-950/30',
  },
  purple: {
    bg: 'from-purple-500/20 via-indigo-500/10 to-purple-950/30',
    badge: 'bg-purple-600 text-white',
    glow: 'shadow-purple-500/20',
    border: 'border-purple-400 dark:border-purple-500',
    pill: 'bg-purple-100 text-purple-900 dark:bg-purple-950/60 dark:text-purple-300',
    button: 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-600/30',
    lightBg: 'bg-purple-50 dark:bg-purple-950/30',
  },
  blue: {
    bg: 'from-blue-500/20 via-cyan-500/10 to-blue-950/30',
    badge: 'bg-blue-600 text-white',
    glow: 'shadow-blue-500/20',
    border: 'border-blue-400 dark:border-blue-500',
    pill: 'bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300',
    button: 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-600/30',
    lightBg: 'bg-blue-50 dark:bg-blue-950/30',
  },
  yellow: {
    bg: 'from-yellow-500/20 via-amber-500/10 to-yellow-950/30',
    badge: 'bg-yellow-500 text-slate-900 font-bold',
    glow: 'shadow-yellow-500/20',
    border: 'border-yellow-400 dark:border-yellow-500',
    pill: 'bg-yellow-100 text-yellow-900 dark:bg-yellow-950/60 dark:text-yellow-300',
    button: 'bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-bold shadow-yellow-500/30',
    lightBg: 'bg-yellow-50 dark:bg-yellow-950/30',
  },
  green: {
    bg: 'from-emerald-500/20 via-teal-500/10 to-emerald-950/30',
    badge: 'bg-emerald-600 text-white',
    glow: 'shadow-emerald-500/20',
    border: 'border-emerald-400 dark:border-emerald-500',
    pill: 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300',
    button: 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30',
    lightBg: 'bg-emerald-50 dark:bg-emerald-950/30',
  },
};

export const EventBuyTicketPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuthStore();

  const { data: event, isLoading, isError } = useEvent(id);
  const { data: schedules } = useEventSchedules(id);
  const { data: categories, isLoading: isCategoriesLoading } = useEventCategories(id);

  const [activeCategoryIndex, setActiveCategoryIndex] = useState<number>(0);
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});
  const [showAntiBotModal, setShowAntiBotModal] = useState<boolean>(false);
  const [botSliderValue, setBotSliderValue] = useState<number>(0);
  const [isBotVerified, setIsBotVerified] = useState<boolean>(false);

  const createHoldMutation = useCreateHold();

  const catList = useMemo(() => categories || [], [categories]);
  const effectiveScheduleId = schedules && schedules.length > 0 ? schedules[0].id : undefined;

  // Max 6 tickets total across all categories
  const totalSelectedTickets = useMemo(() => {
    return Object.values(selectedQuantities).reduce((sum, qty) => sum + qty, 0);
  }, [selectedQuantities]);

  const totalEstimatedPrice = useMemo(() => {
    return catList.reduce((sum, cat) => {
      const qty = selectedQuantities[cat.id] || 0;
      return sum + cat.price * qty;
    }, 0);
  }, [catList, selectedQuantities]);

  const activeCategory = catList[activeCategoryIndex] || null;

  const handleUpdateQty = (catId: string, delta: number) => {
    setSelectedQuantities((prev) => {
      const currentQty = prev[catId] || 0;
      const newQty = Math.max(0, currentQty + delta);

      // Check cumulative max 6
      const currentTotalWithoutThis = Object.entries(prev)
        .filter(([id]) => id !== catId)
        .reduce((sum, [, qty]) => sum + qty, 0);

      if (currentTotalWithoutThis + newQty > 6) {
        return prev; // Block increment exceeding 6 tickets total
      }

      if (newQty === 0) {
        const nextState = { ...prev };
        delete nextState[catId];
        return nextState;
      }

      return { ...prev, [catId]: newQty };
    });
  };

  const handlePrevSlide = () => {
    setActiveCategoryIndex((prev) => (prev > 0 ? prev - 1 : catList.length - 1));
  };

  const handleNextSlide = () => {
    setActiveCategoryIndex((prev) => (prev < catList.length - 1 ? prev + 1 : 0));
  };

  const handleProceedClick = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    if (user?.role !== 'VISITOR') {
      alert('Pemesanan tiket hanya dapat dilakukan oleh akun pengunjung (VISITOR).');
      return;
    }
    if (totalSelectedTickets === 0) {
      alert('Silakan pilih minimal 1 tiket untuk melanjutkan.');
      return;
    }

    // Open Anti-Bot verification
    setBotSliderValue(0);
    setIsBotVerified(false);
    setShowAntiBotModal(true);
  };

  const handleConfirmBotVerification = async () => {
    if (!effectiveScheduleId) {
      alert('Jadwal acara belum siap untuk pemesanan.');
      return;
    }

    // Find primary selected category
    const selectedEntries = Object.entries(selectedQuantities).filter(([, qty]) => qty > 0);
    if (selectedEntries.length === 0) return;

    const [primaryCategoryId, primaryQty] = selectedEntries[0];

    setShowAntiBotModal(false);

    try {
      const hold = await createHoldMutation.mutateAsync({
        scheduleId: effectiveScheduleId,
        ticketCategoryId: primaryCategoryId,
        quantity: primaryQty,
      });

      navigate(`/checkout/${hold.id}`);
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { error?: { message?: string } } } };
      alert(errorObj?.response?.data?.error?.message || 'Gagal membuat reservasi tiket. Silakan coba lagi.');
    }
  };

  if (isLoading || isCategoriesLoading) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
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
      {/* Top Breadcrumb Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          to={`/events/${id}`}
          className="inline-flex items-center space-x-2 text-sm font-bold text-slate-600 transition hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Detail Acara</span>
        </Link>

        <div className="flex items-center space-x-2 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-3 py-1.5 rounded-full border border-indigo-200 dark:border-indigo-800">
          <ShieldCheck className="h-4 w-4" />
          <span>Sistem Alokasi Kursi Otomatis RamaiKan</span>
        </div>
      </div>

      {/* Event Header Summary Bar */}
      <div className="glass-card-rainbow rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-pink-600 dark:text-pink-400">
            TAHAP PEMESANAN TIKET RESMI
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {event.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300 pt-0.5">
            <span className="flex items-center space-x-1">
              <Clock className="h-3.5 w-3.5 text-indigo-500" />
              <span>{fmtDate(event.startAt)} · {fmtTime(event.startAt)} WIB</span>
            </span>
            {event.venue && (
              <span className="flex items-center space-x-1">
                <MapPin className="h-3.5 w-3.5 text-pink-500" />
                <span>{event.venue.name} · {event.venue.address}</span>
              </span>
            )}
          </div>
        </div>

        {/* Quota Counter Badge */}
        <div className="flex items-center space-x-3 bg-white/80 dark:bg-slate-800/80 px-4 py-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm shrink-0">
          <div className="text-right">
            <span className="text-[10px] font-bold text-slate-400 block uppercase">Total Tiket Dipilih</span>
            <span className={`text-base font-black ${totalSelectedTickets === 6 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-900 dark:text-white'}`}>
              {totalSelectedTickets} <span className="text-xs text-slate-400">/ 6 Tiket (Maksimal)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Interactive Category Slider & Checkout Drawer */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Category Slider Card */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
                <Sparkles className="h-5 w-5 text-pink-500" />
                <span>Pilih Kategori & Jumlah Tiket</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Geser kategori di bawah untuk melihat pilihan zona kursi atau festival standing.
              </p>
            </div>

            {/* Slider Navigation Arrows */}
            <div className="flex items-center space-x-1.5">
              <button
                type="button"
                onClick={handlePrevSlide}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-black text-slate-500 px-1">
                {activeCategoryIndex + 1} / {catList.length}
              </span>
              <button
                type="button"
                onClick={handleNextSlide}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 transition"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Active Category Slide Card */}
          {activeCategory && (
            <div
              className={`relative overflow-hidden rounded-3xl border-2 ${theme.border} bg-gradient-to-br ${theme.bg} p-6 sm:p-8 backdrop-blur-xl shadow-xl ${theme.glow} transition-all duration-300 space-y-6`}
            >
              {/* Header Badges */}
              <div className="flex items-center justify-between">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-black uppercase tracking-wider ${theme.badge}`}>
                    {activeCategory.name}
                  </span>
                  <span className={`flex items-center space-x-1 rounded-full px-3 py-1 text-xs font-bold ${theme.pill}`}>
                    {isStanding ? (
                      <>
                        <Footprints className="h-3.5 w-3.5" />
                        <span>Free Standing (Festival Pit)</span>
                      </>
                    ) : (
                      <>
                        <Armchair className="h-3.5 w-3.5" />
                        <span>Bernomor (Duduk Kursi)</span>
                      </>
                    )}
                  </span>
                </div>

                {activeCategory.name.includes('Skybox') && (
                  <span className="flex items-center space-x-1 rounded-full bg-amber-400/90 text-amber-950 px-2.5 py-0.5 text-[10px] font-black uppercase">
                    <Crown className="h-3 w-3" />
                    <span>VIP Lounge</span>
                  </span>
                )}
              </div>

              {/* Price & Description */}
              <div className="space-y-2">
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
                    {formatCurrency(activeCategory.price)}
                  </span>
                  <span className="text-xs text-slate-500 font-bold">/ tiket</span>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {(() => {
                    const desc = activeCategory.description;
                    if (!desc) return 'Kategori tiket resmi dengan fasilitas standar konser musik.';
                    const parts = desc.split('|');
                    if (parts.length >= 4) return `${parts[0]} - ${parts[3]}`;
                    return parts[0];
                  })()}
                </p>
              </div>

              {/* Auto Allocation System Note */}
              <div className="rounded-2xl bg-white/60 dark:bg-slate-900/60 p-4 border border-white/40 dark:border-slate-800 text-xs space-y-2">
                <div className="flex items-center space-x-1.5 font-bold text-slate-800 dark:text-slate-200">
                  <Sparkles className="h-4 w-4 text-indigo-500" />
                  <span>Sistem Penempatan Otomatis:</span>
                </div>
                <p className="text-slate-600 dark:text-slate-400 text-[11px] leading-relaxed">
                  {isStanding
                    ? 'Pengunjung dalam kategori ini berada di area berdiri bebas (Front Standing Pit). Nomor antrean gerbang akan diberikan pada E-Ticket.'
                    : 'Nomor baris dan kursi terbaik yang tersedia akan dipilihkan secara otomatis oleh sistem RamaiKan saat Anda mengonfirmasi reservasi.'}
                </p>
              </div>

              {/* Quantity Picker for Active Category */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                <div className="space-y-0.5">
                  <span className="text-xs font-black text-slate-900 dark:text-white block">
                    Jumlah Tiket Kategori Ini
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    Maks. 6 tiket akumulasi seluruh kategori
                  </span>
                </div>

                <div className="flex items-center space-x-3 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
                  <button
                    type="button"
                    onClick={() => handleUpdateQty(activeCategory.id, -1)}
                    disabled={!selectedQuantities[activeCategory.id]}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 disabled:opacity-30 dark:bg-slate-800 dark:text-slate-200 transition"
                  >
                    -
                  </button>
                  <span className="font-mono text-base font-black text-slate-900 dark:text-white w-6 text-center">
                    {selectedQuantities[activeCategory.id] || 0}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleUpdateQty(activeCategory.id, 1)}
                    disabled={totalSelectedTickets >= 6}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 disabled:opacity-30 transition"
                  >
                    +
                  </button>
                </div>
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
        </div>

        {/* Right Column: Order Summary & Checkout Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-6 border border-slate-200/80 dark:border-slate-800 sticky top-24 shadow-xl">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <span>🧾 Ringkasan Pemesanan Tiket</span>
            </h3>

            {/* Selected Breakdown List */}
            {totalSelectedTickets === 0 ? (
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-6 text-center space-y-2 border border-slate-200/60 dark:border-slate-700/60">
                <span className="text-3xl block">🎟️</span>
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">Belum Ada Tiket yang Dipilih</p>
                <p className="text-[11px] text-slate-500">Pilih kategori di sebelah kiri dan tambahkan jumlah tiket yang diinginkan.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {catList
                  .filter((c) => selectedQuantities[c.id] > 0)
                  .map((c) => {
                    const qty = selectedQuantities[c.id];
                    return (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-2xl bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-200/60 dark:border-slate-700/60 text-xs"
                      >
                        <div>
                          <span className="font-bold text-slate-900 dark:text-white block">{c.name}</span>
                          <span className="text-[10px] text-slate-500">
                            {formatCurrency(c.price)} × {qty} tiket
                          </span>
                        </div>
                        <span className="font-mono font-black text-indigo-600 dark:text-indigo-400">
                          {formatCurrency(c.price * qty)}
                        </span>
                      </div>
                    );
                  })}

                {/* Total Price Summary */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Total Pembayaran:</span>
                  <span className="text-xl font-black text-slate-900 dark:text-white">
                    {formatCurrency(totalEstimatedPrice)}
                  </span>
                </div>
              </div>
            )}

            {/* Warning / Anti-Scalper Policy */}
            <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 p-3 text-[11px] text-indigo-700 dark:text-indigo-300 border border-indigo-100 dark:border-indigo-900 space-y-1">
              <span className="font-bold block">🔒 Kebijakan Keamanan & Anti-Calo:</span>
              <p className="text-slate-500 dark:text-slate-400">
                Satu akun terverifikasi dibatasi maksimal 6 tiket. Kursi otomatis direservasi selama 10 menit saat checkout.
              </p>
            </div>

            {/* Checkout Action Button */}
            <button
              type="button"
              onClick={handleProceedClick}
              disabled={totalSelectedTickets === 0 || createHoldMutation.isPending}
              className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 py-3.5 text-sm font-black text-white shadow-lg shadow-purple-500/25 transition hover:opacity-95 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {createHoldMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyiapkan Reservasi Kursi...</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  <span>Lanjut Checkout ({totalSelectedTickets} Tiket) →</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* Anti-Bot Security Verification Slider Modal */}
      {/* ========================================================================= */}
      {showAntiBotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-md rounded-3xl glass-card p-6 sm:p-7 shadow-2xl space-y-5 border border-white/20 dark:border-slate-700">
            <div className="text-center space-y-1.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-600 dark:bg-purple-950 dark:text-purple-400">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Verifikasi Keamanan Anti-Bot
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Geser slider ke kanan untuk mengonfirmasi bahwa Anda adalah pengunjung manusia.
              </p>
            </div>

            {/* Slider Control */}
            <div className="space-y-3 pt-2">
              <div className="relative flex items-center rounded-2xl bg-slate-100 dark:bg-slate-800 p-1.5 overflow-hidden ring-1 ring-slate-200 dark:ring-slate-700">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-indigo-500 to-pink-500 rounded-xl transition-all duration-75 opacity-75"
                  style={{ width: `${botSliderValue}%` }}
                />
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={botSliderValue}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setBotSliderValue(val);
                    if (val >= 95) {
                      setIsBotVerified(true);
                    }
                  }}
                  className="w-full h-10 opacity-0 absolute inset-0 cursor-pointer z-10"
                />
                <div className="relative z-0 w-full flex items-center justify-between px-3 text-xs font-bold text-slate-500">
                  <span className={botSliderValue > 20 ? 'text-white' : ''}>Geser ke kanan →</span>
                  {isBotVerified ? (
                    <span className="flex items-center space-x-1 text-white font-black">
                      <Check className="h-4 w-4" />
                      <span>Terverifikasi!</span>
                    </span>
                  ) : (
                    <span>🔒 {botSliderValue}%</span>
                  )}
                </div>
              </div>

              {isBotVerified && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 p-3 text-center text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  ✓ Verifikasi Manusia Berhasil! Silakan konfirmasi untuk melanjutkan.
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAntiBotModal(false)}
                className="flex-1 rounded-2xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmBotVerification}
                disabled={!isBotVerified}
                className="flex-1 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 py-2.5 text-xs font-bold text-white shadow-md hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition"
              >
                Konfirmasi & Pesan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventBuyTicketPage;
