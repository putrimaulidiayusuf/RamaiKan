import { useState, useMemo } from 'react';
import {
  DollarSign, Search, CheckCircle2, Clock, X, XCircle, Copy,
  ArrowUpRight, Building2, AlertCircle, FileText, ChevronRight,
} from 'lucide-react';
import { Pagination } from '../common/Pagination';
import { formatCurrency } from '../../utils';

// Bank visual identities
const BANK_VISUALS: Record<string, { bg: string; text: string; accent: string; label: string }> = {
  BCA: { bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', accent: 'border-blue-200 dark:border-blue-800', label: 'BCA' },
  MANDIRI: { bg: 'bg-indigo-50 dark:bg-indigo-950/40', text: 'text-indigo-700 dark:text-indigo-300', accent: 'border-indigo-200 dark:border-indigo-800', label: 'Mandiri' },
  BRI: { bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-700 dark:text-sky-300', accent: 'border-sky-200 dark:border-sky-800', label: 'BRI' },
  BNI: { bg: 'bg-orange-50 dark:bg-orange-950/40', text: 'text-orange-700 dark:text-orange-300', accent: 'border-orange-200 dark:border-orange-800', label: 'BNI' },
};

const getBankVisual = (bank: string) =>
  BANK_VISUALS[bank?.toUpperCase()] || { bg: 'bg-slate-50 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300', accent: 'border-slate-200 dark:border-slate-700', label: bank || '-' };

const statusConfig: Record<string, { icon: React.ReactNode; label: string; cls: string; bgCls: string }> = {
  PENDING: {
    icon: <Clock className="h-3 w-3 animate-pulse" />,
    label: 'Menunggu',
    cls: 'text-amber-700 dark:text-amber-300',
    bgCls: 'bg-amber-50 border-amber-200 dark:bg-amber-950/40 dark:border-amber-800',
  },
  APPROVED: {
    icon: <CheckCircle2 className="h-3 w-3" />,
    label: 'Berhasil',
    cls: 'text-emerald-700 dark:text-emerald-300',
    bgCls: 'bg-emerald-50 border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800',
  },
  FAILED: {
    icon: <XCircle className="h-3 w-3" />,
    label: 'Ditolak',
    cls: 'text-red-700 dark:text-red-300',
    bgCls: 'bg-red-50 border-red-200 dark:bg-red-950/40 dark:border-red-800',
  },
};

const getStatusConfig = (status: string) =>
  statusConfig[status?.toUpperCase()] || statusConfig.PENDING;

interface OrganizerPayoutsTabProps {
  payoutsData: any;
  isPayoutsLoading: boolean;
  payoutPage: number;
  setPayoutPage: (p: number) => void;
  totalSalesOverall: number;
  activeEventTitle?: string;
  onOpenPayoutModal: () => void;
}

export const OrganizerPayoutsTab = ({
  payoutsData,
  isPayoutsLoading,
  payoutPage,
  setPayoutPage,
  totalSalesOverall,
  activeEventTitle,
  onOpenPayoutModal,
}: OrganizerPayoutsTabProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedPayout, setSelectedPayout] = useState<any | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const payouts: any[] = payoutsData?.data || [];
  const pagination = payoutsData?.pagination;

  const filteredPayouts = useMemo(() => {
    return payouts.filter((p: any) => {
      if (statusFilter && p.status !== statusFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const bank = (p.destinationBank || p.bankCode || '').toLowerCase();
        const acct = (p.destinationAccount || p.bankAccountNumber || '').toLowerCase();
        const id = (p.id || '').toLowerCase();
        if (!bank.includes(q) && !acct.includes(q) && !id.includes(q)) return false;
      }
      return true;
    });
  }, [payouts, searchQuery, statusFilter]);

  const totalApproved = payouts.filter((p: any) => p.status === 'APPROVED').reduce((s: number, p: any) => s + (p.amount || 0), 0);
  const pendingCount = payouts.filter((p: any) => p.status === 'PENDING').length;
  const failedCount = payouts.filter((p: any) => p.status === 'FAILED').length;

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const statusFilters = [
    { value: '', label: 'Semua' },
    { value: 'PENDING', label: 'Menunggu' },
    { value: 'APPROVED', label: 'Berhasil' },
    { value: 'FAILED', label: 'Ditolak' },
  ];

  return (
    <div className="space-y-6">
      {/* ── Financial Stat Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Saldo Tersedia */}
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900/60 dark:bg-[#1a0a0d]">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/50">
              <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Saldo Tersedia
            </span>
          </div>
          <p className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
            {formatCurrency(totalSalesOverall)}
          </p>
          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
            {activeEventTitle || 'Semua Event'}
          </p>
          <button
            onClick={onOpenPayoutModal}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-black text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] transition cursor-pointer"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            <span>Tarik Saldo</span>
          </button>
        </div>

        {/* Total Dicairkan */}
        <div className="rounded-2xl border border-[#ebdcc4] bg-white p-5 shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-100 dark:bg-teal-900/50">
              <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              Total Dicairkan
            </span>
          </div>
          <p className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
            {formatCurrency(totalApproved)}
          </p>
          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
            Akumulasi dana yang sudah masuk rekening
          </p>
        </div>

        {/* Sedang Diproses */}
        <div className="rounded-2xl border border-[#ebdcc4] bg-white p-5 shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-900/50">
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400 animate-pulse" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Sedang Diproses
            </span>
          </div>
          <p className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
            {pendingCount} <span className="text-base font-bold text-[#7a5c48] dark:text-[#decbaa]">Pengajuan</span>
          </p>
          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
            Menunggu verifikasi admin
          </p>
        </div>

        {/* Ditolak */}
        <div className="rounded-2xl border border-[#ebdcc4] bg-white p-5 shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/50">
              <XCircle className="h-4 w-4 text-red-500 dark:text-red-400" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-500 dark:text-red-400">
              Ditolak
            </span>
          </div>
          <p className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
            {failedCount} <span className="text-base font-bold text-[#7a5c48] dark:text-[#decbaa]">Pengajuan</span>
          </p>
          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
            Perbaiki dan ajukan kembali
          </p>
        </div>
      </div>

      {/* ── Search & Filter Toolbar ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
        <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
          <FileText className="h-4 w-4 text-red-500" />
          Riwayat Pengajuan Payout
        </h3>

        <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#7a5c48] dark:text-[#decbaa]" />
            <input
              type="text"
              placeholder="Cari ID, bank, rekening..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-52 rounded-xl border border-[#ebdcc4] bg-white py-2 pl-9 pr-3 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
            />
          </div>

          <div className="flex gap-1.5">
            {statusFilters.map((f) => (
              <button
                key={f.value}
                onClick={() => setStatusFilter(f.value)}
                className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                  statusFilter === f.value
                    ? 'bg-red-600 text-white shadow-sm'
                    : 'border border-[#ebdcc4] bg-white text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Table ── */}
      {isPayoutsLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-[#ebdcc4]/30 dark:bg-[#381015]/30" />
      ) : filteredPayouts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#ebdcc4] bg-white p-10 text-center dark:border-[#45141b] dark:bg-[#1a0a0d]">
          <DollarSign className="mx-auto h-10 w-10 text-[#ebdcc4] dark:text-[#45141b] mb-3" />
          <h4 className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb]">Belum Ada Pencairan Dana</h4>
          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
            Pengajuan payout yang Anda buat akan ditampilkan di sini.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#ebdcc4] bg-white shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#ebdcc4] bg-[#faf6f0] text-[11px] font-black uppercase tracking-wider text-[#5a3825] dark:border-[#381015] dark:bg-[#200c10] dark:text-[#decbaa]">
                <tr>
                  <th className="px-5 py-3.5">No.</th>
                  <th className="px-5 py-3.5">ID Payout</th>
                  <th className="px-5 py-3.5">Nominal</th>
                  <th className="px-5 py-3.5">Bank Tujuan</th>
                  <th className="px-5 py-3.5">Nomor Rekening</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Waktu</th>
                  <th className="px-5 py-3.5 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ebdcc4]/60 dark:divide-[#381015]">
                {filteredPayouts.map((payout: any, index: number) => {
                  const bank = getBankVisual(payout.destinationBank || payout.bankCode || '');
                  const sc = getStatusConfig(payout.status);
                  return (
                    <tr key={payout.id} className="hover:bg-[#faf6f0]/60 dark:hover:bg-[#200c10]/40 transition">
                      <td className="px-5 py-3.5 font-mono font-bold text-[#7a5c48] dark:text-[#decbaa]">
                        #{(payoutPage - 1) * 10 + index + 1}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => handleCopyId(payout.id)}
                          className="flex items-center gap-1.5 font-mono text-[11px] font-bold text-[#2c1710] dark:text-[#fff8eb] hover:text-red-600 transition cursor-pointer"
                          title="Salin ID"
                        >
                          <span>{payout.id.slice(0, 8)}</span>
                          {copiedId === payout.id ? (
                            <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                          ) : (
                            <Copy className="h-3 w-3 text-[#7a5c48]" />
                          )}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(payout.amount)}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-bold ${bank.bg} ${bank.text} ${bank.accent}`}>
                          <Building2 className="h-3 w-3" />
                          {bank.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => handleCopyId(payout.destinationAccount || payout.bankAccountNumber || '')}
                          className="font-mono text-[11px] text-[#2c1710] dark:text-[#fff8eb] hover:text-red-600 transition flex items-center gap-1 cursor-pointer"
                        >
                          {payout.destinationAccount || payout.bankAccountNumber || '-'}
                          <Copy className="h-2.5 w-2.5 text-[#7a5c48]" />
                        </button>
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${sc.cls} ${sc.bgCls}`}>
                          {sc.icon}
                          <span>{sc.label}</span>
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-[#7a5c48] dark:text-[#decbaa] whitespace-nowrap">
                        {new Date(payout.createdAt).toLocaleString('id-ID')}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => setSelectedPayout(payout)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#ebdcc4] bg-white px-2.5 py-1.5 text-[10px] font-bold text-[#5a3825] hover:bg-[#faf6f0] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-[#381015] transition cursor-pointer"
                        >
                          <FileText className="h-3 w-3" />
                          <span>Detail</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Pagination ── */}
      {pagination && (
        <Pagination
          totalItems={pagination.totalItems || 0}
          currentPage={payoutPage}
          totalPages={pagination.totalPages || 1}
          onPageChange={setPayoutPage}
          pageSize={10}
          paginationId="org-payouts-pagination"
        />
      )}

      {/* ── Digital Receipt / Detail Modal ── */}
      {selectedPayout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-md rounded-2xl border border-[#ebdcc4] bg-white p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] my-8">
            <button
              type="button"
              onClick={() => setSelectedPayout(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-[#ebdcc4]/40 dark:hover:bg-[#381015] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Receipt Header */}
            <div className="text-center mb-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/50 mb-3">
                <FileText className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Detail Pencairan Dana</h3>
              <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] font-mono mt-1">
                ID: {selectedPayout.id}
              </p>
            </div>

            {/* Status Badge */}
            {(() => {
              const sc = getStatusConfig(selectedPayout.status);
              return (
                <div className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 mb-5 ${sc.bgCls}`}>
                  {sc.icon}
                  <span className={`text-xs font-extrabold ${sc.cls}`}>{sc.label}</span>
                </div>
              );
            })()}

            {/* Receipt Details */}
            <div className="space-y-3 rounded-xl border border-[#ebdcc4] bg-[#faf6f0] p-4 dark:border-[#381015] dark:bg-[#200c10]">
              {[
                { label: 'Nominal', value: formatCurrency(selectedPayout.amount), bold: true, color: 'text-emerald-600 dark:text-emerald-400' },
                { label: 'Bank Tujuan', value: selectedPayout.destinationBank || selectedPayout.bankCode || '-' },
                { label: 'Nomor Rekening', value: selectedPayout.destinationAccount || selectedPayout.bankAccountNumber || '-', mono: true },
                { label: 'Tanggal Pengajuan', value: new Date(selectedPayout.requestedAt || selectedPayout.createdAt).toLocaleString('id-ID') },
                { label: 'Tanggal Selesai', value: selectedPayout.processedAt ? new Date(selectedPayout.processedAt).toLocaleString('id-ID') : 'Belum diproses' },
              ].map((item) => (
                <div key={item.label} className="flex justify-between items-center">
                  <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">{item.label}</span>
                  <span className={`text-xs font-bold ${item.color || 'text-[#2c1710] dark:text-[#fff8eb]'} ${item.mono ? 'font-mono' : ''}`}>
                    {item.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Rejection Reason Box */}
            {selectedPayout.status === 'FAILED' && selectedPayout.notes && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/60 dark:bg-red-950/30">
                <div className="flex items-center gap-2 mb-2">
                  <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                  <span className="text-xs font-black text-red-700 dark:text-red-400">Alasan Penolakan</span>
                </div>
                <p className="text-xs text-red-600 dark:text-red-300 leading-relaxed">
                  {selectedPayout.notes}
                </p>
              </div>
            )}

            <button
              onClick={() => setSelectedPayout(null)}
              className="mt-5 w-full rounded-xl border border-[#ebdcc4] bg-white py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#faf6f0] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
