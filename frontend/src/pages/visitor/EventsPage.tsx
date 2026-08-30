import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useEvents } from '../../hooks/useEvents';
import { formatCurrency } from '../../utils';
import { Calendar, MapPin, Clock, ChevronLeft, ChevronRight, AlertCircle, Search } from 'lucide-react';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

export const EventsPage = () => {
  const [page, setPage] = useState(1);
  const limit = 12;
  const { data, isLoading, isError, error } = useEvents({ page, limit });

  const events = data?.data ?? [];
  const pagination = data?.pagination;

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
            <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <div className="h-44 animate-pulse bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-3 p-5">
                <div className="h-5 w-3/4 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
                <div className="h-4 w-1/2 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800/60" />
                <div className="h-4 w-2/3 animate-pulse rounded-md bg-slate-100 dark:bg-slate-800/60" />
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

  // Empty state
  if (events.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Jelajahi Event</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Temukan acara seru mendatang di platform RamaiKan.</p>
        </div>
        <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <Search className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Belum Ada Event Tersedia</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-400">
            Saat ini belum ada event yang dipublikasikan. Silakan cek kembali nanti.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">Jelajahi Event</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {pagination?.totalItems ?? 0} event ditemukan di platform RamaiKan.
        </p>
      </div>

      {/* Event Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((event) => (
          <Link
            key={event.id}
            to={`/events/${event.id}`}
            className="group overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all hover:shadow-lg hover:-translate-y-1 dark:border-slate-800 dark:bg-slate-900"
          >
            {/* Banner */}
            <div className="relative h-44 overflow-hidden bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500">
              {event.bannerUrl ? (
                <img src={event.bannerUrl} alt={event.title} className="h-full w-full object-cover transition-transform group-hover:scale-105" />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <span className="text-5xl font-black text-white/20">🎪</span>
                </div>
              )}
              <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4">
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold text-white backdrop-blur-md">
                  {event.status}
                </span>
              </div>
            </div>

            {/* Content */}
            <div className="p-5 space-y-3">
              <h3 className="line-clamp-2 text-lg font-bold leading-snug text-slate-900 group-hover:text-indigo-600 dark:text-white dark:group-hover:text-indigo-400">
                {event.title}
              </h3>

              {event.description && (
                <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-400">
                  {event.description}
                </p>
              )}

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center space-x-2 text-sm text-slate-500 dark:text-slate-400">
                  <Calendar className="h-4 w-4 text-indigo-500" />
                  <span>{formatDate(event.startAt)}</span>
                </div>
                <div className="flex items-center space-x-2 text-sm text-slate-500 dark:text-slate-400">
                  <Clock className="h-4 w-4 text-purple-500" />
                  <span>{formatTime(event.startAt)} – {formatTime(event.endAt)}</span>
                </div>
                {event.venue && (
                  <div className="flex items-center space-x-2 text-sm text-slate-500 dark:text-slate-400">
                    <MapPin className="h-4 w-4 text-pink-500" />
                    <span className="truncate">{event.venue.name} · {event.venue.address}</span>
                  </div>
                )}
              </div>
            </div>
          </Link>
        ))}
      </div>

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

// suppress unused import warning — formatCurrency reserved for price display
void formatCurrency;

export default EventsPage;
