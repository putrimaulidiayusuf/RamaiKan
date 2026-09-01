import { useParams, Link } from 'react-router-dom';
import { useOrganizerProfile } from '../../hooks/useOrganizers';
import {
  Building2, Star, Calendar, MapPin, ArrowLeft,
  CheckCircle2, AlertCircle, Quote, Sparkles, Pin,
  ArrowRight, ShieldCheck
} from 'lucide-react';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const OrganizerProfilePage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data: profile, isLoading, isError, error } = useOrganizerProfile(id);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-48 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-32 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Penyelenggara Tidak Ditemukan</h2>
        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
          {(error as Error)?.message || 'Profil penyelenggara tidak ditemukan atau sedang tidak aktif.'}
        </p>
        <Link to="/" className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const { organizer, averageRating, totalRatings, totalEvents, events = [], pinnedReviews = [] } = profile;

  return (
    <div className="space-y-8">
      {/* Back Button */}
      <Link
        to="/"
        className="inline-flex items-center space-x-2 text-sm font-bold text-slate-600 transition hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Beranda</span>
      </Link>

      {/* Organizer Hero Profile Card */}
      <div className="glass-card-rainbow rounded-3xl p-6 sm:p-8 overflow-hidden relative">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="flex items-center space-x-5">
            {/* Logo / Avatar */}
            <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-3xl bg-gradient-to-tr from-purple-600 via-indigo-600 to-pink-600 text-3xl font-black text-white shadow-xl shadow-purple-500/25 ring-4 ring-white/50 dark:ring-white/10 overflow-hidden shrink-0">
              {organizer.logoUrl ? (
                <img src={organizer.logoUrl} alt={organizer.companyName} className="h-full w-full object-cover" />
              ) : (
                <span>{organizer.companyName.charAt(0)}</span>
              )}
              <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow ring-2 ring-white dark:ring-slate-900">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
            </div>

            {/* Info */}
            <div className="space-y-1.5">
              <div className="flex items-center space-x-2">
                <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-purple-700 dark:bg-purple-950 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                  PROMOTOR RESMI
                </span>
                <span className="flex items-center space-x-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Terverifikasi</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {organizer.companyName}
              </h1>

              {organizer.description && (
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl line-clamp-2">
                  {organizer.description}
                </p>
              )}
            </div>
          </div>

          {/* Overall Rating & Event Stat Badge */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-700/60">
            <div className="flex items-center space-x-2 bg-amber-50 dark:bg-amber-950/60 px-4 py-2 rounded-2xl border border-amber-200 dark:border-amber-800">
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
              <div>
                <span className="text-lg font-black text-slate-900 dark:text-white">
                  {averageRating > 0 ? averageRating.toFixed(1) : '5.0'}
                </span>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">
                  {totalRatings} Ulasan Pengunjung
                </span>
              </div>
            </div>

            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
              🎪 {totalEvents} Event Tayang
            </span>
          </div>
        </div>
      </div>

      {/* Pinned Reviews Section (Max 3 Reviews as requested) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>Ulasan & Feedback Pilihan</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ulasan terverifikasi dari pengunjung yang menghadiri event penyelenggara (Maksimal 3 ulasan pilihan yang disematkan).
            </p>
          </div>
        </div>

        {pinnedReviews.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center space-y-2">
            <Quote className="mx-auto h-8 w-8 text-slate-400" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Belum Ada Ulasan yang Disematkan</p>
            <p className="text-xs text-slate-500">Penyelenggara belum menyematkan ulasan pengunjung.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {pinnedReviews.map((rev) => (
              <div
                key={rev.id}
                className="glass-card rounded-3xl p-5 space-y-3 relative flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    {/* Star Rating */}
                    <div className="flex items-center space-x-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-slate-300 dark:text-slate-700'
                          }`}
                        />
                      ))}
                    </div>

                    <span className="flex items-center space-x-1 text-[10px] font-black text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950 px-2 py-0.5 rounded-full">
                      <Pin className="h-3 w-3" />
                      <span>Disematkan</span>
                    </span>
                  </div>

                  {/* Feedback Text */}
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed italic line-clamp-4">
                    "{rev.feedback}"
                  </p>
                </div>

                {/* Reviewer Details */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {rev.user?.name || 'Pengunjung Konser'}
                  </span>
                  <span>{formatDate(rev.createdAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Organizer's Events Catalog */}
      <section className="space-y-4">
        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center space-x-2">
          <Building2 className="h-5 w-5 text-indigo-500" />
          <span>Daftar Konser & Acara oleh {organizer.companyName}</span>
        </h2>

        {events.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center space-y-2">
            <Calendar className="mx-auto h-8 w-8 text-slate-400" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">Belum Ada Event Aktif</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev) => (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="glass-card rounded-3xl overflow-hidden flex flex-col group transition-all duration-300 hover:scale-[1.02]"
              >
                <div className="relative h-44 bg-gradient-to-tr from-indigo-900 to-purple-900 overflow-hidden">
                  {ev.bannerUrl ? (
                    <img src={ev.bannerUrl} alt={ev.title} className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-4xl opacity-40">🎪</div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="font-black text-base line-clamp-1">{ev.title}</h3>
                  </div>
                </div>

                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between text-xs text-slate-600 dark:text-slate-400">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-1.5">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      <span>{formatDate(ev.startAt)}</span>
                    </div>
                    {ev.venue && (
                      <div className="flex items-center space-x-1.5">
                        <MapPin className="h-3.5 w-3.5 text-pink-500" />
                        <span className="truncate">{ev.venue.name}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">Beli Tiket</span>
                    <ArrowRight className="h-4 w-4 text-indigo-600 dark:text-indigo-400 group-hover:translate-x-1 transition-transform" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default OrganizerProfilePage;
