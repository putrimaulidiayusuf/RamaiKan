import { useState } from 'react';
import { useMyTickets, useTicket } from '../../hooks/useTicketing';
import { QRCodeSVG } from 'qrcode.react';
import {
  Ticket as TicketIcon, Calendar, CheckCircle2, Clock,
  XCircle, QrCode, X, Search, AlertCircle, ChevronLeft, ChevronRight,
  Loader2, MapPin, Download, Eye, EyeOff, ShieldCheck,
  Armchair, Footprints, Sparkles, Printer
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

  const { data, isLoading, isError, error } = useMyTickets(page, 12);
  const { data: detailedTicket, isLoading: isDetailLoading } = useTicket(selectedTicket?.id || '');

  const tickets = data?.data ?? [];
  const pagination = data?.pagination;
  const activeTicket = detailedTicket || selectedTicket;

  const filteredTickets = tickets.filter(
    (t) =>
      t.ticketCode.toLowerCase().includes(search.toLowerCase()) ||
      t.holderName.toLowerCase().includes(search.toLowerCase()) ||
      (t.eventTitle && t.eventTitle.toLowerCase().includes(search.toLowerCase())) ||
      (t.categoryName && t.categoryName.toLowerCase().includes(search.toLowerCase()))
  );

  const handlePrintTicket = () => {
    window.print();
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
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
    <div className="space-y-8">
      {/* Header & Search Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            Tiket <span className="rainbow-text">Saya</span>
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola tiket konser resmi, nomor kursi/kategori, dan dynamic QR gate pass.
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Cari kode, nama acara, atau kategori..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-2xl border border-slate-200/80 bg-white/70 py-2.5 pl-10 pr-4 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 dark:border-slate-700/80 dark:bg-slate-900/70 dark:text-white"
          />
        </div>
      </div>

      {/* Empty State */}
      {filteredTickets.length === 0 ? (
        <div className="glass-card rounded-3xl p-12 text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <TicketIcon className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Belum Ada Tiket Ditemukan</h3>
          <p className="mx-auto max-w-sm text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Anda belum memiliki tiket terdaftar atau pencarian tidak cocok. Temukan konser idaman Anda di katalog acara!
          </p>
        </div>
      ) : (
        /* Ticket Grid */
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredTickets.map((ticket) => {
            const BadgeIcon = statusBadge[ticket.status as TicketStatus]?.icon || CheckCircle2;
            const badge = statusBadge[ticket.status as TicketStatus] || {
              label: ticket.status,
              style: 'bg-slate-100 text-slate-700',
            };

            return (
              <div
                key={ticket.id}
                className="glass-card rounded-3xl overflow-hidden flex flex-col justify-between group transition-all duration-300 hover:scale-[1.02] relative"
              >
                {/* Top Banner & Category */}
                <div className="relative h-28 bg-gradient-to-r from-indigo-900 via-purple-900 to-pink-900 p-4 flex flex-col justify-between text-white overflow-hidden">
                  {ticket.eventBannerUrl && (
                    <img
                      src={ticket.eventBannerUrl}
                      alt={ticket.eventTitle || 'Event'}
                      className="absolute inset-0 h-full w-full object-cover opacity-40 group-hover:scale-105 transition-transform"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-black/30 to-transparent" />

                  <div className="relative z-10 flex items-center justify-between">
                    <span className={`inline-flex items-center space-x-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black ${badge.style}`}>
                      <BadgeIcon className="h-3 w-3" />
                      <span>{badge.label}</span>
                    </span>
                    <span className="rounded-full bg-white/20 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-black text-white">
                      {ticket.categoryName || 'GENERAL'}
                    </span>
                  </div>

                  <div className="relative z-10">
                    <h3 className="font-black text-sm sm:text-base line-clamp-1 text-white">
                      {ticket.eventTitle || 'RamaiKan Music Festival'}
                    </h3>
                  </div>
                </div>

                {/* Body Details */}
                <div className="p-5 space-y-3.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    {/* Ticket Code & Seat */}
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
                      <div>
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Kode Tiket</span>
                        <span className="font-mono text-sm font-black text-indigo-600 dark:text-indigo-400">
                          {ticket.ticketCode}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] font-bold text-slate-400 block uppercase">Penempatan Kursi</span>
                        <span className="flex items-center space-x-1 text-xs font-black text-slate-900 dark:text-white justify-end">
                          {ticket.categoryPosture === 'DUDUK' ? (
                            <Armchair className="h-3.5 w-3.5 text-purple-500" />
                          ) : (
                            <Footprints className="h-3.5 w-3.5 text-pink-500" />
                          )}
                          <span>{ticket.seatLabel || 'Festival Standing'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Venue & Time Info */}
                    <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 pt-1">
                      {ticket.venueName && (
                        <div className="flex items-center space-x-2">
                          <MapPin className="h-3.5 w-3.5 text-pink-500 shrink-0" />
                          <span className="truncate">{ticket.venueName} · {ticket.venueAddress}</span>
                        </div>
                      )}
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                        <span>Waktu Acara: {formatShortDate(ticket.eventStartAt || ticket.createdAt)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-0.5">
                        <span>Pemilik: {ticket.holderName}</span>
                      </div>
                    </div>
                  </div>

                  {/* Open QR Action */}
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedTicket(ticket);
                      setIsQrOpen(true);
                    }}
                    className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 py-2.5 text-xs font-black text-white shadow-md hover:opacity-95 active:scale-95 transition"
                  >
                    <QrCode className="h-4 w-4" />
                    <span>Buka Detail & QR Pass →</span>
                  </button>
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

      {/* Rich E-Ticket Modal with Toggleable Dynamic QR */}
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
            <div className="space-y-2 border-b border-slate-200/80 dark:border-slate-700/80 pb-4">
              <div className="flex items-center space-x-2">
                <span className="rounded-full bg-gradient-to-r from-pink-500 to-purple-600 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider text-white">
                  RAMAIKAN E-TICKET PASS
                </span>
                <span className="rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-bold px-2 py-0.5">
                  {activeTicket.status}
                </span>
              </div>

              <h2 className="text-xl font-black text-slate-900 dark:text-white leading-tight">
                {activeTicket.eventTitle || 'Concert Event Pass'}
              </h2>

              <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <div className="flex items-center space-x-1.5">
                  <MapPin className="h-3.5 w-3.5 text-pink-500 shrink-0" />
                  <span>{activeTicket.venueName || 'Hall Venue'} · {activeTicket.venueAddress || 'Arena'}</span>
                </div>
                <div className="flex items-center space-x-1.5">
                  <Calendar className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <span>Waktu Pertunjukan: {formatDate(activeTicket.eventStartAt || activeTicket.createdAt)}</span>
                </div>
              </div>
            </div>

            {/* Ticket Holder & Seat Category Specs */}
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-white/60 dark:bg-slate-800/60 p-3.5 border border-slate-200/60 dark:border-slate-700/60 text-xs">
              <div>
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Pemegang Tiket</span>
                <span className="font-black text-slate-900 dark:text-white">{activeTicket.holderName}</span>
                <span className="text-[10px] text-slate-500 block truncate">{activeTicket.holderEmail}</span>
              </div>

              <div className="text-right">
                <span className="text-[10px] font-bold text-slate-400 block uppercase">Kategori & Kursi</span>
                <span className="font-black text-indigo-600 dark:text-indigo-400 block">
                  {activeTicket.categoryName || 'GENERAL'}
                </span>
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {activeTicket.seatLabel || 'Standing'}
                </span>
              </div>
            </div>

            {/* Dynamic QR Section with Toggle Open/Close */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center space-x-1.5">
                  <QrCode className="h-4 w-4 text-indigo-500" />
                  <span>Dynamic Gate Scanner QR</span>
                </span>

                <button
                  type="button"
                  onClick={() => setIsQrOpen((prev) => !prev)}
                  className="flex items-center space-x-1 rounded-xl bg-slate-100 dark:bg-slate-800 px-2.5 py-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 transition hover:bg-slate-200"
                >
                  {isQrOpen ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Tutup QR</span>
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
                <div className="rounded-3xl bg-white p-5 shadow-inner ring-1 ring-slate-200 flex flex-col items-center space-y-3">
                  {isDetailLoading && !activeTicket.dynamicQrToken ? (
                    <div className="h-52 flex items-center justify-center">
                      <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
                    </div>
                  ) : (
                    <QRCodeSVG
                      value={activeTicket.dynamicQrToken || activeTicket.ticketCode}
                      size={200}
                      level="H"
                      includeMargin
                    />
                  )}

                  <div className="text-center space-y-1">
                    <p className="font-mono text-sm font-black text-slate-900 tracking-wider">
                      {activeTicket.ticketCode}
                    </p>
                    <div className="flex items-center justify-center space-x-1 text-[11px] text-emerald-600 font-bold">
                      <Sparkles className="h-3 w-3" />
                      <span>Dynamic TOTP Aktif (Otomatis Diperbarui)</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl bg-slate-100/80 dark:bg-slate-800/80 p-8 text-center space-y-3 border border-dashed border-slate-300 dark:border-slate-700">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
                    <ShieldCheck className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      QR Code Disembunyikan
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Klik "Buka QR" saat Anda sudah berada di depan gate scanner venue.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsQrOpen(true)}
                    className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700"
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
                className="flex-1 flex items-center justify-center space-x-2 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 py-3 text-xs font-black shadow-lg hover:opacity-90 active:scale-95 transition"
              >
                <Download className="h-4 w-4" />
                <span>Unduh E-Ticket (Print)</span>
              </button>
              <button
                type="button"
                onClick={handlePrintTicket}
                className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white/80 dark:border-slate-700 dark:bg-slate-800/80 p-3 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
                title="Cetak Tiket"
              >
                <Printer className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TicketsPage;
