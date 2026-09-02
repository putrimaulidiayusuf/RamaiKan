import { useState } from 'react';
import { useMyTickets, useTicket } from '../../hooks/useTicketing';
import { useSubmitOrganizerRating } from '../../hooks/useOrganizers';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Ticket as TicketIcon, Calendar, CheckCircle2, Clock,
  XCircle, QrCode, X, Search, AlertCircle, ChevronLeft, ChevronRight,
  Loader2, MapPin, Download, Eye, EyeOff, ShieldCheck,
  Armchair, Footprints, Sparkles, Printer, Star,
  MessageSquarePlus, Check, LayoutGrid
} from 'lucide-react';
import type { Ticket, TicketStatus } from '../../types';

const statusBadge: Record<TicketStatus, { label: string; style: string; icon: typeof CheckCircle2 }> = {
  UNUSED: {
    label: 'AKTIF / SIAP SCAN',
    style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
    icon: CheckCircle2,
  },
  ISSUED: {
    label: 'AKTIF / SIAP SCAN',
    style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
    icon: CheckCircle2,
  },
  USED: {
    label: 'TELAH DIGUNAKAN',
    style: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    icon: Clock,
  },
  VOID: {
    label: 'VOID / KADALUARSA',
    style: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    icon: XCircle,
  },
  CANCELLED: {
    label: 'DIBATALKAN',
    style: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
    icon: XCircle,
  },
  REFUNDED: {
    label: 'DIREFUND',
    style: 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
    icon: Clock,
  },
};

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

const formatShortDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

