import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useEvents } from '../../hooks/useEvents';
import useAuthStore from '../../stores/useAuthStore';
import useFavoriteStore from '../../stores/useFavoriteStore';
import {
  Calendar, MapPin, Clock, ChevronLeft, ChevronRight, ChevronDown,
  AlertCircle, Search, Filter, Sparkles, ArrowRight,
  Music, UtensilsCrossed, BookOpen, Palette, Trophy,
  X, LayoutGrid, Heart, CheckCircle2
} from 'lucide-react';

const CATEGORIES = [
  { id: 'ALL', label: 'Semua Acara', icon: Sparkles },
  { id: 'CONCERT', label: 'Konser & Musik', icon: Music },
  { id: 'CULINARY', label: 'Kuliner & F&B', icon: UtensilsCrossed },
  { id: 'WORKSHOP', label: 'Workshop & Seminar', icon: BookOpen },
  { id: 'EXHIBITION', label: 'Pameran & Ekspo', icon: Palette },
  { id: 'SPORTS', label: 'Olahraga & Turnamen', icon: Trophy },
];

export const normalizeCategory = (cat?: string): string => {
  if (!cat) return 'CONCERT';
  const c = cat.toUpperCase();
  if (c === 'MUSIC' || c === 'CONCERT' || c.includes('MUSIK') || c.includes('KONSER')) return 'CONCERT';
  if (c === 'CULINARY' || c.includes('KULINER') || c.includes('FOOD') || c.includes('F&B')) return 'CULINARY';
  if (c === 'WORKSHOP' || c.includes('SEMINAR') || c.includes('TRAINING')) return 'WORKSHOP';
  if (c === 'EXHIBITION' || c.includes('PAMERAN') || c.includes('EXPO')) return 'EXHIBITION';
  if (c === 'SPORTS' || c.includes('OLAHRAGA') || c.includes('SPORT')) return 'SPORTS';
  return c;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const EventsPage = () => {
  const { isAuthenticated } = useAuthStore();
  const { isFavorited, toggleFavorite, toastMessage, clearToast } = useFavoriteStore();
  const [page, setPage] = useState(1);
  const limit = 18;
  const { data, isLoading, isError, error } = useEvents({ page, limit });

  // Grid Multiplier State (1x = max 3 cols, 2x = max 6 cols)
  const [gridMultiplier, setGridMultiplier] = useState<1 | 2>(() => {
    const saved = localStorage.getItem('ramai_events_grid_multiplier');
    return saved === '2' ? 2 : 1;
  });

  const handleSetGridMultiplier = (multiplier: 1 | 2) => {
    setGridMultiplier(multiplier);
    localStorage.setItem('ramai_events_grid_multiplier', String(multiplier));
  };
  const is2x = gridMultiplier === 2;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedDateFilter, setSelectedDateFilter] = useState<'ALL' | 'WEEKEND' | 'MONTH' | 'SPECIFIC'>('ALL');
  const [selectedSpecificDate, setSelectedSpecificDate] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<'SOONEST' | 'TITLE_ASC' | 'NEWEST'>('SOONEST');

  // Calendar Modal State
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calendarViewDate, setCalendarViewDate] = useState(new Date(2026, 8, 1)); // Default to Sept 2026 for event context

  const pagination = data?.pagination;
  const rawEvents = data?.data;

  // Extract all unique dates with events for calendar indicators
  const eventDateStrings = useMemo(() => {
    const set = new Set<string>();
    (rawEvents || []).forEach((ev) => {
      const d = new Date(ev.startAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      set.add(key);
    });
    return set;
  }, [rawEvents]);

  // Filter & Search Logic
  const filteredEvents = useMemo(() => {
    const list = rawEvents || [];
    return list.filter((ev) => {
      // 1. Search Query filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const titleMatch = ev.title.toLowerCase().includes(q);
        const venueMatch = ev.venue
          ? ev.venue.name.toLowerCase().includes(q) || ev.venue.address.toLowerCase().includes(q)
          : false;
        const dateMatch = formatDate(ev.startAt).toLowerCase().includes(q);
        const timeMatch = formatTime(ev.startAt).toLowerCase().includes(q);

        if (!titleMatch && !venueMatch && !dateMatch && !timeMatch) {
          return false;
        }
      }

      // 2. Category Tab Filter (Exact matching, no keyword collision)
      if (selectedCategory !== 'ALL') {
        const evCat = normalizeCategory(ev.category);
        if (evCat !== selectedCategory) return false;
      }

      // 3. Date Range / Specific Date Filter
      if (selectedDateFilter === 'WEEKEND') {
        const evDate = new Date(ev.startAt);
        const day = evDate.getDay();
        if (day !== 0 && day !== 6) return false;
      } else if (selectedDateFilter === 'MONTH') {
        const evDate = new Date(ev.startAt);
        const now = new Date(2026, 8, 1);
        if (evDate.getMonth() !== now.getMonth() || evDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
      } else if (selectedDateFilter === 'SPECIFIC' && selectedSpecificDate) {
        const evDate = new Date(ev.startAt);
        const evKey = `${evDate.getFullYear()}-${String(evDate.getMonth() + 1).padStart(2, '0')}-${String(evDate.getDate()).padStart(2, '0')}`;
        if (evKey !== selectedSpecificDate) return false;
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'SOONEST') {
        return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
      }
      if (sortBy === 'TITLE_ASC') {
        return a.title.localeCompare(b.title);
      }
      return new Date(b.startAt).getTime() - new Date(a.startAt).getTime();
    });
  }, [rawEvents, searchQuery, selectedCategory, selectedDateFilter, selectedSpecificDate, sortBy]);

  // Calendar Grid Builder Helpers
  const year = calendarViewDate.getFullYear();
  const month = calendarViewDate.getMonth();
  const monthName = calendarViewDate.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const handlePrevMonth = () => setCalendarViewDate(new Date(year, month - 1, 1));
  const handleNextMonth = () => setCalendarViewDate(new Date(year, month + 1, 1));

  const handleSelectCalendarDay = (day: number) => {
    const formatted = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    setSelectedSpecificDate(formatted);
    setSelectedDateFilter('SPECIFIC');
    setIsCalendarOpen(false);
  };

  const handleResetDate = () => {
    setSelectedDateFilter('ALL');
    setSelectedSpecificDate(null);
    setIsCalendarOpen(false);
  };

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-9 w-56 animate-pulse rounded-lg bg-[#ede0ca] dark:bg-[#2d1218]" />
          <div className="mt-2 h-5 w-80 animate-pulse rounded-lg bg-[#f5eedc] dark:bg-[#200c10]" />
        </div>
        <div className={is2x ? "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`overflow-hidden rounded-2xl ${is2x ? 'sm:rounded-2xl' : 'sm:rounded-3xl'} border border-[#ebdcc4] bg-[#fffdf8] dark:border-[#381015] dark:bg-[#1a0a0d]`}>
              <div className={`${is2x ? 'h-28 sm:h-32' : 'h-44'} animate-pulse bg-[#ede0ca] dark:bg-[#2d1218]`} />
              <div className={`space-y-2 ${is2x ? 'p-2.5 sm:p-3' : 'p-5 space-y-3'}`}>
                <div className="h-4 w-3/4 animate-pulse rounded-md bg-[#ede0ca] dark:bg-[#2d1218]" />
                <div className="h-3 w-1/2 animate-pulse rounded-md bg-[#f5eedc] dark:bg-[#200c10]" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Error state
  if (isError) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-[#2c1710] dark:text-[#fff8eb]">Gagal Memuat Event</h2>
        <p className="max-w-md text-sm text-[#7a5c48] dark:text-[#decbaa]">
          {(error as Error)?.message || 'Terjadi kesalahan saat memuat daftar event. Silakan coba lagi nanti.'}
        </p>
      </div>
    );
  }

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

      {/* Header Banner */}
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-[#2c1710] dark:text-[#fff8eb]">
          Jelajahi <span className="rainbow-text">Event & Konser</span>
        </h1>
        <p className="text-sm text-[#7a5c48] dark:text-[#decbaa]">
          Temukan festival musik, konser band, turnamen, kuliner, dan workshop seru di seluruh Indonesia.
        </p>
      </div>

      {/* Search & Filter Bar Container */}
      <div className="glass-card rounded-3xl p-3.5 sm:p-5 space-y-3.5 sm:space-y-5 border border-[#ebdcc4]/80 dark:border-[#381015]/80">
        {/* Top Search & Filter Controls */}
        <div className="grid grid-cols-2 md:grid-cols-12 gap-2.5 sm:gap-3">
          {/* Main Search Input */}
          <div className="relative col-span-2 md:col-span-6">
            <Search className="absolute left-3.5 sm:left-4 top-1/2 h-4 sm:h-5 w-4 sm:w-5 -translate-y-1/2 text-[#a88d7b]" />
            <input
              type="text"
              placeholder="Cari berdasarkan judul event, nama venue, alamat..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-[#ebdcc4]/90 bg-[#fffdfa]/80 pl-10 sm:pl-11 pr-4 py-2.5 sm:py-3 text-xs sm:text-sm font-medium text-[#2c1710] placeholder:text-[#a88d7b] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 dark:border-[#45141b]/90 dark:bg-[#200c10]/80 dark:text-white dark:placeholder:text-[#8c715e]"
            />
          </div>

          {/* Date Filter Button with Calendar Popup */}
          <div className="col-span-1 md:col-span-3">
            <button
              type="button"
              onClick={() => setIsCalendarOpen(true)}
              className="flex w-full items-center justify-between rounded-2xl border border-[#ebdcc4]/90 bg-[#fffdfa]/80 px-3 sm:px-4 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-[#2c1710] dark:border-[#45141b]/90 dark:bg-[#200c10]/80 dark:text-white hover:border-red-500 transition active:scale-95 shadow-2xs group"
            >
              <span className="truncate text-left text-[#422006] dark:text-[#fdf0cf]">
                {selectedDateFilter === 'ALL'
                  ? 'Semua Waktu'
                  : selectedDateFilter === 'WEEKEND'
                  ? 'Akhir Pekan'
                  : selectedDateFilter === 'MONTH'
                  ? 'Bulan Ini'
                  : selectedSpecificDate
                  ? new Date(selectedSpecificDate).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
                  : 'Pilih Tanggal'}
              </span>
              <Calendar className="h-4 w-4 text-red-500 shrink-0 ml-1.5 transition-transform group-hover:scale-110" />
            </button>
          </div>

          {/* Sort / Filter Select */}
          <div className="col-span-1 md:col-span-3">
            <div className="relative">
              <Filter className="absolute left-2.5 sm:left-3.5 top-1/2 h-3.5 sm:h-4 w-3.5 sm:w-4 -translate-y-1/2 text-[#a88d7b] pointer-events-none" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="w-full appearance-none rounded-2xl border border-[#ebdcc4]/90 bg-[#fffdfa]/80 pl-7 sm:pl-9 pr-7 sm:pr-8 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold text-[#422006] dark:border-[#45141b]/90 dark:bg-[#200c10]/80 dark:text-[#fdf0cf] shadow-2xs truncate cursor-pointer hover:border-red-500 transition"
              >
                <option value="SOONEST">Filter: Terdekat</option>
                <option value="NEWEST">Filter: Terbaru</option>
                <option value="TITLE_ASC">Filter: A – Z</option>
              </select>
              <ChevronDown className="absolute right-2.5 sm:right-3 top-1/2 h-3.5 sm:h-4 w-3.5 sm:w-4 -translate-y-1/2 text-[#a88d7b] pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Category Pills Navigation with Diverse Popcorn Tones */}
        <div className="flex items-center space-x-2 overflow-x-auto py-2 px-1 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex shrink-0 items-center space-x-1.5 rounded-2xl px-4 py-2 text-xs font-bold transition-all duration-200 active:scale-95 ${
                  isSelected
                    ? 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/25 ring-2 ring-red-500/30 font-black'
                    : 'border border-[#ebdcc4] bg-[#fffdf8]/80 text-[#5a3825] hover:bg-[#f7edd9] hover:text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10]/80 dark:text-[#decbaa] dark:hover:bg-[#2d1218]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Stats & Grid Multiplier Controls - Space between: Teks di kiri, Tombol Grid di ujung kanan */}
      <div className="flex items-center justify-between gap-2.5 sm:gap-3 text-xs font-bold text-[#7a5c48] dark:text-[#decbaa] px-1 py-1">
        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
          <span>Menampilkan {filteredEvents.length} event pilihan</span>

          {(searchQuery || selectedCategory !== 'ALL' || selectedDateFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('ALL');
                setSelectedDateFilter('ALL');
                setSelectedSpecificDate(null);
              }}
              className="text-red-600 hover:underline dark:text-amber-400 font-bold cursor-pointer"
            >
              Reset Semua Filter
            </button>
          )}
        </div>

        {/* Single Grid Toggle Button: Diposisikan di ujung kanan */}
        <button
          type="button"
          onClick={() => handleSetGridMultiplier(gridMultiplier === 1 ? 2 : 1)}
          className={`flex h-8 w-8 items-center justify-center rounded-xl border transition-all duration-300 active:scale-95 shrink-0 cursor-pointer ${
            gridMultiplier === 2
              ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-red-500/40 shadow-md shadow-red-500/25'
              : 'bg-white text-[#5a3825] border-[#ebdcc4] shadow-xs hover:border-red-400 hover:text-red-600 dark:bg-[#200c10] dark:text-[#decbaa] dark:border-[#45141b] dark:hover:border-red-500/60'
          }`}
          aria-label={gridMultiplier === 2 ? 'Grid 2x' : 'Grid 1x'}
          title={gridMultiplier === 2 ? 'Grid 2x Aktif (Klik untuk beralih ke biasa)' : 'Grid Biasa Aktif (Klik untuk beralih ke 2x)'}
        >
          <LayoutGrid className="h-4 w-4" />
        </button>
      </div>

      {/* Events Grid */}
      {filteredEvents.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400 text-3xl">
            🎪
          </div>
          <h3 className="text-lg font-bold text-[#2c1710] dark:text-[#fff8eb]">Tidak Ada Event yang Sesuai</h3>
          <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] max-w-sm mx-auto">
            Coba ubah kata kunci pencarian, kategori, atau reset filter tanggal untuk melihat event lainnya.
          </p>
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedDateFilter('ALL');
              setSelectedSpecificDate(null);
            }}
            className="rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-6 py-2.5 text-xs font-bold text-white shadow hover:opacity-95"
          >
            Tampilkan Semua Acara
          </button>
        </div>
      ) : (
        /* Event Grid: 1x (1-2-3 cols) OR 2x (2-4-6 cols) */
        <div className={is2x ? "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"}>
          {filteredEvents.map((event) => (
            <div
              key={event.id}
              className={`glass-card rounded-2xl ${is2x ? 'sm:rounded-2xl' : 'sm:rounded-3xl'} overflow-hidden flex flex-col group transition-all duration-300 hover:scale-[1.02] border border-[#ebdcc4]/80 dark:border-[#381015]/80`}
            >
              {/* Event Banner */}
              <div className={`relative ${is2x ? 'h-28 sm:h-32' : 'h-48'} bg-gradient-to-tr from-red-950 via-rose-900 to-amber-950 overflow-hidden`}>
                {event.bannerUrl ? (
                  <img
                    src={event.bannerUrl}
                    alt={event.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className={`flex h-full items-center justify-center ${is2x ? 'text-3xl' : 'text-5xl'} opacity-40`}>
                    🎪
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                {/* Status & Badge */}
                <div className="absolute top-2.5 left-2.5 flex items-center space-x-1">
                  <span className={`rounded-full bg-red-600/90 backdrop-blur-md ${is2x ? 'px-1.5 py-0.5 text-[8px]' : 'px-2.5 py-1 text-[10px]'} font-black uppercase tracking-wider text-white shadow-xs truncate`}>
                    {is2x ? 'Festival' : 'Konser Musik & Festival'}
                  </span>
                </div>

                <div className="absolute top-2.5 right-2.5 flex items-center space-x-1.5 z-10">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      toggleFavorite(event.id, isAuthenticated);
                    }}
                    title={isFavorited(event.id) ? 'Hapus dari Wishlist / Favorit' : 'Simpan ke Wishlist / Favorit'}
                    className={`flex items-center justify-center rounded-full backdrop-blur-md shadow-md transition-all duration-200 ${
                      is2x ? 'h-6 w-6' : 'h-8 w-8'
                    } ${
                      isFavorited(event.id)
                        ? 'bg-rose-600 text-white scale-105 shadow-rose-600/40'
                        : 'bg-black/45 text-white hover:bg-rose-600 hover:text-white'
                    }`}
                  >
                    <Heart className={`${is2x ? 'h-3 w-3' : 'h-4 w-4'} ${isFavorited(event.id) ? 'fill-white' : ''}`} />
                  </button>

                  <span className={`rounded-full backdrop-blur-md ${is2x ? 'px-1.5 py-0.5 text-[8px]' : 'px-2.5 py-1 text-[10px]'} font-black uppercase tracking-wider text-white border truncate ${
                    (event.endAt && new Date(event.endAt).getTime() < Date.now()) || event.status === 'COMPLETED'
                      ? 'bg-zinc-800/80 border-zinc-500/50 text-zinc-300'
                      : event.status === 'PUBLISHED'
                      ? 'bg-emerald-600/80 border-emerald-400/50'
                      : 'bg-black/45 border-white/20'
                  }`}>
                    {(event.endAt && new Date(event.endAt).getTime() < Date.now()) || event.status === 'COMPLETED'
                      ? 'TELAH BERAKHIR'
                      : event.status}
                  </span>
                </div>

                <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                  <h2 className={`${is2x ? 'text-xs sm:text-sm' : 'text-xl'} font-black line-clamp-1 group-hover:text-amber-300 transition-colors`}>
                    {event.title}
                  </h2>
                </div>
              </div>

              {/* Event Details Body */}
              <div className={`${is2x ? 'p-2.5 sm:p-3 space-y-2' : 'p-5 space-y-4'} flex-1 flex flex-col justify-between`}>
                <div className={`${is2x ? 'space-y-1 text-[10px] sm:text-[11px]' : 'space-y-2.5 text-xs'} text-[#7a5c48] dark:text-[#decbaa]`}>
                  <div className="flex items-center space-x-1.5">
                    <Calendar className={`${is2x ? 'h-3 w-3' : 'h-4 w-4'} text-red-500 shrink-0`} />
                    <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] truncate">
                      {formatDate(event.startAt)}
                    </span>
                  </div>

                  <div className="flex items-center space-x-1.5">
                    <Clock className={`${is2x ? 'h-3 w-3' : 'h-4 w-4'} text-amber-600 shrink-0`} />
                    <span className="truncate">{formatTime(event.startAt)} – {formatTime(event.endAt)} WIB</span>
                  </div>

                  {event.venue && (
                    <div className="flex items-center space-x-1.5">
                      <MapPin className={`${is2x ? 'h-3 w-3' : 'h-4 w-4'} text-rose-500 shrink-0`} />
                      <span className="line-clamp-1">{event.venue.name}</span>
                    </div>
                  )}

                  {!is2x && event.description && (
                    <p className="text-[11px] text-[#8c715e] dark:text-[#a88d7b] line-clamp-2 pt-1 border-t border-[#f0e4cf] dark:border-[#381015]/80">
                      {event.description}
                    </p>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="pt-2 sm:pt-3 border-t border-[#f0e4cf] dark:border-[#381015]/80 flex items-center justify-between gap-1">
                  {!is2x ? (
                    <div>
                      <span className="text-[10px] font-bold text-[#a88d7b] block">Kategori Acara</span>
                      <span className="text-xs font-black text-red-600 dark:text-amber-400 truncate block">
                        {CATEGORIES.find((c) => c.id === normalizeCategory(event.category))?.label || 'Konser & Musik'}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[9px] font-black text-red-600 dark:text-amber-400 truncate">
                      {CATEGORIES.find((c) => c.id === normalizeCategory(event.category))?.label || 'Tiket Resmi'}
                    </span>
                  )}

                  <Link
                    to={`/events/${event.id}`}
                    className={`flex items-center space-x-1 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 ${
                      is2x ? 'px-2 py-1 text-[10px]' : 'px-4 py-2 text-xs'
                    } font-black text-white shadow-md shadow-red-500/20 hover:opacity-95 active:scale-95 transition shrink-0`}
                  >
                    <span>{is2x ? 'Beli' : 'Detail'}</span>
                    <ArrowRight className={`${is2x ? 'h-2.5 w-2.5' : 'h-3.5 w-3.5'}`} />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination Controls */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center space-x-2 pt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] transition hover:bg-[#f7edd9] disabled:opacity-30 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold text-[#7a5c48] dark:text-[#decbaa] px-3">
            Halaman {page} dari {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] transition hover:bg-[#f7edd9] disabled:opacity-30 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Interactive Calendar Date Picker Modal Popup */}
      {/* ========================================================================= */}
      {isCalendarOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-fadeIn">
          <div className="relative w-full max-w-md rounded-3xl glass-card p-6 shadow-2xl space-y-5 border border-[#ebdcc4] dark:border-[#45141b]">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#f0e4cf] dark:border-[#381015]/80 pb-3">
              <div className="flex items-center space-x-2">
                <Calendar className="h-5 w-5 text-red-600 dark:text-amber-400" />
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Pilih Tanggal Acara
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCalendarOpen(false)}
                className="rounded-full p-1 text-[#a88d7b] hover:bg-[#f7edd9] hover:text-[#2c1710] dark:hover:bg-[#2d1218] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Quick Filter Buttons */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedDateFilter('ALL');
                  setSelectedSpecificDate(null);
                  setIsCalendarOpen(false);
                }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  selectedDateFilter === 'ALL'
                    ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                    : 'bg-[#f7edd9] text-[#5a3825] dark:bg-[#200c10] dark:text-[#decbaa]'
                }`}
              >
                Semua Tanggal
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateFilter('WEEKEND');
                  setSelectedSpecificDate(null);
                  setIsCalendarOpen(false);
                }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  selectedDateFilter === 'WEEKEND'
                    ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                    : 'bg-[#f7edd9] text-[#5a3825] dark:bg-[#200c10] dark:text-[#decbaa]'
                }`}
              >
                Akhir Pekan
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedDateFilter('MONTH');
                  setSelectedSpecificDate(null);
                  setIsCalendarOpen(false);
                }}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  selectedDateFilter === 'MONTH'
                    ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white shadow-xs'
                    : 'bg-[#f7edd9] text-[#5a3825] dark:bg-[#200c10] dark:text-[#decbaa]'
                }`}
              >
                Bulan Ini
              </button>
            </div>

            {/* Month & Year Navigation */}
            <div className="flex items-center justify-between px-2">
              <span className="text-sm font-black capitalize text-[#2c1710] dark:text-[#fff8eb]">
                {monthName}
              </span>
              <div className="flex items-center space-x-1">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="rounded-xl p-1.5 text-[#5a3825] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#2d1218]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="rounded-xl p-1.5 text-[#5a3825] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#2d1218]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Calendar Day Header */}
            <div className="grid grid-cols-7 text-center text-[11px] font-black text-[#a88d7b] dark:text-[#8c715e] uppercase">
              <span>Min</span>
              <span>Sen</span>
              <span>Sel</span>
              <span>Rab</span>
              <span>Kam</span>
              <span>Jum</span>
              <span>Sab</span>
            </div>

            {/* Calendar Days Grid */}
            <div className="grid grid-cols-7 gap-1">
              {/* Empty placeholder cells for offset */}
              {Array.from({ length: firstDayOfMonth }).map((_, i) => (
                <div key={`empty-${i}`} className="h-9" />
              ))}

              {/* Month Days */}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const dayNum = i + 1;
                const dayDateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
                const isSelected = selectedSpecificDate === dayDateKey;
                const hasEvent = eventDateStrings.has(dayDateKey);

                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => handleSelectCalendarDay(dayNum)}
                    className={`relative flex h-9 flex-col items-center justify-center rounded-xl text-xs font-bold transition ${
                      isSelected
                        ? 'bg-gradient-to-tr from-red-600 to-amber-500 text-white shadow-md shadow-red-500/30 font-black scale-105'
                        : hasEvent
                        ? 'bg-red-100 text-red-900 dark:bg-red-950/80 dark:text-red-300 font-black ring-1 ring-red-400/50'
                        : 'text-[#422006] hover:bg-[#f7edd9] dark:text-[#decbaa] dark:hover:bg-[#2d1218]'
                    }`}
                  >
                    <span>{dayNum}</span>
                    {hasEvent && !isSelected && (
                      <span className="absolute bottom-1 h-1.5 w-1.5 rounded-full bg-red-500" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Calendar Footer Info */}
            <div className="flex items-center justify-between pt-2 border-t border-[#f0e4cf] dark:border-[#381015]/80 text-[11px] text-[#7a5c48]">
              <div className="flex items-center space-x-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                <span>Ada Konser / Acara</span>
              </div>
              <button
                type="button"
                onClick={handleResetDate}
                className="font-bold text-red-600 hover:underline dark:text-amber-400"
              >
                Reset Tanggal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EventsPage;
