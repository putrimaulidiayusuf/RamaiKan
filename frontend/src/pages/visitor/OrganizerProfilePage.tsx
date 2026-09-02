import { useParams, Link } from 'react-router-dom';
import { useOrganizerProfile } from '../../hooks/useOrganizers';
import {
  Building2, Star, Calendar, MapPin, ArrowLeft,
  CheckCircle2, AlertCircle, Quote, Sparkles, Pin,
  ArrowRight, ShieldCheck
} from 'lucide-react';
import type { OrganizerRatingItem, Event } from '../../types';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const OrganizerProfilePage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data: profile, isLoading, isError, error } = useOrganizerProfile(id);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-48 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
        <div className="h-32 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="h-40 animate-pulse rounded-2xl bg-[#ede0ca] dark:bg-[#2d1218]" />
          <div className="h-40 animate-pulse rounded-2xl bg-[#ede0ca] dark:bg-[#2d1218]" />
          <div className="h-40 animate-pulse rounded-2xl bg-[#ede0ca] dark:bg-[#2d1218]" />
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
        <h2 className="text-xl font-bold text-[#2c1710] dark:text-[#fff8eb]">Penyelenggara Tidak Ditemukan</h2>
        <p className="max-w-md text-sm text-[#7a5c48] dark:text-[#decbaa]">
          {(error as Error)?.message || 'Profil penyelenggara tidak ditemukan atau sedang tidak aktif.'}
        </p>
        <Link to="/" className="rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-5 py-2.5 text-sm font-bold text-white shadow-md">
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
        className="inline-flex items-center space-x-2 text-sm font-bold text-[#5a3825] transition hover:text-red-600 dark:text-[#decbaa] dark:hover:text-amber-400"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Beranda</span>
      </Link>

      {/* Organizer Hero Profile Card */}
      <div className="glass-card-rainbow rounded-3xl p-6 sm:p-8 overflow-hidden relative border border-[#ebdcc4] dark:border-[#45141b]">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div className="flex items-center space-x-5">
            {/* Logo / Avatar */}
            <div className="relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-3xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 text-3xl font-black text-white shadow-xl shadow-red-500/25 ring-4 ring-white/60 dark:ring-white/10 overflow-hidden shrink-0">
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
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-amber-900 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  PROMOTOR RESMI
                </span>
                <span className="flex items-center space-x-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Terverifikasi</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                {organizer.companyName}
              </h1>

              {organizer.description && (
                <p className="text-xs sm:text-sm text-[#7a5c48] dark:text-[#decbaa] max-w-xl line-clamp-2">
                  {organizer.description}
                </p>
              )}
            </div>
          </div>

          {/* Overall Rating & Event Stat Badge */}
          <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#f0e4cf] dark:border-[#381015]/80">
            <div className="flex items-center space-x-2 bg-[#fef9c3] dark:bg-amber-950/60 px-4 py-2 rounded-2xl border border-[#fef08a] dark:border-amber-900/60">
              <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
              <div>
                <span className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  {averageRating > 0 ? averageRating.toFixed(1) : '5.0'}
                </span>
                <span className="text-[10px] font-bold text-[#7a5c48] dark:text-[#decbaa] block">
                  {totalRatings} Ulasan Pengunjung
                </span>
              </div>
            </div>

            <span className="text-xs font-bold text-red-600 dark:text-amber-400">
              🎪 {totalEvents} Event Tayang
            </span>
          </div>
        </div>
      </div>

      {/* Pinned Reviews Section (Max 3 Reviews as requested) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>Ulasan & Feedback Pilihan</span>
            </h2>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
              Ulasan terverifikasi dari pengunjung yang menghadiri event penyelenggara (Maksimal 3 ulasan pilihan yang disematkan).
            </p>
          </div>
        </div>

        {pinnedReviews.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center space-y-2 border border-[#ebdcc4] dark:border-[#45141b]">
            <Quote className="mx-auto h-8 w-8 text-[#a88d7b]" />
            <p className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb]">Belum Ada Ulasan yang Disematkan</p>
            <p className="text-xs text-[#7a5c48]">Penyelenggara belum menyematkan ulasan pengunjung.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {pinnedReviews.map((rev: OrganizerRatingItem) => (
              <div
                key={rev.id}
                className="glass-card rounded-3xl p-5 space-y-3 relative flex flex-col justify-between border border-[#ebdcc4] dark:border-[#45141b]"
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
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-[#decbaa] dark:text-[#381015]'
                          }`}
                        />
                      ))}
                    </div>

                    <span className="flex items-center space-x-1 text-[10px] font-black text-red-700 dark:text-amber-300 bg-red-50 dark:bg-red-950 px-2 py-0.5 rounded-full">
                      <Pin className="h-3 w-3" />
                      <span>Disematkan</span>
                    </span>
                  </div>

                  {/* Feedback Text */}
                  <p className="text-xs text-[#3b1e15] dark:text-[#fff8eb] leading-relaxed italic line-clamp-4">
                    "{rev.feedback}"
                  </p>
                </div>

                {/* Reviewer Details */}
                <div className="pt-2 border-t border-[#f0e4cf] dark:border-[#381015]/80 flex items-center justify-between text-[11px] text-[#7a5c48]">
                  <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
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
        <h2 className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-2">
          <Building2 className="h-5 w-5 text-red-600 dark:text-amber-400" />
          <span>Daftar Konser & Acara oleh {organizer.companyName}</span>
        </h2>

        {events.length === 0 ? (
          <div className="glass-card rounded-3xl p-8 text-center space-y-2 border border-[#ebdcc4] dark:border-[#45141b]">
            <Calendar className="mx-auto h-8 w-8 text-[#a88d7b]" />
            <p className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb]">Belum Ada Event Aktif</p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev: Event) => (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="glass-card rounded-3xl overflow-hidden flex flex-col group transition-all duration-300 hover:scale-[1.02] border border-[#ebdcc4] dark:border-[#381015]"
              >
                <div className="relative h-44 bg-gradient-to-tr from-red-950 to-amber-950 overflow-hidden">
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

                <div className="p-4 space-y-2 flex-1 flex flex-col justify-between text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-1.5">
                      <Calendar className="h-3.5 w-3.5 text-red-500" />
                      <span>{formatDate(ev.startAt)}</span>
                    </div>
                    {ev.venue && (
                      <div className="flex items-center space-x-1.5">
                        <MapPin className="h-3.5 w-3.5 text-rose-500" />
                        <span className="truncate">{ev.venue.name}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#f0e4cf] dark:border-[#381015]/80 flex items-center justify-between">
                    <span className="text-xs font-bold text-red-600 dark:text-amber-400">Beli Tiket</span>
                    <ArrowRight className="h-4 w-4 text-red-600 dark:text-amber-400 group-hover:translate-x-1 transition-transform" />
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
