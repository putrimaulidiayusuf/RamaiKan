import { useState } from 'react';
import { useMyTickets, useTicket } from '../../hooks/useTicketing';
import { QRCodeSVG } from 'qrcode.react';
import {
  Ticket as TicketIcon, Calendar, CheckCircle2, Clock,
  XCircle, QrCode, X, Search, AlertCircle, ChevronLeft, ChevronRight, Loader2
} from 'lucide-react';
import type { Ticket, TicketStatus } from '../../types';

const statusBadge: Record<TicketStatus, { label: string; style: string; icon: typeof CheckCircle2 }> = {
  UNUSED: {
    label: 'AKTIF / TERBIT',
    style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    icon: CheckCircle2,
  },
  ISSUED: {
    label: 'AKTIF / TERBIT',
    style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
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
    label: 'BATAL',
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

export const TicketsPage = () => {
  const [page, setPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [search, setSearch] = useState('');

  const { data, isLoading, isError, error } = useMyTickets(page, 10);
  const { data: detailedTicket, isLoading: isDetailLoading } = useTicket(selectedTicket?.id || '');

  const tickets = data?.data ?? [];
  const pagination = data?.pagination;
  const activeTicket = detailedTicket || selectedTicket;


  const filteredTickets = tickets.filter(
    (t) =>
      t.ticketCode.toLowerCase().includes(search.toLowerCase()) ||
      t.holderName.toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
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
    <div className="space-y-6">
      {/* Header & Search */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Tiket Saya</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola dan tampilkan QR code tiket masuk acara Anda.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari kode / pemegang..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Empty State */}
      {filteredTickets.length === 0 ? (
        <div className="flex min-h-[40vh] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400">
            <TicketIcon className="h-8 w-8" />
          </div>
          <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">Belum Ada Tiket</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-400">
            Anda belum memiliki tiket terdaftar. Jelajahi event seru dan pesan tiket Anda sekarang!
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
                className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:shadow-md dark:border-slate-800 dark:bg-slate-900 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className={`inline-flex items-center space-x-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.style}`}>
                    <BadgeIcon className="h-3.5 w-3.5" />
                    <span>{badge.label}</span>
                  </span>
                  <span className="font-mono text-xs text-slate-400">ID: {ticket.id.slice(0, 8)}</span>
                </div>

                <div>
                  <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Kode Tiket</p>
                  <p className="font-mono text-lg font-bold text-slate-900 dark:text-white">{ticket.ticketCode}</p>
                </div>

                <div className="space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                  <div className="flex justify-between">
                    <span>Pemegang Tiket:</span>
                    <span className="font-semibold text-slate-900 dark:text-white">{ticket.holderName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tanggal Terbit:</span>
                    <span>{formatDate(ticket.createdAt)}</span>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedTicket(ticket)}
                  className="flex w-full items-center justify-center space-x-2 rounded-xl bg-indigo-50 py-2.5 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Tampilkan QR Code Gate →</span>
                </button>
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

      {/* QR Code Modal Dialog */}
      {selectedTicket && activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setSelectedTicket(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <span className="inline-block rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                DYNAMIC GATE QR TICKET
              </span>
              <h3 className="mt-2 text-xl font-extrabold text-slate-900 dark:text-white">
                {activeTicket.holderName}
              </h3>
              <p className="font-mono text-xs text-slate-500">{activeTicket.ticketCode}</p>
            </div>

            {/* QR Code Render */}
            <div className="flex justify-center rounded-2xl bg-white p-4 shadow-inner ring-1 ring-slate-200 min-h-[232px] items-center">
              {isDetailLoading && !activeTicket.dynamicQrToken ? (
                <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
              ) : (
                <QRCodeSVG
                  value={activeTicket.dynamicQrToken || activeTicket.ticketCode}
                  size={200}
                  level="H"
                  includeMargin
                />
              )}
            </div>

            <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center justify-center space-x-1">
                <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                <span>Terbit: {formatDate(activeTicket.createdAt)}</span>
              </div>
              <p className="text-[11px] text-slate-400">
                Tunjukkan QR code dinamis ini kepada Gate Staff saat memasuki lokasi acara.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TicketsPage;