export const TicketsPage = () => {
  const [page, setPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [search, setSearch] = useState('');
  const [isQrOpen, setIsQrOpen] = useState<boolean>(true);

  // Grid Multiplier State (1x = max 3 cols, 2x = max 6 cols)
  const [gridMultiplier, setGridMultiplier] = useState<1 | 2>(() => {
    const saved = localStorage.getItem('ramai_tickets_grid_multiplier');
    return saved === '2' ? 2 : 1;
  });

  const handleSetGridMultiplier = (multiplier: 1 | 2) => {
    setGridMultiplier(multiplier);
    localStorage.setItem('ramai_tickets_grid_multiplier', String(multiplier));
  };
  const is2x = gridMultiplier === 2;

  // Rating Feedback Modal State
  const [ratingTicket, setRatingTicket] = useState<Ticket | null>(null);
  const [selectedRatingScore, setSelectedRatingScore] = useState<number>(5);
  const [feedbackText, setFeedbackText] = useState('');
  const [ratingSuccessMsg, setRatingSuccessMsg] = useState<string | null>(null);
  const [ratingErrMsg, setRatingErrMsg] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useMyTickets(page, 12);
  const { data: detailedTicket, isLoading: isDetailLoading } = useTicket(selectedTicket?.id || '');
  const submitRatingMutation = useSubmitOrganizerRating();

  const tickets = data?.data ?? [];
  const pagination = data?.pagination;
  const activeTicket = detailedTicket || selectedTicket;

  const filteredTickets = tickets.filter(
    (t) =>
      t.ticketCode.toLowerCase().includes(search.toLowerCase()) ||
      t.holderName.toLowerCase().includes(search.toLowerCase()) ||
      (t.eventTitle && t.eventTitle.toLowerCase().includes(search.toLowerCase())) ||
      (t.categoryName && t.categoryName.toLowerCase().includes(search.toLowerCase())) ||
      (t.organizerName && t.organizerName.toLowerCase().includes(search.toLowerCase()))
  );

  const handlePrintTicket = () => {
    window.print();
  };

  const handleOpenRatingModal = (ticket: Ticket) => {
    setRatingTicket(ticket);
    setSelectedRatingScore(5);
    setFeedbackText('');
    setRatingSuccessMsg(null);
    setRatingErrMsg(null);
  };

  const handleSubmitRating = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ratingTicket) return;

    const organizerId = ratingTicket.organizerId || 'c0000000-0000-0000-0000-000000000001';
    const eventId = ratingTicket.eventId || 'f0000000-0000-0000-0000-000000000001';

    try {
      await submitRatingMutation.mutateAsync({
        organizerId,
        payload: {
          eventId,
          rating: selectedRatingScore,
          feedback: feedbackText,
        },
      });
      setRatingSuccessMsg('Ulasan dan rating Anda berhasil disimpan! Terima kasih atas feedback Anda.');
      setTimeout(() => {
        setRatingTicket(null);
      }, 2000);
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { error?: { message?: string } } } };
      setRatingErrMsg(errorObj?.response?.data?.error?.message || 'Gagal mengirim ulasan.');
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className={is2x ? "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${is2x ? 'h-48 sm:h-56' : 'h-64 sm:h-72'} animate-pulse rounded-2xl sm:rounded-3xl bg-slate-200 dark:bg-slate-800`} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Gagal Memuat Tiket</h2>
        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
          {(error as Error)?.message || 'Terjadi kesalahan saat memuat tiket Anda.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header & Controls (Search + Grid Multiplier Box) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-[#2c1710] dark:text-[#fff8eb]">
            Tiket <span className="rainbow-text">Saya</span>
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#7a5c48] dark:text-[#decbaa]">
            Kelola tiket konser resmi, info penyelenggara & rating, dan dynamic QR gate pass.
          </p>
        </div>

        {/* Controls: Search Bar + Single Grid Toggle Button */}
        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {/* Search Bar */}
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#a88d7b]" />
            <input
              type="text"
              placeholder="Cari kode, nama acara, atau promotor..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8]/90 py-2.5 pl-10 pr-4 text-xs sm:text-sm text-[#2c1710] placeholder:text-[#a88d7b] focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10]/90 dark:text-white dark:placeholder:text-[#8c715e] shadow-xs"
            />
          </div>

          {/* Single Grid Toggle Button: Kotak 4 Aja, Tanpa Tulisan, Biasa=Putih, x2=Merah Gradasi */}
          <button
            type="button"
            onClick={() => handleSetGridMultiplier(gridMultiplier === 1 ? 2 : 1)}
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
      </div>

      {/* Empty State */}
      {filteredTickets.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center space-y-4 border border-[#ebdcc4] dark:border-[#45141b]">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
            <TicketIcon className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-bold text-[#2c1710] dark:text-[#fff8eb]">Belum Ada Tiket Ditemukan</h3>
          <p className="mx-auto max-w-sm text-xs sm:text-sm text-[#7a5c48] dark:text-[#decbaa]">
            Anda belum memiliki tiket terdaftar atau pencarian tidak cocok. Temukan konser idaman Anda di katalog acara!
          </p>
        </div>
      ) : (
        /* Ticket Grid: 1x (1-2-3 cols) OR 2x (2-4-6 cols) */
        <div className={is2x ? "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"}>
          {filteredTickets.map((ticket) => {
            const BadgeIcon = statusBadge[ticket.status as TicketStatus]?.icon || CheckCircle2;
            const badge = statusBadge[ticket.status as TicketStatus] || {
              label: ticket.status,
              style: 'bg-slate-100 text-slate-700',
            };

            const orgRating = ticket.organizerRating ? ticket.organizerRating.toFixed(1) : '5.0';

            return (
              <div
                key={ticket.id}
                className={`glass-card rounded-2xl ${is2x ? 'sm:rounded-2xl' : 'sm:rounded-3xl'} overflow-hidden flex flex-col justify-between group transition-all duration-300 hover:scale-[1.01] sm:hover:scale-[1.02] relative border border-[#ebdcc4] dark:border-[#381015]`}
              >
                {/* Top Banner & Category */}
                <div className={`relative ${is2x ? 'h-16 sm:h-20 p-2' : 'h-20 sm:h-28 p-2.5 sm:p-4'} bg-gradient-to-r from-red-950 via-rose-950 to-amber-950 flex flex-col justify-between text-white overflow-hidden shrink-0`}>
                  {ticket.eventBannerUrl && (
                    <img
                      src={ticket.eventBannerUrl}
                      alt={ticket.eventTitle || 'Event'}
                      className="absolute inset-0 h-full w-full object-cover opacity-40 group-hover:scale-105 transition-transform"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />

                  <div className="relative z-10 flex items-center justify-between gap-1">
                    <span className={`inline-flex items-center space-x-0.5 rounded-full ${is2x ? 'px-1.5 py-0.5 text-[7px] sm:text-[8px]' : 'px-1.5 sm:px-2.5 py-0.5 text-[8px] sm:text-[10px]'} font-black truncate ${badge.style}`}>
                      <BadgeIcon className={`${is2x ? 'h-2 w-2' : 'h-2.5 w-2.5 sm:h-3 sm:w-3'} shrink-0`} />
                      <span className="truncate">{badge.label}</span>
                    </span>
                    <span className={`rounded-full bg-white/20 backdrop-blur-md ${is2x ? 'px-1.5 py-0.5 text-[7px] sm:text-[8px]' : 'px-1.5 sm:px-2.5 py-0.5 text-[8px] sm:text-[10px]'} font-black text-white shrink-0`}>
                      {ticket.categoryName || 'GENERAL'}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <h3 className={`font-black ${is2x ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-base'} line-clamp-1 text-white`}>
                      {ticket.eventTitle || 'RamaiKan Music Festival'}
                    </h3>
                  </div>
                </div>

                {/* Body Details */}
                <div className={`${is2x ? 'p-2 sm:p-2.5 space-y-1.5' : 'p-2.5 sm:p-5 space-y-2 sm:space-y-3.5'} flex-1 flex flex-col justify-between`}>
                  <div className="space-y-1.5">
                    {/* Ticket Code & Seat */}
                    <div className="flex items-center justify-between border-b border-[#f0e4cf] dark:border-[#381015]/80 pb-1 gap-1">
                      <div className="min-w-0">
                        <span className="text-[7px] sm:text-[8px] font-bold text-[#a88d7b] block uppercase">Kode</span>
                        <span className={`font-mono ${is2x ? 'text-[10px] sm:text-[11px]' : 'text-xs sm:text-sm'} font-black text-red-600 dark:text-amber-400 truncate block`}>
                          {ticket.ticketCode}
                        </span>
                      </div>

                      <div className="text-right min-w-0">
                        <span className="text-[7px] sm:text-[8px] font-bold text-[#a88d7b] block uppercase">Zona</span>
                        <span className={`flex items-center space-x-0.5 text-[9px] sm:text-[10px] font-black text-[#2c1710] dark:text-[#fff8eb] justify-end truncate`}>
                          {ticket.categoryPosture === 'DUDUK' ? (
                            <Armchair className="h-2.5 w-2.5 text-red-500 shrink-0" />
                          ) : (
                            <Footprints className="h-2.5 w-2.5 text-amber-500 shrink-0" />
                          )}
                          <span className="truncate">{ticket.seatLabel || 'Standing'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Organizer Info & Rating */}
                    <div className="rounded-lg sm:rounded-xl bg-[#fffdf8] dark:bg-[#200c10]/60 p-1 sm:p-1.5 flex items-center justify-between border border-[#ebdcc4]/70 dark:border-[#45141b]/70 gap-1">
                      <div className="flex items-center space-x-1 min-w-0">
                        <div className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-md bg-gradient-to-tr from-red-600 to-amber-500 text-[7px] sm:text-[8px] font-black text-white shrink-0 overflow-hidden">
                          {ticket.organizerLogoUrl ? (
                            <img src={ticket.organizerLogoUrl} alt={ticket.organizerName || 'Org'} className="h-full w-full object-cover" />
                          ) : (
                            <span>{ticket.organizerName ? ticket.organizerName.charAt(0) : 'P'}</span>
                          )}
                        </div>
                        <span className="text-[9px] sm:text-[10px] font-bold text-[#2c1710] dark:text-[#fff8eb] truncate block">
                          {ticket.organizerName || 'RamaiKan Live'}
                        </span>
                      </div>

                      <div className="flex items-center space-x-0.5 bg-[#fef9c3] dark:bg-amber-950/60 px-1 py-0.5 rounded border border-[#fef08a] dark:border-amber-900/60 shrink-0">
                        <Star className="h-2 w-2 fill-amber-400 text-amber-500" />
                        <span className="text-[8px] sm:text-[9px] font-black text-[#2c1710] dark:text-[#fff8eb]">{orgRating}</span>
                      </div>
                    </div>

                    {/* Venue & Time Info */}
                    <div className="space-y-0.5 text-[8px] sm:text-[9px] text-[#7a5c48] dark:text-[#decbaa]">
                      {ticket.venueName && (
                        <div className="flex items-center space-x-1 truncate">
                          <MapPin className="h-2.5 w-2.5 text-rose-500 shrink-0" />
                          <span className="truncate">{ticket.venueName}</span>
                        </div>
                      )}
                      <div className="flex items-center space-x-1">
                        <Calendar className="h-2.5 w-2.5 text-red-500 shrink-0" />
                        <span className="truncate">{formatShortDate(ticket.eventStartAt || ticket.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions: Open QR and Rate Organizer */}
                  <div className="space-y-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTicket(ticket);
                        setIsQrOpen(true);
                      }}
                      className={`flex w-full items-center justify-center space-x-1 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 ${is2x ? 'py-1 text-[9px]' : 'py-1.5 sm:py-2.5 text-[10px] sm:text-xs'} font-black text-white shadow-md shadow-red-500/20 hover:opacity-95 active:scale-95 transition`}
                    >
                      <QrCode className={`${is2x ? 'h-2.5 w-2.5' : 'h-3 w-3 sm:h-4 sm:w-4'} shrink-0`} />
                      <span className="truncate">{is2x ? 'QR Pass' : 'Detail & QR Pass'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenRatingModal(ticket)}
                      className={`flex w-full items-center justify-center space-x-1 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 ${is2x ? 'py-0.5 text-[8px]' : 'py-1.5 sm:py-2 text-[9px] sm:text-xs'} font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100 transition`}
                    >
                      <Star className={`${is2x ? 'h-2 w-2' : 'h-2.5 w-2.5 sm:h-3.5 sm:w-3.5'} fill-amber-400 text-amber-500 shrink-0`} />
                      <span className="truncate">Beri Rating</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-center space-x-3 pt-4">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Halaman {page} dari {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Rich E-Ticket Modal with Toggleable Dynamic QR & Organizer Rating Info */}
      {/* ========================================================================= */}
      {selectedTicket && activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md overflow-hidden rounded-3xl glass-card-rainbow p-6 sm:p-7 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150 my-8">
            {/* Close Modal Button */}
            <button
              onClick={() => setSelectedTicket(null)}
              className="absolute right-4 top-4 z-20 rounded-full bg-black/40 backdrop-blur-md p-1.5 text-white hover:bg-black/60 transition"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Ticket Header & Event Title */}
            <div className="space-y-2 border-b border-[#ebdcc4]/80 dark:border-[#381015]/80 pb-4">
              <div className="flex items-center space-x-2">
                <span className="rounded-full bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white shadow-xs">
                  RAMAIKAN E-TICKET PASS
                </span>
                <span className="rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5">
                  {activeTicket.status}
                </span>
              </div>

              <h2 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb] leading-tight">
                {activeTicket.eventTitle || 'Concert Event Pass'}
              </h2>

              <div className="space-y-1 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                <div className="flex items-center space-x-1.5">
                  <MapPin className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                  <span>{activeTicket.venueName || 'Hall Venue'} · {activeTicket.venueAddress || 'Arena'}</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <Calendar className="h-3.5 w-3.5 text-red-500 shrink-0" />
                  <span>Waktu Pertunjukan: {formatDate(activeTicket.eventStartAt || activeTicket.createdAt)}</span>
                </div>
              </div>
            </div>

            {/* Organizer Info Header */}
            <div className="flex items-center justify-between rounded-2xl bg-[#fffdf8]/80 dark:bg-[#200c10]/80 p-3 border border-[#ebdcc4]/60 dark:border-[#45141b]/60">
              <div className="flex items-center space-x-3 min-w-0">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-red-600 to-amber-500 text-white font-black text-sm shrink-0 overflow-hidden">
                  {activeTicket.organizerLogoUrl ? (
                    <img src={activeTicket.organizerLogoUrl} alt={activeTicket.organizerName || 'Org'} className="h-full w-full object-cover" />
                  ) : (
                    <span>{activeTicket.organizerName ? activeTicket.organizerName.charAt(0) : 'P'}</span>
                  )}
                </div>
                <div className="truncate">
                  <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Penyelenggara Acara</span>
                  <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb] truncate block">
                    {activeTicket.organizerName || 'RamaiKan Live Entertainment'}
                  </span>
                </div>
              </div>

              {activeTicket.organizerId ? (
                <Link
                  to={`/organizers/${activeTicket.organizerId}`}
                  className="flex items-center space-x-1 bg-[#fef9c3] dark:bg-amber-950/60 px-2.5 py-1 rounded-xl border border-[#fef08a] dark:border-amber-900/60 hover:scale-105 transition"
                >
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {activeTicket.organizerRating ? activeTicket.organizerRating.toFixed(1) : '5.0'}
                  </span>
                </Link>
              ) : (
                <div className="flex items-center space-x-1 bg-[#fef9c3] dark:bg-amber-950/60 px-2.5 py-1 rounded-xl border border-[#fef08a] dark:border-amber-900/60">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {activeTicket.organizerRating ? activeTicket.organizerRating.toFixed(1) : '5.0'}
                  </span>
                </div>
              )}
            </div>

            {/* Ticket Holder & Seat Category Specs */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[#fffdf8]/60 dark:bg-[#200c10]/60 p-3.5 border border-[#ebdcc4]/60 dark:border-[#45141b]/60 text-xs">
              <div>
                <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Pemegang Tiket</span>
                <span className="font-black text-[#2c1710] dark:text-[#fff8eb]">{activeTicket.holderName}</span>
                <span className="text-[10px] text-[#7a5c48] block truncate">{activeTicket.holderEmail}</span>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Kategori & Kursi</span>
                <span className="font-black text-red-600 dark:text-amber-400 block">
                  {activeTicket.categoryName || 'GENERAL'}
                </span>
                <span className="text-[11px] font-bold text-[#5a3825] dark:text-[#decbaa]">
                  {activeTicket.seatLabel || 'Standing'}
                </span>
              </div>
            </div>

            {/* Dynamic QR Section with Toggle Open/Close */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-1.5">
                  <QrCode className="h-4 w-4 text-red-500" />
                  <span>Dynamic Gate Scanner QR</span>
                </span>

                <button
                  type="button"
                  onClick={() => setIsQrOpen((prev) => !prev)}
                  className="flex items-center space-x-1 rounded-xl bg-[#f7edd9] dark:bg-[#200c10] px-2.5 py-1 text-xs font-bold text-red-600 dark:text-amber-400 transition hover:bg-[#ebdcc4]"
                >
                  {isQrOpen ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Sembunyikan QR</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Buka QR</span>
                    </>
                  )}
                </button>
              </div>

              {/* Dynamic QR Box Container */}
              {isQrOpen ? (
                <div className="rounded-3xl border-2 border-dashed border-red-400 bg-white p-6 text-center space-y-4 shadow-inner">
                  {isDetailLoading && !activeTicket.dynamicQrToken ? (
                    <div className="h-52 flex items-center justify-center">
                      <Loader2 className="h-10 w-10 animate-spin text-red-600" />
                    </div>
                  ) : (
                    <div className="inline-flex flex-col items-center justify-center p-3 bg-white rounded-2xl shadow-md border border-slate-100">
                      <QRCodeSVG
                        value={activeTicket.dynamicQrToken || activeTicket.ticketCode}
                        size={200}
                        level="H"
                        includeMargin
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="flex items-center justify-center space-x-1 text-xs font-mono font-black text-[#2c1710]">
                      <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                      <span>PASSCODE: {activeTicket.ticketCode}</span>
                    </div>
                    <p className="text-[11px] text-[#7a5c48]">
                      Tunjukkan layar ponsel dengan kecerahan maksimal ke petugas gate scanner.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl border border-[#ebdcc4] bg-[#f7edd9]/50 dark:border-[#45141b] dark:bg-[#200c10]/50 p-6 text-center space-y-3">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      QR Code Disembunyikan
                    </p>
                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                      Klik "Buka QR" saat Anda sudah berada di depan gate scanner venue.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsQrOpen(true)}
                    className="rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-4 py-1.5 text-xs font-bold text-white shadow-md hover:opacity-95"
                  >
                    Buka QR Sekarang
                  </button>
                </div>
              )}
            </div>

            {/* Action Buttons: Download / Print E-Ticket */}
            <div className="flex space-x-3 pt-2">
              <button
                type="button"
                onClick={handlePrintTicket}
                className="flex-1 flex items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white py-3 text-xs font-black shadow-lg shadow-red-500/20 hover:opacity-95 active:scale-95 transition"
              >
                <Download className="h-4 w-4" />
                <span>Unduh E-Ticket (Print)</span>
              </button>
              <button
                type="button"
                onClick={handlePrintTicket}
                className="flex items-center justify-center rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] dark:border-[#45141b] dark:bg-[#200c10] p-3 text-[#2c1710] dark:text-[#fff8eb] hover:bg-[#f7edd9]"
                title="Cetak Tiket"
              >
                <Printer className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Rating & Feedback Submission Modal (with 1-7 days rule notice) */}
      {/* ========================================================================= */}
      {ratingTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-md rounded-3xl glass-card p-6 sm:p-7 shadow-2xl space-y-5 border border-[#ebdcc4] dark:border-[#45141b] bg-[#fffdf8] dark:bg-[#1a0a0d]">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#ebdcc4]/60 dark:border-[#381015]/60 pb-3">
              <div className="flex items-center space-x-2">
                <MessageSquarePlus className="h-5 w-5 text-amber-500" />
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Beri Rating Penyelenggara
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRatingTicket(null)}
                className="rounded-full p-1 text-[#a88d7b] hover:bg-[#f7edd9] hover:text-[#2c1710] dark:hover:bg-[#200c10] dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Target Organizer Info */}
            <div className="flex items-center space-x-3 rounded-2xl bg-[#f7edd9]/50 dark:bg-[#200c10]/60 p-3 border border-[#ebdcc4]/60 dark:border-[#45141b]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-red-600 to-amber-500 text-white font-black text-base shrink-0 overflow-hidden">
                {ratingTicket.organizerLogoUrl ? (
                  <img src={ratingTicket.organizerLogoUrl} alt="Logo" className="h-full w-full object-cover" />
                ) : (
                  <span>{ratingTicket.organizerName ? ratingTicket.organizerName.charAt(0) : 'P'}</span>
                )}
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-[#a88d7b] uppercase block">Promotor Acara</span>
                <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb] block truncate">
                  {ratingTicket.organizerName || 'RamaiKan Live Entertainment'}
                </span>
                <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] truncate block">
                  Event: {ratingTicket.eventTitle}
                </span>
              </div>
            </div>

            {/* Eligibility Rule Box */}
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 p-3 text-[11px] text-[#5a3825] dark:text-[#decbaa] space-y-1 border border-amber-200 dark:border-amber-900">
              <span className="font-bold text-red-700 dark:text-amber-300 block">📌 Ketentuan Rating:</span>
              <ul className="list-disc pl-4 space-y-0.5 text-[#7a5c48] dark:text-[#decbaa]">
                <li>Terbuka mulai 1 hari setelah event diselenggarakan.</li>
                <li>Maksimal pengisian sebelum 7 hari pasca event.</li>
                <li>1 akun hanya dapat memberikan 1 ulasan per event.</li>
              </ul>
            </div>

            {ratingSuccessMsg ? (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 p-4 text-center space-y-2 border border-emerald-200 dark:border-emerald-800">
                <Check className="mx-auto h-8 w-8 text-emerald-600" />
                <p className="text-xs font-bold text-emerald-800 dark:text-emerald-200">{ratingSuccessMsg}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmitRating} className="space-y-4">
                {ratingErrMsg && (
                  <div className="rounded-xl bg-red-50 dark:bg-red-950/60 p-3 text-xs text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900">
                    {ratingErrMsg}
                  </div>
                )}

                {/* Star Rating Selector */}
                <div className="space-y-1.5 text-center">
                  <label className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] block">
                    Beri Penilaian Bintang
                  </label>
                  <div className="flex items-center justify-center space-x-2 py-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setSelectedRatingScore(star)}
                        className="p-1 text-2xl transition hover:scale-125 focus:outline-none"
                      >
                        <Star
                          className={`h-7 w-7 ${
                            star <= selectedRatingScore
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-[#decbaa] dark:text-[#381015]'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <span className="text-xs font-black text-red-600 dark:text-amber-400">
                    {selectedRatingScore === 5
                      ? '⭐⭐⭐⭐⭐ Luar Biasa (5/5)'
                      : selectedRatingScore === 4
                      ? '⭐⭐⭐⭐ Sangat Bagus (4/5)'
                      : selectedRatingScore === 3
                      ? '⭐⭐⭐ Cukup Baik (3/5)'
                      : selectedRatingScore === 2
                      ? '⭐⭐ Kurang Memuaskan (2/5)'
                      : '⭐ Buruk (1/5)'}
                  </span>
                </div>

                {/* Feedback Comment Textarea */}
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb]">
                    Ulasan / Feedback Pengalaman Anda
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Ceritakan pengalaman Anda mengenai tata panggung, antrean gate, sound system, atau pelayanan promotor..."
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    className="w-full rounded-2xl border border-[#ebdcc4] bg-white p-3 text-xs text-[#2c1710] placeholder:text-[#a88d7b] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>

                {/* Form Buttons */}
                <div className="flex space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setRatingTicket(null)}
                    className="flex-1 rounded-2xl border border-[#ebdcc4] bg-white py-2.5 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] hover:bg-[#f7edd9]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitRatingMutation.isPending || !feedbackText.trim()}
                    className="flex-1 flex items-center justify-center space-x-1.5 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/25 disabled:opacity-50"
                  >
                    {submitRatingMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <Star className="h-3.5 w-3.5 fill-white" />
                        <span>Kirim Ulasan</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default TicketsPage;
