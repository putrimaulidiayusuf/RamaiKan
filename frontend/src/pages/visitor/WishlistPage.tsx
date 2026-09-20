import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useFavorites } from '../../hooks/useFavorites';
import useFavoriteStore from '../../stores/useFavoriteStore';
import useAuthStore from '../../stores/useAuthStore';
import {
  Heart, Calendar, MapPin, Clock, ArrowRight,
  Search, Compass, AlertCircle,
  Ticket, CheckCircle2, X
} from 'lucide-react';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const WishlistPage = () => {
  const { isAuthenticated } = useAuthStore();
  const [page] = useState(1);
  const limit = 24;
  const { data, isLoading, isError, refetch } = useFavorites(page, limit);
  const { removeFavorite, toastMessage, clearToast, fetchFavoriteIds } = useFavoriteStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'SOONEST' | 'TITLE_ASC' | 'NEWEST'>('SOONEST');

  useEffect(() => {
    if (isAuthenticated) {
      fetchFavoriteIds();
    }
  }, [isAuthenticated, fetchFavoriteIds]);

  const rawFavorites = data?.data;

  // Filter & sort
  const filteredFavorites = useMemo(() => {
    const list = rawFavorites || [];
    return list
      .filter((fav) => {
        if (!fav.event) return false;
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        const titleMatch = fav.event.title.toLowerCase().includes(q);
        const venueMatch = fav.event.venue
          ? fav.event.venue.name.toLowerCase().includes(q) || fav.event.venue.address.toLowerCase().includes(q)
          : false;
        return titleMatch || venueMatch;
      })
      .sort((a, b) => {
        if (!a.event || !b.event) return 0;
        if (sortBy === 'SOONEST') {
          return new Date(a.event.startAt).getTime() - new Date(b.event.startAt).getTime();
        }
        if (sortBy === 'TITLE_ASC') {
          return a.event.title.localeCompare(b.event.title);
        }
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [rawFavorites, searchQuery, sortBy]);

  const totalWishlisted = rawFavorites?.length || 0;

  const nextUpcomingEvent = useMemo(() => {
    const list = rawFavorites || [];
    if (list.length === 0) return null;
    const now = new Date('2026-09-01T00:00:00Z').getTime();
    const sorted = [...list]
      .filter((f) => f.event && new Date(f.event.startAt).getTime() > now)
      .sort((a, b) => new Date(a.event.startAt).getTime() - new Date(b.event.startAt).getTime());
    return sorted[0]?.event || list[0]?.event || null;
  }, [rawFavorites]);

  const handleRemove = async (eventId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    await removeFavorite(eventId);
    refetch();
  };

  return (
    <div className="space-y-8 animate-fadeIn pb-12">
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

      {/* Hero Header Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-rose-700 via-red-600 to-amber-500 p-6 sm:p-10 text-white shadow-2xl border border-red-500/30 dark:from-red-950 dark:via-rose-950 dark:to-amber-950">
        <div className="lembayung-aura -right-12 -top-12 h-64 w-64 opacity-30" />
        <div className="relative z-10 max-w-3xl space-y-3 sm:space-y-4">
          <div className="flex items-center space-x-2">
            <span className="flex items-center space-x-1.5 rounded-full bg-white/20 px-3.5 py-1 text-xs font-black uppercase tracking-wider backdrop-blur-md text-[#fffef0]">
              <Heart className="h-3.5 w-3.5 fill-rose-300 text-rose-300" />
              <span>Wishlist & Favorit Saya</span>
            </span>
            <span className="rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200 backdrop-blur-md">
              {totalWishlisted} Acara Disimpan
            </span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white leading-tight">
            Koleksi Konser & Festival Impian Anda
          </h1>

          <p className="text-xs sm:text-sm text-red-50 sm:leading-relaxed max-w-2xl opacity-95">
            Daftar acara yang Anda tandai sebagai favorit. Pantau jadwal pelaksanaan, pantau ketersediaan tiket, dan amankan kursi terbaik saat tiket war dimulai!
          </p>
        </div>
      </section>

      {/* Matrix Quick Highlights */}
      <div className="grid gap-4 sm:grid-cols-3">
        {/* Card 1: Total Favorit */}
        <div className="glass-card rounded-3xl p-5 relative overflow-hidden flex items-center space-x-4 border border-[#ebdcc4]/80 dark:border-[#381015]/80">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-rose-600 to-red-500 text-white shadow-md shadow-rose-500/25 shrink-0">
            <Heart className="h-6 w-6 fill-white" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] block">Total Disimpan</span>
            <span className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">{totalWishlisted}</span>
            <span className="text-[10px] text-[#a88d7b] block">Acara dalam wishlist</span>
          </div>
        </div>

        {/* Card 2: Acara Terdekat */}
        <div className="glass-card rounded-3xl p-5 relative overflow-hidden flex items-center space-x-4 border border-[#ebdcc4]/80 dark:border-[#381015]/80">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 shadow-md shadow-amber-500/25 shrink-0">
            <Calendar className="h-6 w-6 text-[#2c1710]" />
          </div>
          <div className="overflow-hidden">
            <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] block">Acara Terdekat</span>
            {nextUpcomingEvent ? (
              <>
                <span className="text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate block">
                  {nextUpcomingEvent.title}
                </span>
                <span className="text-[10px] text-amber-700 dark:text-amber-300 font-bold block">
                  {formatDate(nextUpcomingEvent.startAt)}
                </span>
              </>
            ) : (
              <span className="text-xs font-bold text-[#a88d7b]">Tidak ada acara mendatang</span>
            )}
          </div>
        </div>

        {/* Card 3: Shortcut Explore */}
        <div className="glass-card rounded-3xl p-5 relative overflow-hidden flex items-center justify-between border border-[#ebdcc4]/80 dark:border-[#381015]/80">
          <div className="space-y-0.5">
            <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] block">Tambah Acara Baru</span>
            <span className="text-sm font-black text-[#2c1710] dark:text-[#fff8eb]">Jelajahi Konser</span>
          </div>
          <Link
            to="/events"
            className="flex items-center space-x-1.5 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/20 hover:opacity-95 transition"
          >
            <span>Cari</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
        {/* Search Input */}
        <div className="relative w-full sm:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#a88d7b]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari acara atau venue dalam wishlist..."
            className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] py-2.5 pl-10 pr-4 text-xs sm:text-sm font-medium text-[#2c1710] placeholder-[#a88d7b] shadow-xs outline-hidden transition focus:border-red-500 focus:ring-2 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fff8eb]"
          />
        </div>

        {/* Sort Dropdown */}
        <div className="flex items-center space-x-2 w-full sm:w-auto justify-end">
          <span className="text-xs font-bold text-[#7a5c48] dark:text-[#decbaa] whitespace-nowrap">
            Urutkan:
          </span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'SOONEST' | 'TITLE_ASC' | 'NEWEST')}
            className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] px-3.5 py-2 text-xs font-bold text-[#422006] shadow-xs outline-hidden transition focus:border-red-500 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
          >
            <option value="SOONEST">Tanggal Terdekat</option>
            <option value="TITLE_ASC">Nama Acara (A-Z)</option>
            <option value="NEWEST">Terbaru Ditambahkan</option>
          </select>
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="glass-card rounded-3xl overflow-hidden h-96 animate-pulse">
              <div className="h-48 bg-slate-200 dark:bg-[#200c10]" />
              <div className="p-5 space-y-3">
                <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-[#200c10]" />
                <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-[#200c10]" />
                <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-[#200c10]" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3 border border-red-300 dark:border-red-900">
          <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
          <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Gagal Memuat Wishlist</h3>
          <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Terjadi kesalahan saat memuat data acara favorit Anda.</p>
          <button
            onClick={() => refetch()}
            className="rounded-2xl bg-red-600 px-5 py-2 text-xs font-bold text-white shadow hover:bg-red-700"
          >
            Coba Lagi
          </button>
        </div>
      ) : filteredFavorites.length === 0 ? (
        /* Empty State */
        <div className="glass-card rounded-3xl p-12 text-center space-y-5 border border-[#ebdcc4]/80 dark:border-[#381015]/80">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-rose-500/20 to-amber-500/20 text-rose-500 dark:text-rose-400 ring-8 ring-rose-500/10">
            <Heart className="h-10 w-10 fill-rose-500/30" />
          </div>

          <div className="max-w-md mx-auto space-y-2">
            <h3 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
              {searchQuery ? 'Tidak Ada Acara yang Cocok' : 'Wishlist Acara Anda Masih Kosong'}
            </h3>
            <p className="text-xs sm:text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
              {searchQuery
                ? `Tidak ditemukan acara dengan kata kunci "${searchQuery}". Coba gunakan kata kunci pencarian lainnya.`
                : 'Belum ada acara yang Anda simpan. Temukan konser musik impian, festival kuliner, atau pameran seru dan klik icon hati untuk menyimpannya ke Wishlist!'}
            </p>
          </div>

          <div className="pt-2">
            <Link
              to="/events"
              className="inline-flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-6 py-3 text-xs sm:text-sm font-black text-white shadow-xl shadow-red-500/25 hover:opacity-95 active:scale-95 transition"
            >
              <Compass className="h-4 w-4" />
              <span>Jelajahi Semua Acara</span>
            </Link>
          </div>
        </div>
      ) : (
        /* Event Cards Grid */
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFavorites.map((fav) => {
            const event = fav.event;
            if (!event) return null;

            return (
              <div
                key={fav.id}
                className="glass-card rounded-3xl overflow-hidden flex flex-col group border border-[#ebdcc4]/80 dark:border-[#381015]/80 hover:shadow-xl hover:border-red-500/30 transition-all duration-300"
              >
                {/* Event Poster Banner */}
                <div className="relative h-48 bg-gradient-to-tr from-red-950 via-rose-900 to-amber-950 overflow-hidden">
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

                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

                  {/* Top Badges & Heart Action */}
                  <div className="absolute top-3 inset-x-3 flex items-center justify-between z-10">
                    <span className="rounded-full bg-black/50 backdrop-blur-md px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white border border-white/20">
                      {event.status}
                    </span>

                    {/* Unfavorite / Remove Button */}
                    <button
                      type="button"
                      onClick={(e) => handleRemove(event.id, e)}
                      title="Hapus dari Favorit / Wishlist"
                      className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg shadow-rose-600/40 hover:scale-110 active:scale-95 transition-all duration-200"
                    >
                      <Heart className="h-5 w-5 fill-white text-white" />
                    </button>
                  </div>

                  {/* Banner Title */}
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="font-black text-lg line-clamp-1 group-hover:text-amber-300 transition-colors">
                      {event.title}
                    </h3>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-5 flex flex-col justify-between flex-1 space-y-4">
                  <div className="space-y-2.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    <div className="flex items-center space-x-2">
                      <Calendar className="h-4 w-4 text-red-500 shrink-0" />
                      <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                        {formatDate(event.startAt)}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>{formatTime(event.startAt)} – {formatTime(event.endAt)} WIB</span>
                    </div>

                    {event.venue && (
                      <div className="flex items-center space-x-2">
                        <MapPin className="h-4 w-4 text-rose-500 shrink-0" />
                        <span className="line-clamp-1">{event.venue.name}</span>
                      </div>
                    )}

                    {event.description && (
                      <p className="text-[11px] text-[#8c715e] dark:text-[#a88d7b] line-clamp-2 pt-1 border-t border-[#f0e4cf] dark:border-[#381015]/80">
                        {event.description}
                      </p>
                    )}
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-3 border-t border-[#f0e4cf] dark:border-[#381015]/80 flex items-center justify-between gap-2">
                    <Link
                      to={`/events/${event.id}`}
                      className="flex-1 text-center py-2 px-3 rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-xs font-bold text-[#422006] hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fff8eb] transition"
                    >
                      Detail Info
                    </Link>

                    <Link
                      to={`/events/${event.id}/buy`}
                      className="flex-1 flex items-center justify-center space-x-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-xs font-black text-white shadow-md shadow-red-500/20 hover:opacity-95 transition active:scale-95"
                    >
                      <Ticket className="h-3.5 w-3.5" />
                      <span>Beli Tiket</span>
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default WishlistPage;
