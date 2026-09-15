import { useState, useMemo } from 'react';
import {
  TrendingUp, Search, CheckCircle2, Clock, X, XCircle, RefreshCw,
  Building2, AlertCircle, FileText, Check, DollarSign, Eye, Users,
} from 'lucide-react';
import { Pagination } from '../common/Pagination';
import { formatCurrency } from '../../utils';

const formatDateTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

const BANK_VISUALS: Record<string, { bg: string; text: string; accent: string; label: string }> = {
  BCA: { bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', accent: 'border-blue-200 dark:border-blue-800', label: 'BCA' },
  MANDIRI: { bg: 'bg-indigo-50 dark:bg-indigo-950/40', text: 'text-indigo-700 dark:text-indigo-300', accent: 'border-indigo-200 dark:border-indigo-800', label: 'Mandiri' },
  BRI: { bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-700 dark:text-sky-300', accent: 'border-sky-200 dark:border-sky-800', label: 'BRI' },
  BNI: { bg: 'bg-orange-50 dark:bg-orange-950/40', text: 'text-orange-700 dark:text-orange-300', accent: 'border-orange-200 dark:border-orange-800', label: 'BNI' },
};

const getBankVisual = (bank: string) =>
  BANK_VISUALS[bank?.toUpperCase()] || { bg: 'bg-slate-50 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300', accent: 'border-slate-200 dark:border-slate-700', label: bank || '-' };

const REJECT_PRESETS = [
  'Nomor rekening tidak valid / tidak ditemukan',
  'Nama pemilik rekening tidak cocok dengan PIC',
  'Event belum selesai settlement',
  'Saldo event tidak mencukupi nominal pencairan',
  'Duplikasi pengajuan pencairan',
];

interface AdminPayoutsTabProps {
  adminPayoutsData: any;
  isAdminPayoutsLoading: boolean;
  refetchAdminPayouts: () => void;
  payoutsPage: number;
  setPayoutsPage: (p: number) => void;
  payoutsStatusFilter: string;
  setPayoutsStatusFilter: (s: string) => void;
  approvePayoutMutation: any;
  rejectPayoutMutation: any;
}

export const AdminPayoutsTab = ({
  adminPayoutsData,
  isAdminPayoutsLoading,
  refetchAdminPayouts,
  payoutsPage,
  setPayoutsPage,
  payoutsStatusFilter,
  setPayoutsStatusFilter,
  approvePayoutMutation,
  rejectPayoutMutation,
}: AdminPayoutsTabProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPayoutToReject, setSelectedPayoutToReject] = useState<any | null>(null);
  const [payoutRejectReason, setPayoutRejectReason] = useState('');
  const [detailPayout, setDetailPayout] = useState<any | null>(null);
  const [confirmApprovePayout, setConfirmApprovePayout] = useState<any | null>(null);

  const payouts: any[] = adminPayoutsData?.data || [];

  const filteredPayouts = useMemo(() => {
    if (!searchQuery) return payouts;
    const q = searchQuery.toLowerCase();
    return payouts.filter((p: any) => {
      const org = (p.organizerName || '').toLowerCase();
      const event = (p.eventTitle || '').toLowerCase();
      const id = (p.id || '').toLowerCase();
      const acct = (p.destinationAccount || '').toLowerCase();
      return org.includes(q) || event.includes(q) || id.includes(q) || acct.includes(q);
    });
  }, [payouts, searchQuery]);

  // Stats
  const totalItems = adminPayoutsData?.pagination?.totalItems ?? payouts.length;
  const pendingPayouts = payouts.filter((p: any) => p.status === 'PENDING');
  const approvedPayouts = payouts.filter((p: any) => p.status === 'APPROVED');
  const failedPayouts = payouts.filter((p: any) => p.status === 'FAILED');
  const totalApprovedAmount = approvedPayouts.reduce((s: number, p: any) => s + (p.amount || 0), 0);
  const totalPendingAmount = pendingPayouts.reduce((s: number, p: any) => s + (p.amount || 0), 0);

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <TrendingUp className="h-6 w-6 text-amber-600 dark:text-amber-400" />
            <span>Manajemen Pencairan Dana</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Tinjau, validasi rekening, dan setujui penarikan saldo pendapatan tiket oleh Organizer & Vendor secara akurat.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => refetchAdminPayouts()}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition active:scale-95 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isAdminPayoutsLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── Executive Metric Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm dark:border-amber-900/60 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/50">
              <FileText className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Total Pengajuan</span>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{totalItems}</p>
          <p className="text-[11px] text-slate-500 mt-1">Akumulasi pengajuan pencairan</p>
        </div>

        <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-sm dark:border-rose-900/60 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-900/50">
              <Clock className="h-4 w-4 text-rose-600 dark:text-rose-400 animate-pulse" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Menunggu Review</span>
          </div>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400">{pendingPayouts.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">Nominal: {formatCurrency(totalPendingAmount)}</p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900/60 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/50">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Sudah Dicairkan</span>
          </div>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{approvedPayouts.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">Total: {formatCurrency(totalApprovedAmount)}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/50">
              <XCircle className="h-4 w-4 text-red-500 dark:text-red-400" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-500 dark:text-red-400">Ditolak</span>
          </div>
          <p className="text-2xl font-black text-slate-900 dark:text-white">{failedPayouts.length}</p>
          <p className="text-[11px] text-slate-500 mt-1">Pengajuan ditolak / gagal</p>
        </div>
      </div>

      {/* ── Search & Filter Bar ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari nama organizer, judul event, ID payout, atau nomor rekening..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs dark:border-slate-800 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <select
          value={payoutsStatusFilter}
          onChange={(e) => {
            setPayoutsStatusFilter(e.target.value);
            setPayoutsPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
        >
          <option value="">Semua Status</option>
          <option value="PENDING">Menunggu Persetujuan</option>
          <option value="APPROVED">Berhasil Dicairkan</option>
          <option value="FAILED">Ditolak</option>
        </select>
      </div>

      {/* ── Table ── */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-black uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
              <tr>
                <th className="px-5 py-4">Waktu</th>
                <th className="px-5 py-4">Pemohon</th>
                <th className="px-5 py-4">Event</th>
                <th className="px-5 py-4">Nominal</th>
                <th className="px-5 py-4">Rekening Tujuan</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {isAdminPayoutsLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <RefreshCw className="mx-auto h-6 w-6 animate-spin" />
                    <span className="mt-2 block text-xs">Memuat data pencairan dana...</span>
                  </td>
                </tr>
              ) : filteredPayouts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center">
                    <DollarSign className="mx-auto h-10 w-10 text-slate-300 mb-2" />
                    <span className="text-xs text-slate-400 block">Belum ada pengajuan pencairan dana.</span>
                  </td>
                </tr>
              ) : (
                filteredPayouts.map((p: any) => {
                  const bank = getBankVisual(p.destinationBank || '');
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
                      <td className="px-5 py-3.5 whitespace-nowrap text-slate-500">
                        {formatDateTime(p.requestedAt || p.createdAt)}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                            <Users className="h-3.5 w-3.5 text-slate-500" />
                          </div>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {p.organizerName || 'Organizer'}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                        {p.eventTitle || '-'}
                      </td>
                      <td className="px-5 py-3.5 font-black text-red-600 dark:text-amber-400 whitespace-nowrap">
                        {formatCurrency(p.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-bold ${bank.bg} ${bank.text} ${bank.accent}`}>
                          <Building2 className="h-3 w-3" />
                          {bank.label}
                        </span>
                        <span className="block font-mono text-[11px] text-slate-500 mt-0.5">{p.destinationAccount}</span>
                      </td>
                      <td className="px-5 py-3.5">
                        {p.status === 'APPROVED' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Dicairkan</span>
                          </span>
                        ) : p.status === 'PENDING' ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
                            <Clock className="h-3 w-3 animate-pulse" />
                            <span>Menunggu Review</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[10px] font-extrabold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-400">
                            <XCircle className="h-3 w-3" />
                            <span>Ditolak</span>
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {p.status === 'PENDING' ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setConfirmApprovePayout(p)}
                              disabled={approvePayoutMutation.isPending}
                              className="flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Setujui</span>
                            </button>
                            <button
                              onClick={() => {
                                setSelectedPayoutToReject(p);
                                setPayoutRejectReason('');
                              }}
                              className="flex items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50 dark:border-red-900 dark:bg-slate-900 dark:text-red-400 transition cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                              <span>Tolak</span>
                            </button>
                            <button
                              onClick={() => setDetailPayout(p)}
                              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 transition cursor-pointer"
                              title="Detail"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-end gap-2">
                            <span className="text-[11px] text-slate-400 italic">
                              {p.processedAt ? `Selesai ${formatDateTime(p.processedAt)}` : '-'}
                            </span>
                            <button
                              onClick={() => setDetailPayout(p)}
                              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 transition cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {adminPayoutsData?.pagination && (
          <Pagination
            currentPage={payoutsPage}
            totalPages={adminPayoutsData.pagination.totalPages || 1}
            totalItems={adminPayoutsData.pagination.totalItems}
            onPageChange={setPayoutsPage}
          />
        )}
      </div>

      {/* ── Approve Confirmation Modal ── */}
      {confirmApprovePayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="text-center mb-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/50 mb-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Konfirmasi Pencairan Dana</h3>
              <p className="text-xs text-slate-500 mt-1">
                Setujui pencairan <strong className="text-emerald-600">{formatCurrency(confirmApprovePayout.amount)}</strong> ke rekening:
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 dark:border-slate-700 dark:bg-slate-800/50">
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Pemohon</span>
                <span className="font-bold text-slate-900 dark:text-white">{confirmApprovePayout.organizerName || 'Organizer'}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Bank</span>
                <span className="font-bold text-slate-900 dark:text-white">{confirmApprovePayout.destinationBank}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-500">Rekening</span>
                <span className="font-bold font-mono text-slate-900 dark:text-white">{confirmApprovePayout.destinationAccount}</span>
              </div>
            </div>

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setConfirmApprovePayout(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  approvePayoutMutation.mutate(confirmApprovePayout.id);
                  setConfirmApprovePayout(null);
                }}
                disabled={approvePayoutMutation.isPending}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Setujui & Cairkan</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reject Payout Modal ── */}
      {selectedPayoutToReject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/50">
                <XCircle className="h-4 w-4 text-red-500" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Tolak Pengajuan Payout</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Nominal: <strong className="text-red-600">{formatCurrency(selectedPayoutToReject.amount)}</strong> untuk{' '}
              <strong>{selectedPayoutToReject.organizerName}</strong>
            </p>

            {/* Quick Reason Chips */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {REJECT_PRESETS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setPayoutRejectReason(reason)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer ${
                    payoutRejectReason === reason
                      ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Alasan Penolakan</label>
              <textarea
                rows={3}
                placeholder="Tulis alasan penolakan atau pilih dari opsi di atas..."
                value={payoutRejectReason}
                onChange={(e) => setPayoutRejectReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setSelectedPayoutToReject(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  rejectPayoutMutation.mutate({
                    payoutId: selectedPayoutToReject.id,
                    reason: payoutRejectReason,
                  });
                  setSelectedPayoutToReject(null);
                }}
                disabled={rejectPayoutMutation.isPending}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-red-700 cursor-pointer"
              >
                Tolak Pengajuan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Payout Detail Modal ── */}
      {detailPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 my-8">
            <button
              onClick={() => setDetailPayout(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="text-center mb-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-900/50 mb-3">
                <FileText className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Dossier Pencairan Dana</h3>
              <p className="text-[11px] text-slate-500 font-mono">ID: {detailPayout.id}</p>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
              {[
                { label: 'Pemohon', value: detailPayout.organizerName || 'Organizer' },
                { label: 'Event', value: detailPayout.eventTitle || '-' },
                { label: 'Nominal', value: formatCurrency(detailPayout.amount), color: 'text-red-600 dark:text-amber-400' },
                { label: 'Bank', value: detailPayout.destinationBank },
                { label: 'Rekening', value: detailPayout.destinationAccount, mono: true },
                { label: 'Status', value: detailPayout.status },
                { label: 'Diajukan', value: formatDateTime(detailPayout.requestedAt || detailPayout.createdAt) },
                { label: 'Diproses', value: detailPayout.processedAt ? formatDateTime(detailPayout.processedAt) : 'Belum diproses' },
              ].map((item) => (
                <div key={item.label} className="flex justify-between items-center">
                  <span className="text-[11px] text-slate-500">{item.label}</span>
                  <span className={`text-xs font-bold ${item.color || 'text-slate-900 dark:text-white'} ${item.mono ? 'font-mono' : ''}`}>
                    {item.value}
                  </span>
                </div>
              ))}
            </div>

            {detailPayout.notes && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 dark:border-amber-900/60 dark:bg-amber-950/30">
                <div className="flex items-center gap-2 mb-1">
                  <AlertCircle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-400">Catatan</span>
                </div>
                <p className="text-xs text-amber-600 dark:text-amber-300">{detailPayout.notes}</p>
              </div>
            )}

            <button
              onClick={() => setDetailPayout(null)}
              className="mt-5 w-full rounded-xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
