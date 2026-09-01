import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useEvents } from '../../hooks/useEvents';
import {
  Calendar, MapPin, Clock, ChevronLeft, ChevronRight,
  AlertCircle, Search, Filter, Sparkles, ArrowRight,
  Music, UtensilsCrossed, BookOpen, Palette, Trophy
} from 'lucide-react';

const CATEGORIES = [
  { id: 'ALL', label: 'Semua Acara', icon: Sparkles },
  { id: 'MUSIC', label: 'Konser & Musik', icon: Music, keyword: 'musik|concert|festival|band' },
  { id: 'CULINARY', label: 'Kuliner & F&B', icon: UtensilsCrossed, keyword: 'kuliner|food|bazaar' },
  { id: 'WORKSHOP', label: 'Workshop & Seminar', icon: BookOpen, keyword: 'workshop|seminar|talkshow' },
  { id: 'EXHIBITION', label: 'Pameran & Ekspo', icon: Palette, keyword: 'pameran|art|expo' },
  { id: 'SPORTS', label: 'Olahraga & Turnamen', icon: Trophy, keyword: 'sport|lari|turnamen' },
];

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const EventsPage = () => {
  const [page, setPage] = useState(1);
  const limit = 18;
  const { data, isLoading, isError, error } = useEvents({ page, limit });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedDateFilter, setSelectedDateFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'SOONEST' | 'TITLE_ASC' | 'NEWEST'>('SOONEST');

  const pagination = data?.pagination;

  // Filter & Search Logic
  const filteredEvents = useMemo(() => {
    const rawEvents = data?.data ?? [];
    return rawEvents.filter((ev) => {
      // 1. Search Query filter (matches title, venue name, address, or date string)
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

      // 2. Category Tab Filter
      if (selectedCategory !== 'ALL') {
        const catObj = CATEGORIES.find((c) => c.id === selectedCategory);
        if (catObj?.keyword) {
          const regex = new RegExp(catObj.keyword, 'i');
          const isCatMatch = regex.test(ev.title) || (ev.description && regex.test(ev.description));
          if (!isCatMatch) return false;
        }
      }

      // 3. Date Range Filter
      if (selectedDateFilter === 'WEEKEND') {
        const evDate = new Date(ev.startAt);
        const day = evDate.getDay();
        if (day !== 0 && day !== 6) return false; // 0=Sun, 6=Sat
      } else if (selectedDateFilter === 'MONTH') {
        const evDate = new Date(ev.startAt);
        const now = new Date();
        if (evDate.getMonth() !== now.getMonth() || evDate.getFullYear() !== now.getFullYear()) {
          return false;
        }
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
  }, [data, searchQuery, selectedCategory, selectedDateFilter, sortBy]);

  // Loading skeleton
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-9 w-56 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="mt-2 h-5 w-80 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/60" />
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="overflow-hidden rounded-3xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="h-44 animate-pulse bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-3/4 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/2 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800/60" />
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
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Gagal Memuat Event</h2>
        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
          {(error as Error)?.message || 'Terjadi kesalahan saat memuat daftar event. Silakan coba lagi nanti.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="space-y-2">
        <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
          Jelajahi <span className="rainbow-text">Event & Konser</span>
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Temukan festival musik, konser band, turnamen, kuliner, dan workshop seru di seluruh Indonesia.
        </p>
      </div>

      {/* Search & Filter Bar Container */}
      <div className="glass-card rounded-3xl p-5 space-y-5">
        {/* Top Search & Filter Controls */}
        <div className="grid gap-3 md:grid-cols-12">
          {/* Main Search Input */}
          <div className="relative md:col-span-6">
            <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari berdasarkan judul event, nama venue, alamat, atau tanggal..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-2xl border border-slate-200/80 bg-white/70 pl-11 pr-4 py-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-white dark:placeholder:text-slate-500"
            />
          </div>

          {/* Date Filter */}
          <div className="md:col-span-3">
            <div className="relative">
              <Calendar className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={selectedDateFilter}
                onChange={(e) => setSelectedDateFilter(e.target.value)}
                className="w-full appearance-none rounded-2xl border border-slate-200/80 bg-white/70 pl-10 pr-8 py-3 text-xs sm:text-sm font-medium text-slate-900 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-white"
              >
                <option value="ALL">Semua Waktu Acara</option>
                <option value="WEEKEND">Akhir Pekan (Sabtu & Minggu)</option>
                <option value="MONTH">Bulan Ini</option>
              </select>
            </div>
          </div>

          {/* Sort Filter */}
          <div className="md:col-span-3">
            <div className="relative">
              <Filter className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="w-full appearance-none rounded-2xl border border-slate-200/80 bg-white/70 pl-10 pr-8 py-3 text-xs sm:text-sm font-medium text-slate-900 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-white"
              >
                <option value="SOONEST">Urutkan: Tanggal Terdekat</option>
                <option value="NEWEST">Urutkan: Terbaru</option>
                <option value="TITLE_ASC">Urutkan: Judul (A – Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Pills Navigation */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-1 pt-1 no-scrollbar">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`flex shrink-0 items-center space-x-1.5 rounded-2xl px-4 py-2 text-xs font-bold transition-all ${
                  isSelected
                    ? 'bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white shadow-md shadow-purple-500/20 scale-105'
                    : 'border border-slate-200 bg-white/60 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filter Stats */}
      <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
        <span>Menampilkan {filteredEvents.length} event pilihan</span>
        {(searchQuery || selectedCategory !== 'ALL' || selectedDateFilter !== 'ALL') && (
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setSelectedDateFilter('ALL');
            }}
            className="text-indigo-600 hover:underline dark:text-indigo-400"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* Event Grid */}
      {filteredEvents.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <Search className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Tidak Ada Event yang Sesuai</h3>
          <p className="mx-auto max-w-sm text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Coba ubah kata kunci pencarian atau pilih kategori lain untuk melihat acara lainnya.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((event) => (
            <Link
              key={event.id}
              to={`/events/${event.id}`}
              className="glass-card rounded-3xl overflow-hidden flex flex-col group transition-all duration-300 hover:scale-[1.02]"
            >
              {/* Event Banner */}
              <div className="relative h-48 bg-gradient-to-tr from-indigo-900 via-purple-900 to-pink-900 overflow-hidden">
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                
                {/* Status Tag */}
                <div className="absolute top-3 right-3">
                  <span className="rounded-full bg-white/20 backdrop-blur-md px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white border border-white/20">
                    {event.status}
                  </span>
                </div>

                {/* Event Category Tag */}
                <div className="absolute top-3 left-3">
                  <span className="rounded-full bg-indigo-600/80 backdrop-blur-md px-3 py-1 text-[10px] font-bold text-white">
                    Konser Musik & Festival
                  </span>
                </div>

                {/* Title on Banner */}
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <h3 className="font-black text-lg sm:text-xl line-clamp-1 group-hover:text-pink-300 transition-colors">
                    {event.title}
                  </h3>
                </div>
              </div>

              {/* Event Body Info */}
              <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
                <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center space-x-2">
                    <Calendar className="h-4 w-4 text-indigo-500 shrink-0" />
                    <span className="font-bold text-slate-800 dark:text-slate-200">{formatDate(event.startAt)}</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-purple-500 shrink-0" />
                    <span>{formatTime(event.startAt)} – {formatTime(event.endAt)} WIB</span>
                  </div>
                  {event.venue && (
                    <div className="flex items-center space-x-2">
                      <MapPin className="h-4 w-4 text-pink-500 shrink-0" />
                      <span className="truncate">{event.venue.name} · {event.venue.address}</span>
                    </div>
                  )}
                </div>

                {event.description && (
                  <p className="line-clamp-2 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {event.description}
                  </p>
                )}

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 block">Kategori Tiket</span>
                    <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">VIP Skybox & Seated / Standing</span>
                  </div>
                  <span className="flex items-center space-x-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-pink-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-md group-hover:opacity-90 transition">
                    <span>Detail</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center space-x-3 pt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Halaman {page} dari {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default EventsPage;
