import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useEvent, useEventSchedules, useEventCategories, useEventSeatMap } from '../../hooks/useEvents';
import { useCreateHold } from '../../hooks/useTicketing';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatCurrency } from '../../utils';
import {
  Clock, MapPin, ArrowLeft, AlertCircle, Users,
  ChevronLeft, ChevronRight, CheckCircle2,
  Sparkles, Crown, ShieldAlert, Armchair, Footprints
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
  const [quantity, setQuantity] = useState<number>(1);
  const [showLayoutMap, setShowLayoutMap] = useState<boolean>(false);

  const createHoldMutation = useCreateHold();

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="space-y-3">
          <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        </div>
      </div>
    );
  }

  // Error state
  if (isError || !event) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Event Tidak Ditemukan</h2>
        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
          Event yang Anda cari tidak tersedia atau telah dihapus.
        </p>
        <Link to="/events" className="text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          ← Kembali ke katalog event
        </Link>
      </div>
    );
  }

  const activeScheduleId = selectedScheduleId || schedules?.[0]?.id;
  const categoryList: TicketCategory[] = categories || [];
  const currentCategory = categoryList[activeCategoryIndex] || categoryList[0];
  const activeColor = currentCategory?.color || 'blue';
  const theme = colorThemes[activeColor] || colorThemes.blue;

  const isNonVisitor = isAuthenticated && user && user.role !== 'VISITOR';

  const handleNextCategory = () => {
    if (activeCategoryIndex < categoryList.length - 1) {
      setActiveCategoryIndex((prev) => prev + 1);
    } else {
      setActiveCategoryIndex(0);
    }
  };

  const handlePrevCategory = () => {
    if (activeCategoryIndex > 0) {
      setActiveCategoryIndex((prev) => prev - 1);
    } else {
      setActiveCategoryIndex(categoryList.length - 1);
    }
  };

  const handleHoldTickets = () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: `/events/${id}` } });
      return;
    }

    if (isNonVisitor) {
      return;
    }

    if (!activeScheduleId || !currentCategory) return;

    createHoldMutation.mutate(
      {
        scheduleId: activeScheduleId,
        ticketCategoryId: currentCategory.id,
        quantity: quantity,
      },
      {
        onSuccess: (hold) => {
          navigate(`/checkout/${hold.id}`);
        },
      }
    );
  };

  const totalPrice = currentCategory ? currentCategory.price * quantity : 0;

  return (
    <div className="space-y-8 pb-16">
      {/* Breadcrumb */}
      <Link to="/events" className="inline-flex items-center space-x-1.5 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Katalog Events</span>
      </Link>

      {/* Hero Banner */}
      <div className="overflow-hidden rounded-3xl shadow-xl">
        <div className="relative h-64 sm:h-80 md:h-96 bg-gradient-to-br from-indigo-700 via-purple-700 to-pink-600">
          {event.bannerUrl ? (
            <img src={event.bannerUrl} alt={event.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="text-8xl opacity-20">🎪</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white backdrop-blur-md">
                {event.status}
              </span>
              {event.venue && (
                <span className="flex items-center space-x-1 rounded-full bg-black/40 px-3 py-1 text-xs font-medium text-slate-200 backdrop-blur-md">
                  <MapPin className="h-3 w-3" />
                  <span>{event.venue.name} – {event.venue.address}</span>
                </span>
              )}
            </div>
            <h1 className="text-3xl font-black text-white sm:text-4xl lg:text-5xl">{event.title}</h1>
            <p className="text-sm text-slate-300">
              📅 {fmtDate(event.startAt)} • ⏰ {fmtTime(event.startAt)} – {fmtTime(event.endAt)}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="grid gap-8 lg:grid-cols-3">
        {/* Left Column (2 Cols): Event Info & Schedules */}
        <div className="space-y-6 lg:col-span-2">
          {/* Schedules Selector */}
          {schedules && schedules.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center space-x-2 text-lg font-bold text-slate-900 dark:text-white">
                <Clock className="h-5 w-5 text-indigo-500" />
                <span>1. Pilih Jadwal Pertunjukan</span>
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Pilih sesi pertunjukan yang ingin Anda tonton:
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {schedules.map((sched) => (
                  <button
                    key={sched.id}
                    onClick={() => setSelectedScheduleId(sched.id)}
                    className={`flex items-center justify-between rounded-xl border p-4 text-left transition-all ${
                      selectedScheduleId === sched.id
                        ? 'border-indigo-600 bg-indigo-50/70 shadow-sm ring-2 ring-indigo-300 dark:border-indigo-500 dark:bg-indigo-950/40 dark:ring-indigo-900'
                        : 'border-slate-200 bg-slate-50 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-800/50'
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{sched.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {fmtTime(sched.startTime)} – {fmtTime(sched.endTime)}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      TERSEDIA
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Ticket Category Selector (Slide / Carousel) */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md dark:border-slate-800 dark:bg-slate-900 space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center space-x-2 text-xl font-black text-slate-900 dark:text-white">
                  <Sparkles className="h-6 w-6 text-pink-500" />
                  <span>2. Pilih Kategori Tiket</span>
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Geser kartu kategori untuk memilih area tiket impian Anda:
                </p>
              </div>

              {/* Navigation Arrows */}
              {categoryList.length > 1 && (
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handlePrevCategory}
                    aria-label="Kategori Sebelumnya"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    onClick={handleNextCategory}
                    aria-label="Kategori Berikutnya"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              )}
            </div>

            {/* Slide Category Card */}
            {isCategoriesLoading ? (
              <div className="h-64 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
            ) : currentCategory ? (
              <div className={`relative overflow-hidden rounded-2xl border-2 ${theme.border} bg-gradient-to-br ${theme.bg} p-6 shadow-xl ${theme.glow} transition-all duration-300`}>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/40 pb-4 dark:border-slate-700/40">
                  <div className="flex items-center space-x-3">
                    <span className={`inline-flex items-center space-x-1.5 rounded-full px-3.5 py-1 text-xs font-black uppercase tracking-wider ${theme.badge}`}>
                      {currentCategory.name.includes('Skybox') || currentCategory.name.includes('VIP') ? (
                        <Crown className="h-3.5 w-3.5" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      <span>{currentCategory.name}</span>
                    </span>
                    <span className={`inline-flex items-center space-x-1 rounded-full px-3 py-0.5 text-xs font-bold ${theme.pill}`}>
                      {currentCategory.posture === 'DUDUK' ? (
                        <>
                          <Armchair className="h-3.5 w-3.5" />
                          <span>DUDUK (Kursi Otomatis)</span>
                        </>
                      ) : (
                        <>
                          <Footprints className="h-3.5 w-3.5" />
                          <span>BERDIRI (Free Standing)</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="text-right">
                    <p className="text-2xl font-black text-slate-900 dark:text-white">
                      {formatCurrency(currentCategory.price)}
                    </p>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">per tiket</p>
                  </div>
                </div>

                {/* Section & Perks info */}
                <div className="mt-5 space-y-4">
                  <div className="flex items-start space-x-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                    <MapPin className="h-4 w-4 shrink-0 text-indigo-500 mt-0.5" />
                    <span>Area Lokasi: <span className="font-bold text-indigo-600 dark:text-indigo-400">{currentCategory.section || 'Main Arena'}</span></span>
                  </div>

                  <div className="rounded-xl bg-white/80 p-4 backdrop-blur-sm dark:bg-slate-900/80 space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Fasilitas & Keistimewaan</h4>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {currentCategory.perks || currentCategory.description || 'Akses masuk venue konser festival RamaiKan.'}
                    </p>
                  </div>

                  {/* System Auto-Assign Notice */}
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/40 dark:text-indigo-200 flex items-start space-x-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400 mt-0.5" />
                    <span>
                      {currentCategory.posture === 'DUDUK'
                        ? 'Sistem akan otomatis memilihkan nomor kursi terbaik yang saling berdampingan untuk Anda.'
                        : 'Tiket festival standing memberikan kebebasan bergerak di area panggung utama.'}
                    </span>
                  </div>

                  {/* Quota indicator */}
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 pt-2">
                    <span className="flex items-center space-x-1">
                      <Users className="h-3.5 w-3.5" />
                      <span>Kapasitas Kategori: {currentCategory.capacity} Tiket</span>
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Tersedia: {currentCategory.available} Tiket
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">Tidak ada kategori tiket tersedia.</p>
            )}

            {/* Carousel Dots Indicator */}
            {categoryList.length > 1 && (
              <div className="flex items-center justify-center space-x-2 pt-2">
                {categoryList.map((cat, idx) => (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategoryIndex(idx)}
                    className={`h-2.5 rounded-full transition-all ${
                      activeCategoryIndex === idx
                        ? 'w-8 bg-indigo-600 dark:bg-indigo-400'
                        : 'w-2.5 bg-slate-300 hover:bg-slate-400 dark:bg-slate-700'
                    }`}
                    title={cat.name}
                  />
                ))}
              </div>
            )}

            {/* Quick Category Tab Chips */}
            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-400 self-center mr-1">Kategori:</span>
              {categoryList.map((cat, idx) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryIndex(idx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    activeCategoryIndex === idx
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Event Description */}
          {event.description && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Tentang Event Ini</h3>
              <p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-400">{event.description}</p>
            </div>
          )}

          {/* Optional Venue Layout Map Toggle */}
          {seatMap && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <button
                onClick={() => setShowLayoutMap(!showLayoutMap)}
                className="flex w-full items-center justify-between text-left"
              >
                <div className="flex items-center space-x-2">
                  <span className="text-xl">🗺️</span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Denah Arena Venue</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Lihat visual layout panggung dan tribun stadion</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  {showLayoutMap ? 'Sembunyikan' : 'Lihat Denah'}
                </span>
              </button>

              {showLayoutMap && (
                <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                  <div className="rounded-xl bg-slate-900 p-4 text-center text-white">
                    <p className="text-xs font-black uppercase tracking-widest text-pink-400">▲ PANGGUNG UTAMA (MAIN STAGE) ▲</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs font-medium text-center sm:grid-cols-4">
                    <div className="rounded-lg bg-pink-100 p-3 text-pink-900 dark:bg-pink-950/60 dark:text-pink-300">
                      <p className="font-bold">CAT 1 Pink</p>
                      <p className="text-[10px]">Tribun Bawah Depan</p>
                    </div>
                    <div className="rounded-lg bg-yellow-100 p-3 text-yellow-900 dark:bg-yellow-950/60 dark:text-yellow-300">
                      <p className="font-bold">Festival Yellow</p>
                      <p className="text-[10px]">Front Pit Standing</p>
                    </div>
                    <div className="rounded-lg bg-purple-100 p-3 text-purple-900 dark:bg-purple-950/60 dark:text-purple-300">
                      <p className="font-bold">CAT 2 Purple</p>
                      <p className="text-[10px]">Tribun Sayap Barat</p>
                    </div>
                    <div className="rounded-lg bg-amber-100 p-3 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
                      <p className="font-bold">VIP Skybox</p>
                      <p className="text-[10px]">Lantai 2 VIP Lounge</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (1 Col): Order Summary & Checkout Action */}
        <div className="space-y-6">
          <div className="sticky top-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-6">
            <h3 className="text-lg font-black text-slate-900 dark:text-white">Ringkasan Pemesanan</h3>

            {/* Category Selected Pill */}
            {currentCategory && (
              <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Kategori Dipilih</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-black ${theme.badge}`}>
                    {currentCategory.name}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {currentCategory.section}
                </p>
                <div className="flex justify-between text-xs pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                  <span className="text-slate-500">Tipe:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {currentCategory.posture === 'DUDUK' ? 'Duduk (Nomor Kursi Auto)' : 'Berdiri (Free Standing)'}
                  </span>
                </div>
              </div>
            )}

            {/* Quantity Selector: 1 to 6 Tickets */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-bold text-slate-900 dark:text-white">
                  Jumlah Tiket
                </label>
                <span className="text-xs text-slate-500 dark:text-slate-400">Maks. 6 tiket</span>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-800/50">
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                  disabled={quantity <= 1}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-bold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-40 dark:bg-slate-700 dark:text-white"
                >
                  -
                </button>
                <span className="text-lg font-black text-slate-900 dark:text-white">
                  {quantity} <span className="text-xs font-normal text-slate-500">Tiket</span>
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((prev) => Math.min(6, prev + 1))}
                  disabled={quantity >= 6}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-lg font-bold text-slate-700 shadow-sm transition hover:bg-slate-100 disabled:opacity-40 dark:bg-slate-700 dark:text-white"
                >
                  +
                </button>
              </div>
            </div>

            {/* Price Calculation */}
            <div className="space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Harga Satuan</span>
                <span>{currentCategory ? formatCurrency(currentCategory.price) : 'Rp 0'}</span>
              </div>
              <div className="flex justify-between text-slate-600 dark:text-slate-400">
                <span>Jumlah</span>
                <span>× {quantity}</span>
              </div>
              <div className="flex justify-between text-base font-black text-slate-900 dark:text-white pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>Total Biaya</span>
                <span className="text-xl text-indigo-600 dark:text-indigo-400">
                  {formatCurrency(totalPrice)}
                </span>
              </div>
            </div>

            {/* Role Warning for Non-Visitors */}
            {isNonVisitor && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-900/60 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300 space-y-2">
                <div className="flex items-center space-x-2 font-bold">
                  <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>Akses Terbatas: Khusus Pengunjung</span>
                </div>
                <p>
                  Pembelian tiket hanya diperuntukkan bagi akun <strong>Pengunjung (VISITOR)</strong>. Anda saat ini login sebagai <strong>{user?.role}</strong>.
                </p>
              </div>
            )}

            {/* Error banner from mutation */}
            {createHoldMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(createHoldMutation.error as Error)?.message || 'Gagal memesan tiket. Silakan coba lagi.'}</span>
              </div>
            )}

            {/* Checkout Action Button */}
            {!isAuthenticated ? (
              <button
                onClick={() => navigate('/login', { state: { from: `/events/${id}` } })}
                className="w-full rounded-2xl bg-indigo-600 py-4 px-4 text-center text-sm font-bold text-white shadow-lg shadow-indigo-600/30 transition hover:bg-indigo-700"
              >
                Masuk Akun untuk Memesan Tiket
              </button>
            ) : isNonVisitor ? (
              <button
                disabled
                className="w-full cursor-not-allowed rounded-2xl bg-slate-200 py-4 px-4 text-center text-sm font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-500"
              >
                Hanya untuk Akun Visitor
              </button>
            ) : (
              <button
                onClick={handleHoldTickets}
                disabled={createHoldMutation.isPending || !currentCategory}
                className={`w-full rounded-2xl py-4 px-4 text-center text-sm font-bold transition shadow-lg disabled:opacity-50 ${theme.button}`}
              >
                {createHoldMutation.isPending ? (
                  <span>Mengunci {quantity} Tiket...</span>
                ) : (
                  <span>Lanjut Checkout ({quantity} Tiket) →</span>
                )}
              </button>
            )}

            <div className="text-center">
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                🔒 Pembayaran aman & tiket diterbitkan langsung dengan dynamic QR
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetailPage;
