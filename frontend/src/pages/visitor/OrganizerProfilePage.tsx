import { useParams, Link } from 'react-router-dom';
import { useOrganizerProfile } from '../../hooks/useOrganizers';
import {
  Building2, Star, Calendar, MapPin, ArrowLeft,
  CheckCircle2, AlertCircle, Quote, Sparkles, Pin,
  ArrowRight, ShieldCheck, Ticket, Phone, Compass,
  Award
} from 'lucide-react';
import type { OrganizerRatingItem, Event } from '../../types';

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

export const OrganizerProfilePage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data: profile, isLoading, isError, error } = useOrganizerProfile(id);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 py-6 px-4 sm:px-6">
        <div className="h-6 w-36 animate-pulse rounded-xl bg-[#ede0ca] dark:bg-[#2d1218]" />
        <div className="h-64 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
        <div className="h-44 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
        <div className="grid gap-6 sm:grid-cols-3">
          <div className="h-56 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
          <div className="h-56 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
          <div className="h-56 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
        </div>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="mx-auto max-w-xl py-16 px-4 text-center">
        <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-8 shadow-xl dark:border-[#45141b] dark:bg-[#1a0a0d]">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">Penyelenggara Tidak Ditemukan</h2>
          <p className="mt-2 text-sm text-[#7a5c48] dark:text-[#decbaa]">
            {(error as Error)?.message || 'Profil penyelenggara tidak ditemukan atau akun sedang dinonaktifkan oleh administrator.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#EC5B13] to-red-600 px-5 py-2.5 text-sm font-black text-white shadow-lg shadow-coral-500/20 hover:brightness-105 transition"
            >
              <ArrowLeft className="h-4 w-4" />
              Kembali ke Beranda
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { organizer, averageRating, totalRatings, totalEvents, events = [], pinnedReviews = [] } = profile;

  return (
    <div className="mx-auto max-w-6xl space-y-8 py-4 px-4 sm:px-6">
      {/* Navigation Breadcrumb / Back Button */}
      <div className="flex items-center justify-between">
        <Link
          to="/"
          className="group inline-flex items-center gap-2 rounded-2xl border border-[#ebdcc4] bg-[#fffdf8]/80 px-4 py-2 text-xs font-bold text-[#5a3825] shadow-xs backdrop-blur-md transition-all hover:border-[#EC5B13]/40 hover:bg-white hover:text-[#EC5B13] hover:shadow-md dark:border-[#45141b] dark:bg-[#1a0a0d]/80 dark:text-[#decbaa] dark:hover:text-amber-400"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          <span>Kembali ke Beranda</span>
        </Link>

        <div className="hidden sm:flex items-center gap-2 text-xs text-[#7a5c48] dark:text-[#decbaa]">
          <Link to="/" className="hover:underline">Beranda</Link>
          <span>/</span>
          <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">Penyelenggara Konser</span>
        </div>
      </div>

      {/* Promotor Executive Profile Showcase Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[#ebdcc4] bg-gradient-to-br from-[#fffbf5] via-[#fffdfa] to-[#fff3ea] p-6 sm:p-8 shadow-xl dark:border-[#45141b] dark:from-[#1a0a0d] dark:via-[#16080b] dark:to-[#220c12]">
        {/* Glow ambient decorations */}
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gradient-to-br from-[#EC5B13]/15 to-amber-500/10 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 -bottom-20 h-64 w-64 rounded-full bg-gradient-to-tr from-rose-500/10 to-amber-400/10 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          {/* Left Column: Avatar, Badges, Name, Bio */}
          <div className="flex flex-col sm:flex-row sm:items-start gap-6">
            {/* Promotor Avatar / Monogram */}
            <div className="relative shrink-0">
              <div className="relative flex h-24 w-24 sm:h-28 sm:w-28 items-center justify-center rounded-3xl bg-gradient-to-tr from-[#EC5B13] via-rose-600 to-amber-400 text-4xl font-black text-white shadow-2xl shadow-coral-500/30 ring-4 ring-white dark:ring-[#280e14] overflow-hidden">
                {organizer.logoUrl ? (
                  <img
                    src={organizer.logoUrl}
                    alt={organizer.companyName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center">
                    <span className="text-3xl font-black tracking-wider uppercase drop-shadow-md">
                      {organizer.companyName.charAt(0)}
                    </span>
                    <Building2 className="h-4 w-4 opacity-70 mt-0.5" />
                  </div>
                )}
              </div>
              {/* Verified Shield Pill Badge */}
              <div
                title="Penyelenggara Terverifikasi RamaiKan"
                className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg ring-3 ring-white dark:ring-[#1a0a0d]"
              >
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </div>

            {/* Profile Info Details */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/80 shadow-xs">
                  <Award className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Promotor Resmi
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/40 px-3 py-1 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/80">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Terverifikasi Sistem
                </span>
              </div>

              <div>
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {organizer.companyName}
                </h1>
                {organizer.description ? (
                  <p className="mt-2 text-xs sm:text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed max-w-2xl">
                    {organizer.description}
                  </p>
                ) : (
                  <p className="mt-2 text-xs text-[#7a5c48] dark:text-[#decbaa] italic">
                    Promotor resmi konser dan festival musik Indonesia yang bermitra dengan ekosistem RamaiKan SaaS.
                  </p>
                )}
              </div>

              {/* Address / Contact pills */}
              {(organizer.address || organizer.phone) && (
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  {organizer.address && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-[#EC5B13]" />
                      <span>{organizer.address}</span>
                    </div>
                  )}
                  {organizer.phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{organizer.phone}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Key Metrics Showcase Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:flex lg:flex-col gap-3 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-[#ebdcc4] dark:border-[#45141b]">
            {/* Rating Card */}
            <div className="flex items-center gap-3 rounded-2xl border border-amber-300/60 bg-gradient-to-r from-amber-50 to-yellow-50/70 p-3.5 shadow-xs dark:border-amber-800/50 dark:from-[#2a1a0c] dark:to-[#1e140a]">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-md shadow-amber-500/30">
                <Star className="h-6 w-6 fill-white text-white" />
              </div>
              <div>
                <div className="flex items-baseline gap-1">
                  <span className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {averageRating > 0 ? averageRating.toFixed(2) : '5.00'}
                  </span>
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-400">/ 5.0</span>
                </div>
                <span className="text-[11px] font-semibold text-[#7a5c48] dark:text-[#decbaa]">
                  {totalRatings} Ulasan Pengunjung
                </span>
              </div>
            </div>

            {/* Event Count Card */}
            <div className="flex items-center gap-3 rounded-2xl border border-[#EC5B13]/30 bg-gradient-to-r from-orange-50 to-rose-50/60 p-3.5 shadow-xs dark:border-[#EC5B13]/30 dark:from-[#250d12] dark:to-[#1d0b10]">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EC5B13] text-white shadow-md shadow-coral-500/30">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <span className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb] block">
                  {totalEvents} Event
                </span>
                <span className="text-[11px] font-semibold text-[#7a5c48] dark:text-[#decbaa]">
                  Konser & Festival Tayang
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pinned Reviews & Attendee Feedback Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#ebdcc4] pb-3 dark:border-[#45141b]">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-amber-500" />
              <span>Ulasan & Feedback Pilihan</span>
            </h2>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
              Ulasan terverifikasi dari pengunjung yang menghadiri event penyelenggara (Maksimal 3 ulasan pilihan yang disematkan).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-full bg-amber-500/10 px-3 py-1 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            <Award className="h-3.5 w-3.5" />
            Kurasi Promotor
          </span>
        </div>

        {pinnedReviews.length === 0 ? (
          <div className="relative overflow-hidden rounded-3xl border-2 border-dashed border-amber-300/60 bg-gradient-to-b from-amber-50/30 via-[#fffdfa] to-amber-50/20 p-8 sm:p-10 text-center dark:border-amber-900/40 dark:from-[#1e1014] dark:to-[#16080b]">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
              <Quote className="h-8 w-8" />
            </div>
            <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
              Belum Ada Ulasan yang Disematkan
            </h3>
            <p className="mt-1.5 max-w-md mx-auto text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
              Penyelenggara belum menyematkan ulasan pengunjung di halaman profil ini. Ulasan baru dari pengunjung yang telah hadir akan muncul setelah disematkan oleh promotor.
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/80 dark:bg-[#280e14] px-4 py-1.5 text-[11px] font-semibold text-[#7a5c48] dark:text-[#decbaa] border border-[#ebdcc4] dark:border-[#45141b] shadow-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
              <span>Semua rating & review diaudit langsung dari tiket penonton resmi</span>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            {pinnedReviews.map((rev: OrganizerRatingItem) => (
              <div
                key={rev.id}
                className="group relative flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-sm transition-all hover:shadow-md hover:-translate-y-0.5 dark:border-[#45141b] dark:bg-[#1a0a0d]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    {/* Star Rating */}
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-4 w-4 ${
                            i < rev.rating
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-[#decbaa] dark:text-[#381015]'
                          }`}
                        />
                      ))}
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-0.5 text-[10px] font-black text-red-700 dark:bg-red-950/60 dark:text-rose-300">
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
                <div className="mt-4 pt-3 border-t border-[#ebdcc4]/60 dark:border-[#45141b] flex items-center justify-between text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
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
        <div className="flex items-center justify-between border-b border-[#ebdcc4] pb-3 dark:border-[#45141b]">
          <h2 className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
            <Building2 className="h-5 w-5 text-[#EC5B13]" />
            <span>Daftar Konser & Acara oleh {organizer.companyName}</span>
          </h2>
          <span className="rounded-full bg-[#EC5B13]/10 px-3 py-1 text-xs font-black text-[#EC5B13]">
            {events.length} Acara
          </span>
        </div>

        {events.length === 0 ? (
          <div className="relative overflow-hidden rounded-3xl border border-[#ebdcc4] bg-gradient-to-b from-[#fffbf5] via-[#fffdfa] to-white p-8 sm:p-12 text-center shadow-xs dark:border-[#45141b] dark:from-[#1e0d12] dark:to-[#16080b]">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-[#EC5B13]/15 to-amber-500/15 text-[#EC5B13] ring-1 ring-[#EC5B13]/20 shadow-inner">
              <Calendar className="h-10 w-10" />
            </div>
            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
              Belum Ada Event Aktif
            </h3>
            <p className="mt-2 max-w-md mx-auto text-xs sm:text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
              Promotor <strong>{organizer.companyName}</strong> sedang mempersiapkan konser dan festival menarik berikutnya. Jadwal tayang dan tiket resmi akan segera diumumkan di sini.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/events"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#EC5B13] to-red-600 px-6 py-2.5 text-xs font-black text-white shadow-lg shadow-coral-500/25 hover:brightness-105 active:scale-[0.98] transition"
              >
                <Compass className="h-4 w-4" />
                Jelajahi Konser Lain di RamaiKan
              </Link>
              <Link
                to="/"
                className="inline-flex items-center gap-2 rounded-xl border border-[#ebdcc4] bg-white px-5 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-neutral-50 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition"
              >
                Kembali ke Beranda
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((ev: Event) => (
              <Link
                key={ev.id}
                to={`/events/${ev.id}`}
                className="group relative flex flex-col overflow-hidden rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#EC5B13]/50 hover:shadow-xl dark:border-[#45141b] dark:bg-[#1a0a0d]"
              >
                <div className="relative h-48 w-full bg-gradient-to-tr from-stone-900 to-stone-800 overflow-hidden">
                  {ev.bannerUrl ? (
                    <img
                      src={ev.bannerUrl}
                      alt={ev.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#EC5B13]/20 via-rose-900/30 to-amber-900/40 text-4xl">
                      🎪
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  
                  {/* Status Badge */}
                  <div className="absolute top-3 right-3">
                    <span className="rounded-full bg-emerald-500/90 backdrop-blur-md px-3 py-1 text-[10px] font-black uppercase tracking-wider text-white shadow-md">
                      Tiket Tersedia
                    </span>
                  </div>

                  {/* Title overlay */}
                  <div className="absolute bottom-3 left-4 right-4">
                    <h3 className="text-base font-black text-white line-clamp-1 group-hover:text-amber-300 transition-colors">
                      {ev.title}
                    </h3>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    <div className="flex items-center gap-2">
                      <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#EC5B13]/10 text-[#EC5B13]">
                        <Calendar className="h-3.5 w-3.5" />
                      </div>
                      <span className="font-semibold">{formatDate(ev.startAt)}</span>
                    </div>
                    {ev.venue && (
                      <div className="flex items-center gap-2">
                        <div className="flex h-6 w-6 items-center justify-center rounded-lg bg-rose-500/10 text-rose-500">
                          <MapPin className="h-3.5 w-3.5" />
                        </div>
                        <span className="truncate font-semibold">{ev.venue.name}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#ebdcc4]/60 dark:border-[#45141b] flex items-center justify-between">
                    <span className="text-xs font-black text-[#EC5B13] group-hover:underline">
                      Pesan Tiket Resmi
                    </span>
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EC5B13]/10 text-[#EC5B13] transition-transform group-hover:translate-x-1 group-hover:bg-[#EC5B13] group-hover:text-white">
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Trust & Official Guarantee Card */}
      <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdf8] p-6 text-xs text-[#7a5c48] shadow-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-black text-[#2c1710] dark:text-[#fff8eb]">Jaminan Tiket Resmi & Aman RamaiKan</p>
              <p className="mt-0.5 text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                Seluruh tiket konser promotor ini diterbitkan langsung secara legal dan divalidasi dengan Dynamic QR Anti-Calo di pintu gerbang.
              </p>
            </div>
          </div>
          <Link
            to="/events"
            className="inline-flex items-center gap-1 font-bold text-[#EC5B13] hover:underline shrink-0"
          >
            Lihat Semua Konser <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OrganizerProfilePage;
