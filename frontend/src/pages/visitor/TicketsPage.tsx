import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useMyTickets, useTicket, useSyncPaymentStatus } from '../../hooks/useTicketing';
import { useSubmitOrganizerRating } from '../../hooks/useOrganizers';
import { QRCodeSVG } from 'qrcode.react';
import { formatCurrency } from '../../utils';
import {
  Ticket as TicketIcon, Calendar, CheckCircle2, Clock,
  XCircle, QrCode, X, Search, AlertCircle, ChevronLeft, ChevronRight,
  Loader2, MapPin, Download, Eye, EyeOff, ShieldCheck,
  Armchair, Footprints, Sparkles, Star,
  MessageSquarePlus, Check, LayoutGrid, Mail, RefreshCw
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
    style: 'bg-slate-200 text-slate-700 dark:bg-[#200c10] dark:text-[#decbaa] border border-[#ebdcc4] dark:border-[#381015]',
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
  const [searchParams, setSearchParams] = useSearchParams();
  const orderIdFromUrl = searchParams.get('order_id') || searchParams.get('orderId') || searchParams.get('payment_id');
  const [syncStatusMsg, setSyncStatusMsg] = useState<{ text: string; type: 'info' | 'success' | 'error' } | null>(null);
  const [isSyncingAll, setIsSyncingAll] = useState(false);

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

  const { data, isLoading, isError, error, refetch } = useMyTickets(page, 12);
  const { data: detailedTicket, isLoading: isDetailLoading } = useTicket(selectedTicket?.id || '');
  const submitRatingMutation = useSubmitOrganizerRating();
  const syncPaymentMutation = useSyncPaymentStatus();

  const queryClient = useQueryClient();
  const [barcodeDisplayMode, setBarcodeDisplayMode] = useState<'DYNAMIC' | 'STATIC'>('DYNAMIC');
  const [countdownSeconds, setCountdownSeconds] = useState<number>(() => {
    const sec = Math.floor(Date.now() / 1000) % 30;
    return 30 - sec;
  });
  const [isManualRefreshing, setIsManualRefreshing] = useState(false);

  const tickets = data?.data ?? [];
  const pagination = data?.pagination;
  const activeTicket = detailedTicket || selectedTicket;

  // If redirected from Midtrans finishURL or manual simulation (?order_id=...), immediately sync payment and fetch tickets
  useEffect(() => {
    if (orderIdFromUrl) {
      const isSim = searchParams.get('payment_simulation') === 'success';
      setSyncStatusMsg({
        text: isSim
          ? '⚡ Pembayaran Simulasi Manual Lunas! E-tiket Anda telah diterbitkan secara instan.'
          : 'Memverifikasi status pembayaran tiket Anda...',
        type: 'info',
      });
      syncPaymentMutation.mutate(orderIdFromUrl, {
        onSuccess: () => {
          setSyncStatusMsg({
            text: isSim
              ? '⚡ Pembayaran Simulasi Manual Berhasil Lunas! E-tiket resmi Anda telah aktif dan siap digunakan.'
              : '🎉 Pembayaran berhasil dikonfirmasi! E-tiket Anda telah diterbitkan.',
            type: 'success',
          });
          setPage(1);
          setSearch('');
          queryClient.invalidateQueries({ queryKey: ['tickets'] });
          queryClient.invalidateQueries({ queryKey: ['my-active-tickets-summary'] });
          refetch();
          setTimeout(() => {
            setSyncStatusMsg(null);
            setSearchParams({}, { replace: true });
          }, 4500);
        },
        onError: () => {
          // Still refetch in case backend already reconciled it
          queryClient.invalidateQueries({ queryKey: ['tickets'] });
          queryClient.invalidateQueries({ queryKey: ['my-active-tickets-summary'] });
          refetch();
          setTimeout(() => {
            setSyncStatusMsg(null);
          }, 3000);
        },
      });
    }
  }, [orderIdFromUrl]);

  // Full manual sync button handler
  const handleFullSyncTickets = async () => {
    setIsSyncingAll(true);
    try {
      await queryClient.invalidateQueries({ queryKey: ['tickets'] });
      await queryClient.invalidateQueries({ queryKey: ['my-active-tickets-summary'] });
      await refetch();
      setSyncStatusMsg({ text: 'Daftar tiket telah disinkronkan & diperbarui.', type: 'success' });
      setTimeout(() => setSyncStatusMsg(null), 3000);
    } finally {
      setIsSyncingAll(false);
    }
  };

  // Hide footer when ticket detail modal is open
  useEffect(() => {
    if (selectedTicket) {
      document.body.setAttribute('data-hide-footer', 'true');
    } else {
      document.body.removeAttribute('data-hide-footer');
    }
    return () => {
      document.body.removeAttribute('data-hide-footer');
    };
  }, [selectedTicket]);

  // Auto-refresh 30-second countdown for dynamic barcode
  useEffect(() => {
    if (!selectedTicket || !isQrOpen) return;
    const currentType = activeTicket?.barcodeType || 'DYNAMIC';
    const isDynamic = currentType === 'DYNAMIC' || (currentType === 'BOTH' && barcodeDisplayMode === 'DYNAMIC');
    if (!isDynamic) return;

    const interval = setInterval(() => {
      const sec = Math.floor(Date.now() / 1000) % 30;
      const remaining = 30 - sec;
      setCountdownSeconds(remaining);

      // On new 30s window boundary, refetch rotating dynamic token
      if (remaining === 30 || remaining === 29) {
        queryClient.invalidateQueries({ queryKey: ['ticket', selectedTicket.id] });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [selectedTicket?.id, isQrOpen, activeTicket?.barcodeType, barcodeDisplayMode, queryClient]);

  const handleManualRefresh = async () => {
    if (!selectedTicket?.id || isManualRefreshing) return;
    setIsManualRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['ticket', selectedTicket.id] });
    const sec = Math.floor(Date.now() / 1000) % 30;
    setCountdownSeconds(30 - sec);
    setTimeout(() => setIsManualRefreshing(false), 500);
  };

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
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-[#200c10]" />
        <div className={is2x ? "grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 sm:gap-3.5" : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${is2x ? 'h-48 sm:h-56' : 'h-64 sm:h-72'} animate-pulse rounded-2xl sm:rounded-3xl bg-slate-200 dark:bg-[#200c10]`} />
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

        {/* Controls: Search Bar + Refresh/Sync Button + Single Grid Toggle Button */}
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

          {/* Sync & Refresh Button */}
          <button
            type="button"
            onClick={handleFullSyncTickets}
            disabled={isSyncingAll}
            className="flex h-10 sm:h-[42px] items-center space-x-1.5 rounded-2xl border border-[#ebdcc4] bg-white px-3 sm:px-3.5 text-xs font-bold text-[#5a3825] shadow-xs hover:border-red-400 hover:text-red-600 hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:border-red-500 cursor-pointer transition-all active:scale-95 shrink-0"
            title="Sinkronkan & Muat Ulang Tiket Terbaru"
          >
            <RefreshCw className={`h-4 w-4 ${isSyncingAll ? 'animate-spin text-red-600 dark:text-amber-400' : ''}`} />
            <span className="hidden sm:inline">Sinkronkan</span>
          </button>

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

      {/* Sync / Midtrans Notification Banner */}
      {syncStatusMsg && (
        <div
          className={`flex items-center space-x-2.5 rounded-2xl p-4 text-xs font-semibold border shadow-sm animate-in fade-in slide-in-from-top-2 ${
            syncStatusMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
              : syncStatusMsg.type === 'error'
              ? 'bg-red-50 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800'
              : 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800'
          }`}
        >
          {syncStatusMsg.type === 'success' && <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
          {syncStatusMsg.type === 'error' && <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 shrink-0" />}
          {syncStatusMsg.type === 'info' && <Loader2 className="h-5 w-5 animate-spin text-amber-600 dark:text-amber-400 shrink-0" />}
          <span>{syncStatusMsg.text}</span>
        </div>
      )}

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
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-[#45141b] dark:text-[#decbaa] dark:hover:bg-[#200c10]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
            Halaman {page} dari {pagination.totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
            disabled={page >= pagination.totalPages}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 disabled:opacity-40 dark:border-[#45141b] dark:text-[#decbaa] dark:hover:bg-[#200c10]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* Rich E-Ticket Modal with Top Organizer Thumbnail, Order/Ticket IDs, */}
      {/* Payment Amount, Refund Policy, Inclusions, and Contact Details */}
      {/* ========================================================================= */}
      {selectedTicket && activeTicket && (
        <div className="fixed inset-0 z-[100] overflow-y-auto bg-black/90 backdrop-blur-md p-3 sm:p-6 animate-fadeIn">
          <div className="min-h-full flex items-start sm:items-center justify-center pt-4 sm:pt-8 pb-32 sm:pb-40">
            <div className="relative w-full max-w-md sm:max-w-lg overflow-hidden rounded-3xl glass-card-rainbow shadow-2xl animate-in fade-in zoom-in-95 duration-150 bg-[#fffdfa] dark:bg-[#18080b] border border-[#ebdcc4] dark:border-[#381015] flex flex-col my-auto">
            {/* 1. Top Event Image / Thumbnail Inputted by Organizer */}
            <div className="relative h-32 sm:h-40 w-full bg-gradient-to-r from-red-950 via-rose-950 to-amber-950 overflow-hidden shrink-0">
              {activeTicket.eventBannerUrl ? (
                <img
                  src={activeTicket.eventBannerUrl}
                  alt={activeTicket.eventTitle || 'Event Banner Thumbnail'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-red-900 to-amber-900 text-white/60 text-xs font-bold">
                  Festival & Concert Visual Banner
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

              {/* Top Controls Overlay */}
              <div className="absolute top-3 left-3.5 right-3.5 flex items-center justify-between z-10">
                <span className="rounded-full bg-black/60 backdrop-blur-md px-2.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300 border border-amber-500/30">
                  RAMAIKAN E-TICKET PASS
                </span>
                <button
                  onClick={() => setSelectedTicket(null)}
                  className="rounded-full bg-black/70 backdrop-blur-md p-1.5 text-white hover:bg-red-600 transition cursor-pointer shadow-md border border-white/20"
                  aria-label="Tutup Modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Event Title & Venue on Banner */}
              <div className="absolute bottom-3 left-3.5 right-3.5 z-10 text-white space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-emerald-500/90 text-white text-[9px] font-black px-2 py-0.5 shadow-xs">
                    {activeTicket.status}
                  </span>
                  <span className="rounded-full bg-white/20 backdrop-blur-md px-2 py-0.5 text-[9px] font-bold text-white">
                    {activeTicket.categoryName || 'GENERAL'}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-black text-white leading-snug drop-shadow-md truncate">
                  {activeTicket.eventTitle || 'Event Pass'}
                </h2>
                <div className="flex items-center text-[11px] text-white/80 gap-1 truncate">
                  <MapPin className="h-3 w-3 text-rose-400 shrink-0" />
                  <span className="truncate">{activeTicket.venueName || 'Venue'} · {activeTicket.venueAddress || 'Lokasi'}</span>
                </div>
              </div>
            </div>

            {/* Modal Content Body - Unified Single Card Scroll */}
            <div className="p-4 sm:p-5 space-y-3">
              {/* 2. Order ID, Ticket ID, Jumlah Pembayaran & Tanggal Terbit */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-2xl bg-[#f7edd9]/60 dark:bg-[#200c10]/60 p-3.5 border border-[#ebdcc4]/60 dark:border-[#45141b]/60 text-xs">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Order ID</span>
                  <span className="font-mono font-bold text-[#2c1710] dark:text-[#fff8eb] block truncate" title={activeTicket.orderId}>
                    {activeTicket.orderId ? activeTicket.orderId.slice(0, 10) + '...' : '-'}
                  </span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Ticket ID</span>
                  <span className="font-mono font-bold text-red-600 dark:text-red-400 block truncate" title={activeTicket.id}>
                    {activeTicket.id ? activeTicket.id.slice(0, 10) + '...' : '-'}
                  </span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Jumlah Pembayaran</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400 block truncate">
                    {formatCurrency(activeTicket.price || 0)}
                  </span>
                </div>
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Date of Issue</span>
                  <span className="font-medium text-[#2c1710] dark:text-[#fff8eb] block truncate">
                    {formatShortDate(activeTicket.createdAt)}
                  </span>
                </div>
              </div>

              {/* 3. Valid On & Kebijakan Refund (ON/OFF sesuai organizer) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Valid On Card */}
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 space-y-1 dark:border-[#45141b] dark:bg-[#200c10]/50">
                  <span className="text-[10px] font-black uppercase text-[#a88d7b] flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-red-500" />
                    Valid On (Jadwal Acara)
                  </span>
                  <p className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb]">
                    {formatDate(activeTicket.eventStartAt || activeTicket.createdAt)}
                  </p>
                  {activeTicket.eventEndAt && (
                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                      s/d {formatDate(activeTicket.eventEndAt)}
                    </p>
                  )}
                </div>

                {/* Kebijakan Refund Card */}
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 space-y-1 dark:border-[#45141b] dark:bg-[#200c10]/50">
                  <span className="text-[10px] font-black uppercase text-[#a88d7b] flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-emerald-500" />
                    Kebijakan Refund
                  </span>
                  <div>
                    {activeTicket.isRefundable ? (
                      <div className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2.5 py-0.5 text-[11px] font-black text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                        <span>🟢 Bisa Refund (Dapat Dikembalikan)</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1 rounded-full bg-neutral-100 dark:bg-[#200c10] px-2.5 py-0.5 text-[11px] font-black text-neutral-600 dark:text-[#decbaa] border border-neutral-300 dark:border-[#381015]">
                        <span>🔴 Non-Refundable (Tidak Dapat Refund)</span>
                      </div>
                    )}
                  </div>
                  <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                    {activeTicket.isRefundable
                      ? 'Kategori tiket ini memenuhi syarat pengembalian dana pembatalan.'
                      : 'Tiket ini bersifat final dan tidak dapat ditukar atau direfund.'}
                  </p>
                </div>
              </div>

              {/* 4. What's Included / Fasilitas Tiket */}
              <div className="rounded-2xl bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-amber-500/5 p-3.5 border border-amber-500/20 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                    What's Included / Fasilitas Tiket:
                  </span>
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-black text-amber-800 dark:text-amber-300">
                    {activeTicket.categoryName}
                  </span>
                </div>
                <p className="text-xs font-semibold text-[#2c1710] dark:text-[#fff8eb] leading-relaxed">
                  {activeTicket.whatsIncluded ||
                    'Akses masuk pintu resmi venue acara, gelang festival wristband, dan akses area pertunjukan musik.'}
                </p>
              </div>

              {/* 5. Identitas Pemegang Tiket & Contact Details */}
              <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 space-y-3 dark:border-[#45141b] dark:bg-[#200c10]/50 text-xs">
                <div className="flex items-center justify-between border-b border-[#ebdcc4]/60 dark:border-[#381015] pb-2">
                  <span className="text-[11px] font-black uppercase text-[#5a3825] dark:text-[#decbaa]">
                    👤 Data Identitas & Kontak Penonton
                  </span>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    Terkirim ke Email Ini
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Nama Lengkap (Sesuai KTP)</span>
                    <span className="font-black text-[#2c1710] dark:text-[#fff8eb]">{activeTicket.holderName}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Nomor Induk Kependudukan (NIK)</span>
                    <span className="font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      {activeTicket.holderNik || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Email Address (Penerima Tiket)</span>
                    <span className="font-medium text-[#2c1710] dark:text-[#fff8eb] break-all">
                      {activeTicket.holderEmail}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Nomor WhatsApp / HP</span>
                    <span className="font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      {activeTicket.holderPhone || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Kontak Darurat (Emergency)</span>
                    <span className="font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      {activeTicket.emergencyContact || '-'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-[#a88d7b] block uppercase">Hotline Penyelenggara</span>
                    <span className="font-mono font-bold text-red-600 dark:text-amber-400">
                      {activeTicket.organizerPhone || '0812-RAMAIKAN'}
                    </span>
                  </div>
                </div>
              </div>

              {/* 6. Dynamic QR Section with Toggle Open/Close */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-1.5">
                    <QrCode className="h-4 w-4 text-red-500" />
                    <span>Dynamic Gate Scanner QR & Passcode</span>
                  </span>

                  <button
                    type="button"
                    onClick={() => setIsQrOpen((prev) => !prev)}
                    className="flex items-center space-x-1 rounded-xl bg-[#f7edd9] dark:bg-[#200c10] px-2.5 py-1 text-xs font-bold text-red-600 dark:text-amber-400 transition hover:bg-[#ebdcc4] cursor-pointer"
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

                {isQrOpen ? (
                  <div className="rounded-3xl border-2 border-dashed border-red-400 bg-[#fffdf8] dark:bg-[#1a0a0d] p-4 sm:p-5 text-center space-y-3 shadow-inner animate-in fade-in duration-200">
                    {/* Segmented Switch if event allows BOTH */}
                    {activeTicket.barcodeType === 'BOTH' && (
                      <div className="inline-flex p-1 rounded-2xl bg-stone-100 dark:bg-white/10 border border-stone-200 dark:border-white/10 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setBarcodeDisplayMode('DYNAMIC')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition cursor-pointer ${
                            barcodeDisplayMode === 'DYNAMIC'
                              ? 'bg-orange-600 text-white shadow-sm'
                              : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Dinamis (30s)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBarcodeDisplayMode('STATIC')}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl transition cursor-pointer ${
                            barcodeDisplayMode === 'STATIC'
                              ? 'bg-orange-600 text-white shadow-sm'
                              : 'text-stone-600 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white'
                          }`}
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Statis</span>
                        </button>
                      </div>
                    )}

                    {/* QR Code Display - Large & Clear */}
                    {isDetailLoading && !activeTicket.dynamicQrToken ? (
                      <div className="h-48 flex items-center justify-center">
                        <Loader2 className="h-8 w-8 animate-spin text-red-600" />
                      </div>
                    ) : (
                      <div className="inline-flex flex-col items-center justify-center p-3.5 bg-white rounded-2xl shadow-lg border border-[#ebdcc4] dark:border-[#45141b] relative">
                        <QRCodeSVG
                          value={
                            (activeTicket.barcodeType === 'STATIC' || (activeTicket.barcodeType === 'BOTH' && barcodeDisplayMode === 'STATIC'))
                              ? activeTicket.ticketCode
                              : (activeTicket.dynamicQrToken || activeTicket.ticketCode)
                          }
                          size={200}
                          level="H"
                          includeMargin
                        />
                      </div>
                    )}

                    {/* Barcode Type Specific Banner & Refresh Timer */}
                    {(activeTicket.barcodeType === 'DYNAMIC' || (activeTicket.barcodeType === 'BOTH' && barcodeDisplayMode === 'DYNAMIC') || !activeTicket.barcodeType) ? (
                      <div className="space-y-2.5 max-w-sm mx-auto">
                        {/* Live 30s Countdown Bar */}
                        <div className="p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-800/40 text-xs text-left">
                          <div className="flex items-center justify-between font-bold text-purple-900 dark:text-purple-300">
                            <span className="flex items-center gap-1.5">
                              <RefreshCw className={`w-3.5 h-3.5 text-purple-600 ${isManualRefreshing ? 'animate-spin' : ''}`} />
                              <span>Auto-refresh dalam:</span>
                            </span>
                            <span className="font-mono font-black text-sm text-purple-700 dark:text-purple-300">
                              {countdownSeconds} detik
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="mt-2 h-1.5 w-full rounded-full bg-purple-200 dark:bg-purple-900/50 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-purple-500 to-indigo-600 transition-all duration-1000 ease-linear rounded-full"
                              style={{ width: `${(countdownSeconds / 30) * 100}%` }}
                            />
                          </div>

                          <div className="mt-2.5 flex items-center justify-between text-[11px]">
                            <span className="text-purple-700/80 dark:text-purple-400 flex items-center gap-1 font-semibold">
                              <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                              <span>Anti-Screenshot Aktif</span>
                            </span>
                            <button
                              type="button"
                              onClick={handleManualRefresh}
                              disabled={isManualRefreshing}
                              className="font-bold text-purple-700 dark:text-purple-300 hover:underline flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <RefreshCw className={`w-3 h-3 ${isManualRefreshing ? 'animate-spin' : ''}`} />
                              <span>Segarkan Sekarang</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1 text-center">
                          <div className="flex items-center justify-center space-x-1 text-xs font-mono font-black text-[#2c1710] dark:text-white">
                            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                            <span>KODE TIKET: {activeTicket.ticketCode}</span>
                          </div>
                          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                            Tunjukkan QR dinamis ini kepada petugas scanner di gate masuk. Barcode diperbarui tiap 30 detik untuk keamanan tiket Anda.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 max-w-sm mx-auto">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 text-xs font-bold border border-blue-200 dark:border-blue-800">
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Barcode Biasa (Statis Standar)</span>
                        </div>

                        <div className="space-y-1 text-center">
                          <div className="flex items-center justify-center space-x-1 text-xs font-mono font-black text-[#2c1710] dark:text-white">
                            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                            <span>KODE TIKET: {activeTicket.ticketCode}</span>
                          </div>
                          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                            Barcode statis standar. Tunjukkan kepada petugas scanner di gate saat memasuki area acara.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#ebdcc4] bg-[#f7edd9]/50 dark:border-[#45141b] dark:bg-[#200c10]/50 p-3.5 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <ShieldCheck className="h-4 w-4 text-amber-600" />
                      <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb]">
                        QR Pass Passcode (Disembunyikan)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsQrOpen(true)}
                      className="rounded-xl bg-gradient-to-r from-red-600 to-amber-500 px-3.5 py-1 text-xs font-bold text-white shadow-sm hover:opacity-95 cursor-pointer"
                    >
                      Buka QR Pass
                    </button>
                  </div>
                )}
              </div>

              {/* 7. Penyelenggara Acara & Rating */}
              <div className="flex items-center justify-between rounded-2xl bg-[#fffdf8] dark:bg-[#200c10]/80 p-3 border border-[#ebdcc4]/60 dark:border-[#45141b]/60">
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

                <div className="flex items-center space-x-1 bg-[#fef9c3] dark:bg-amber-950/60 px-2.5 py-1 rounded-xl border border-[#fef08a] dark:border-amber-900/60 shrink-0">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {activeTicket.organizerRating ? activeTicket.organizerRating.toFixed(1) : '5.0'}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions: Print & Download */}
            <div className="p-4 sm:p-5 border-t border-[#ebdcc4]/80 dark:border-[#381015] bg-[#fffdfa] dark:bg-[#18080b] flex space-x-3">
              <button
                type="button"
                onClick={handlePrintTicket}
                className="flex-1 flex items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-white py-3 text-xs font-black shadow-lg shadow-red-500/20 hover:opacity-95 active:scale-95 transition cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>Unduh / Cetak E-Ticket Lengkap</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedTicket(null)}
                className="flex items-center justify-center space-x-1.5 rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/60 transition cursor-pointer"
                title="Tutup Modal"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Tutup</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* ========================================================================= */}
      {/* Rating & Feedback Submission Modal (with 1-7 days rule notice) */}
      {/* ========================================================================= */}
      {ratingTicket && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-fadeIn">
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
