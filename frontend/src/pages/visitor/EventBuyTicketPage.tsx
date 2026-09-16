import { useState, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useEvent, useEventSchedules, useEventCategories } from '../../hooks/useEvents';
import { useCreateHold } from '../../hooks/useTicketing';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatCurrency } from '../../utils';
import {
  Clock, MapPin, ArrowLeft, AlertCircle,
  Sparkles, Armchair, Footprints,
  ShieldCheck, Check, Lock, Loader2, LayoutGrid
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

  const [gridMultiplier, setGridMultiplier] = useState<1 | 2>(1);
  const is2x = gridMultiplier === 2;

  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});
  const [showAntiBotModal, setShowAntiBotModal] = useState<boolean>(false);
  const [botSliderValue, setBotSliderValue] = useState<number>(0);
  const [isBotVerified, setIsBotVerified] = useState<boolean>(false);
  const [isSubmittingHold, setIsSubmittingHold] = useState<boolean>(false);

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



  const handleUpdateQty = (catId: string, delta: number) => {
    if (user?.role === 'ORGANIZER') return;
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

    setIsSubmittingHold(true);
    setShowAntiBotModal(false);

    try {
      const hold = await createHoldMutation.mutateAsync({
        scheduleId: effectiveScheduleId,
        ticketCategoryId: primaryCategoryId,
        quantity: primaryQty,
      });

      navigate(`/checkout/${hold.id}`);
    } catch (err: unknown) {
      setIsSubmittingHold(false);
      const errorObj = err as { response?: { data?: { error?: { message?: string } } } };
      alert(errorObj?.response?.data?.error?.message || 'Gagal membuat reservasi tiket. Silakan coba lagi.');
    }
  };

  if (isLoading || isCategoriesLoading) {
    return (
      <div className="space-y-6">
        <div className="h-32 animate-pulse rounded-3xl bg-slate-200 dark:bg-[#200c10]" />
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
        <h2 className="text-xl font-bold text-[#2c1710] dark:text-[#fff8eb]">Event Tidak Ditemukan</h2>
        <Link to="/events" className="rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2 text-sm font-bold text-white shadow-md">
          Kembali ke Jelajah Acara
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Organizer Warning Banner */}
      {user?.role === 'ORGANIZER' && (
        <div className="rounded-3xl border-2 border-orange-400 bg-orange-50 dark:bg-orange-950/50 p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center space-x-3">
            <span className="text-3xl shrink-0">🚫</span>
            <div className="space-y-0.5">
              <h3 className="text-sm font-black text-orange-950 dark:text-orange-200">
                Peringatan: Akun Penyelenggara (Promotor) Terdeteksi
              </h3>
              <p className="text-xs text-orange-800 dark:text-orange-300">
                Pemesanan tiket konser hanya dapat dilakukan oleh akun Pengunjung (VISITOR). Akun promotor dilarang memesan tiket.
              </p>
            </div>
          </div>
          <Link
            to="/organizer"
            className="rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 px-5 py-2.5 text-xs font-black text-white shadow-md hover:opacity-95 transition shrink-0"
          >
            Buka Dashboard Penyelenggara →
          </Link>
        </div>
      )}

      {/* Top Breadcrumb Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          to={`/events/${id}`}
          className="inline-flex items-center space-x-2 text-sm font-bold text-[#5a3825] transition hover:text-red-600 dark:text-[#decbaa] dark:hover:text-amber-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Detail Acara</span>
        </Link>

        <div className="flex items-center space-x-2 text-xs font-bold text-red-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 rounded-full border border-amber-200 dark:border-amber-800">
          <ShieldCheck className="h-4 w-4 text-amber-500" />
          <span>Sistem Alokasi Kursi Otomatis RamaiKan</span>
        </div>
      </div>

      {/* Event Header Summary Bar */}
      <div className="glass-card-rainbow rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border border-[#ebdcc4] dark:border-[#45141b]">
        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-wider text-red-600 dark:text-amber-400">
            TAHAP PEMESANAN TIKET RESMI
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
            {event.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#7a5c48] dark:text-[#decbaa] pt-0.5">
            <span className="flex items-center space-x-1">
              <Clock className="h-3.5 w-3.5 text-red-500" />
              <span>{fmtDate(event.startAt)} · {fmtTime(event.startAt)} WIB</span>
            </span>
            {event.venue && (
              <span className="flex items-center space-x-1">
                <MapPin className="h-3.5 w-3.5 text-rose-500" />
                <span>{event.venue.name} · {event.venue.address}</span>
              </span>
            )}
          </div>
        </div>

        {/* Quota Counter Badge */}
        <div className="flex items-center space-x-3 bg-[#fffdf8]/90 dark:bg-[#200c10]/90 px-4 py-2.5 rounded-2xl border border-[#ebdcc4] dark:border-[#45141b] shadow-xs shrink-0">
          <div className="text-right">
            <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Total Tiket Dipilih</span>
            <span className={`text-base font-black ${totalSelectedTickets === 6 ? 'text-red-600 dark:text-amber-400' : 'text-[#2c1710] dark:text-[#fff8eb]'}`}>
              {totalSelectedTickets} <span className="text-xs text-[#a88d7b]">/ 6 Tiket (Maksimal)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Interactive Category Slider & Checkout Drawer */}
      <div className="grid gap-8 lg:grid-cols-12 items-start">
        {/* Left Column: Category Selection (Direct Grid Layout) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-2">
                <Sparkles className="h-5 w-5 text-amber-500" />
                <span>Pilih Kategori & Jumlah Tiket</span>
              </h2>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Pilih kategori di bawah untuk zona kursi bernomor atau festival standing.
              </p>
            </div>

            {/* Single Grid Toggle Button: Kotak 4 Aja, Tanpa Tulisan, Biasa=Putih, x2=Merah Gradasi */}
            <button
              type="button"
              onClick={() => setGridMultiplier(gridMultiplier === 1 ? 2 : 1)}
              className={`flex h-10 w-10 sm:h-[42px] sm:w-[42px] items-center justify-center rounded-2xl border transition-all duration-300 active:scale-95 shrink-0 ${
                gridMultiplier === 2
                  ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-red-500/40 shadow-md shadow-red-500/25'
                  : 'bg-white text-[#5a3825] border-[#ebdcc4] shadow-xs hover:border-red-400 hover:text-red-600 dark:bg-[#200c10] dark:text-[#decbaa] dark:border-[#45141b] dark:hover:border-red-500/60'
              }`}
              aria-label={gridMultiplier === 2 ? 'Grid 2x' : 'Grid 1x'}
              title={gridMultiplier === 2 ? 'Grid 2x Aktif (Klik untuk beralih ke biasa)' : 'Grid Biasa Aktif (Klik untuk beralih ke 2x)'}
            >
              <LayoutGrid className="h-5 w-5" />
            </button>
          </div>

          {/* Categories Grid Render */}
          <div className={is2x ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3" : "grid grid-cols-1 sm:grid-cols-2 gap-4"}>
            {catList.map((cat) => {
              const cTheme = colorThemes[cat.color || 'blue'] || colorThemes.blue;
              const cStanding = cat.posture === 'BERDIRI';
              const qty = selectedQuantities[cat.id] || 0;

              return (
                <div
                  key={cat.id}
                  className={`relative rounded-3xl border-2 ${cTheme.border} bg-gradient-to-br ${cTheme.bg} ${is2x ? 'p-3.5 space-y-2.5' : 'p-5 space-y-4'} backdrop-blur-xl shadow-md transition-all flex flex-col justify-between`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-1">
                      <span className={`rounded-full ${is2x ? 'px-2 py-0.5 text-[9px]' : 'px-3 py-1 text-xs'} font-black uppercase tracking-wider ${cTheme.badge} truncate`}>
                        {cat.name}
                      </span>
                      <span className={`flex items-center space-x-1 rounded-full ${is2x ? 'px-1.5 py-0.5 text-[8px]' : 'px-2.5 py-0.5 text-[10px]'} font-bold ${cTheme.pill} shrink-0`}>
                        {cStanding ? (
                          <>
                            <Footprints className="h-3 w-3 shrink-0" />
                            <span>Standing</span>
                          </>
                        ) : (
                          <>
                            <Armchair className="h-3 w-3 shrink-0" />
                            <span>Seated</span>
                          </>
                        )}
                      </span>
                    </div>

                    <div>
                      <span className={`${is2x ? 'text-lg sm:text-xl' : 'text-2xl'} font-black text-[#2c1710] dark:text-[#fff8eb] block`}>
                        {formatCurrency(cat.price)}
                      </span>
                      <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] font-bold block">/ tiket</span>
                    </div>

                    {!is2x && cat.description && (
                      <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] line-clamp-2">
                        {cat.description.split('|')[0]}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[#ebdcc4]/60 dark:border-[#45141b]/60 flex items-center justify-between gap-1">
                    <span className="text-[10px] font-bold text-[#7a5c48] dark:text-[#decbaa]">Jumlah:</span>
                    <div className="flex items-center space-x-2 bg-white/90 dark:bg-[#200c10]/90 px-2 py-1 rounded-xl border border-[#ebdcc4] dark:border-[#45141b] shadow-xs">
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(cat.id, -1)}
                        disabled={!qty}
                        className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 disabled:opacity-30 dark:bg-[#200c10] dark:text-[#decbaa] transition"
                      >
                        -
                      </button>
                      <span className="font-mono text-sm font-black text-[#2c1710] dark:text-[#fff8eb] min-w-4 text-center">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQty(cat.id, 1)}
                        disabled={totalSelectedTickets >= 6}
                        className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-r from-red-600 to-amber-500 text-white font-bold hover:opacity-90 disabled:opacity-30 transition"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Order Summary & Checkout Card */}
        <div className="lg:col-span-5 space-y-6">
          <div className="glass-card rounded-3xl p-6 sm:p-7 space-y-6 border border-slate-200/80 dark:border-[#381015] sticky top-24 shadow-xl">
            <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center space-x-2 border-b border-slate-100 dark:border-[#381015] pb-3">
              <span>🧾 Ringkasan Pemesanan Tiket</span>
            </h3>

            {/* Selected Breakdown List */}
            {totalSelectedTickets === 0 ? (
              <div className="rounded-2xl bg-slate-50 dark:bg-[#200c10]/60 p-6 text-center space-y-2 border border-slate-200/60 dark:border-[#381015]/60">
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
                        className="flex items-center justify-between rounded-2xl bg-[#fffdf8] dark:bg-[#200c10] p-3 border border-[#ebdcc4] dark:border-[#45141b] text-xs"
                      >
                        <div>
                          <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] block">{c.name}</span>
                          <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                            {formatCurrency(c.price)} × {qty} tiket
                          </span>
                        </div>
                        <span className="font-mono font-black text-red-600 dark:text-amber-400">
                          {formatCurrency(c.price * qty)}
                        </span>
                      </div>
                    );
                  })}

                {/* Total Price Summary */}
                <div className="pt-3 border-t border-[#f0e4cf] dark:border-[#381015]/80 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#7a5c48] dark:text-[#decbaa]">Total Pembayaran:</span>
                  <span className="text-xl font-black text-red-600 dark:text-amber-400">
                    {formatCurrency(totalEstimatedPrice)}
                  </span>
                </div>
              </div>
            )}

            {/* Warning / Anti-Scalper Policy */}
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 p-3 text-[11px] text-[#5a3825] dark:text-[#decbaa] border border-amber-200 dark:border-amber-900 space-y-1">
              <span className="font-bold text-red-700 dark:text-amber-300 block">🔒 Kebijakan Keamanan & Anti-Calo:</span>
              <p className="text-[#7a5c48] dark:text-[#decbaa]">
                Satu akun terverifikasi dibatasi maksimal 6 tiket. Kursi otomatis direservasi selama 10 menit saat checkout.
              </p>
            </div>

            {/* Checkout Action Button */}
            {user?.role === 'ORGANIZER' ? (
              <Link
                to="/organizer"
                className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-orange-600 to-amber-600 py-3.5 text-sm font-black text-white shadow-lg shadow-orange-500/25 transition hover:opacity-95 text-center"
              >
                <span>Buka Dashboard Penyelenggara →</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleProceedClick}
                disabled={totalSelectedTickets === 0 || isSubmittingHold || createHoldMutation.isPending}
                className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3.5 text-sm font-black text-white shadow-lg shadow-red-500/25 transition hover:opacity-95 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSubmittingHold || createHoldMutation.isPending ? (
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
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* Anti-Bot Security Verification Slider Modal */}
      {/* ========================================================================= */}
      {showAntiBotModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-md rounded-3xl glass-card p-6 sm:p-7 shadow-2xl space-y-5 border border-[#ebdcc4] dark:border-[#45141b] bg-[#fffdf8] dark:bg-[#1a0a0d]">
            <div className="text-center space-y-1.5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                Verifikasi Keamanan Anti-Bot
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Geser slider ke kanan untuk mengonfirmasi bahwa Anda adalah pengunjung manusia.
              </p>
            </div>

            {/* Slider Control */}
            <div className="space-y-3 pt-2">
              <div className="relative flex items-center rounded-2xl bg-[#f7edd9] dark:bg-[#200c10] p-1.5 overflow-hidden ring-1 ring-[#ebdcc4] dark:ring-[#45141b]">
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 rounded-xl transition-all duration-75 opacity-85"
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
                <div className="relative z-0 w-full flex items-center justify-between px-3 text-xs font-bold text-[#7a5c48]">
                  <span className={botSliderValue > 20 ? 'text-white' : ''}>Geser ke kanan →</span>
                  {isBotVerified ? (
                    <span className="flex items-center space-x-1 text-white font-black">
                      <Check className="h-4 w-4" />
                      <span>Terverifikasi!</span>
                    </span>
                  ) : (
                    <span className="dark:text-[#decbaa]">🔒 {botSliderValue}%</span>
                  )}
                </div>
              </div>

              {isBotVerified && (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/60 p-3 text-center text-xs font-bold text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  ✓ Verifikasi Manusia Berhasil! Silakan konfirmasi untuk melanjutkan.
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="flex space-x-3 pt-2">
              <button
                type="button"
                onClick={() => setShowAntiBotModal(false)}
                className="flex-1 rounded-2xl border border-[#ebdcc4] bg-white py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmBotVerification}
                disabled={!isBotVerified || isSubmittingHold || createHoldMutation.isPending}
                className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-2.5 text-xs font-bold text-white shadow-md shadow-red-500/25 hover:opacity-95 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center justify-center space-x-1.5"
              >
                {isSubmittingHold || createHoldMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <span>Konfirmasi & Pesan</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventBuyTicketPage;
