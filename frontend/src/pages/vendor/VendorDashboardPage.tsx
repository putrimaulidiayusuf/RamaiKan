import { useState } from 'react';
import { useBoothSales, useProcessBoothPayment, useRefundBoothTransaction } from '../../hooks/useCashless';
import { formatCurrency } from '../../utils';
import {
  Store, QrCode, RefreshCw, CheckCircle2,
  AlertCircle, X, Loader2, RotateCcw, ChevronLeft, ChevronRight,
  DollarSign
} from 'lucide-react';
import type { BoothTransaction } from '../../types';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export const VendorDashboardPage = () => {
  const [page, setPage] = useState(1);
  const [boothId, setBoothId] = useState('bth-00000000-0000-0000-0000-000000000001');
  const [qrToken, setQrToken] = useState('');
  const [amount, setAmount] = useState<number>(25000);

  const [lastTx, setLastTx] = useState<BoothTransaction | null>(null);
  const [selectedRefundTx, setSelectedRefundTx] = useState<BoothTransaction | null>(null);
  const [refundReason, setRefundReason] = useState('');

  const { data: salesData, isLoading: isSalesLoading, refetch: refetchSales } = useBoothSales(page, 10);
  const processPaymentMutation = useProcessBoothPayment();
  const refundBoothMutation = useRefundBoothTransaction();

  const transactions = salesData?.data ?? [];
  const pagination = salesData?.pagination;

  const handleProcessPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrToken.trim() || !boothId.trim() || amount < 100) return;

    const idempotencyKey = `boothpay_${boothId}_${Date.now()}`;
    processPaymentMutation.mutate(
      {
        payload: {
          boothId: boothId.trim(),
          qrToken: qrToken.trim(),
          amount: Number(amount),
        },
        idempotencyKey,
      },
      {
        onSuccess: (tx) => {
          setLastTx(tx);
          setQrToken('');
          refetchSales();
        },
      }
    );
  };

  const handleRefundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRefundTx || !refundReason.trim()) return;

    refundBoothMutation.mutate(
      {
        transactionId: selectedRefundTx.id,
        reason: refundReason.trim(),
      },
      {
        onSuccess: () => {
          setSelectedRefundTx(null);
          setRefundReason('');
          refetchSales();
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Kasir Terminal Vendor POS</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Terima pembayaran saldo dompet pengunjung via QR Token & kelola refund transaksi booth.
          </p>
        </div>
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
          ROLE: VENDOR
        </span>
      </div>

      {/* POS Grid */}
      <div className="grid gap-6 lg:grid-cols-5">
        {/* Terminal Input Panel (3 cols) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-3 space-y-5">
          <div className="flex items-center space-x-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">Terminal Transaksi Booth</h3>
              <p className="text-xs text-slate-500">Scan QR token dompet pengunjung untuk potong saldo</p>
            </div>
          </div>

          <form onSubmit={handleProcessPayment} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Booth ID (UUID)</label>
              <input
                type="text"
                value={boothId}
                onChange={(e) => setBoothId(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs font-mono text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Nominal Belanja (Rp)</label>
              <input
                type="number"
                min="100"
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                required
                className="mt-1 w-full rounded-2xl border-2 border-emerald-200 bg-slate-50 py-3.5 px-4 text-xl font-black text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-emerald-900/50 dark:bg-slate-800 dark:text-white"
              />
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[10000, 25000, 50000, 100000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmount(preset)}
                    className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 text-xs font-bold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"
                  >
                    +{formatCurrency(preset)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">QR Token Pengunjung / Wallet ID</label>
              <div className="relative mt-1">
                <input
                  type="text"
                  placeholder="Scan QR token pengunjung atau masukkan ID wallet..."
                  value={qrToken}
                  onChange={(e) => setQrToken(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 pr-10 text-sm font-mono text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
                <QrCode className="absolute right-3 top-3 h-5 w-5 text-slate-400" />
              </div>
            </div>

            {processPaymentMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(processPaymentMutation.error as Error)?.message || 'Gagal memproses transaksi.'}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={processPaymentMutation.isPending || !qrToken.trim()}
              className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-emerald-600 py-4 text-sm font-extrabold text-white transition-all hover:bg-emerald-700 disabled:opacity-50 shadow-lg shadow-emerald-600/20"
            >
              {processPaymentMutation.isPending ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Memotong Saldo...</span>
                </>
              ) : (
                <span>Potong Saldo {formatCurrency(amount)} →</span>
              )}
            </button>
          </form>
        </div>

        {/* Last Receipt Panel (2 cols) */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2 flex flex-col justify-between">
          <h3 className="font-bold text-slate-900 dark:text-white border-b border-slate-100 pb-3 dark:border-slate-800">
            Struk Pembayaran Terakhir
          </h3>

          {!lastTx ? (
            <div className="my-auto py-12 text-center text-slate-400 dark:text-slate-600 space-y-2">
              <DollarSign className="mx-auto h-12 w-12 opacity-40" />
              <p className="text-xs">Belum ada transaksi pada sesi ini.</p>
            </div>
          ) : (
            <div className="my-auto rounded-2xl bg-emerald-50 p-6 text-center dark:bg-emerald-950/50 space-y-4">
              <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-600 dark:text-emerald-400" />
              <div>
                <span className="inline-block rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white">
                  TRANSAKSI SUCCESS
                </span>
                <h4 className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                  {formatCurrency(lastTx.amount)}
                </h4>
                <p className="mt-1 font-mono text-xs text-slate-500">ID: {lastTx.id}</p>
              </div>

              <div className="rounded-xl bg-white/60 p-3 text-left text-xs space-y-1 dark:bg-slate-900/60">
                <div className="flex justify-between">
                  <span className="text-slate-500">Wallet ID:</span>
                  <span className="font-mono font-semibold">{lastTx.walletId.slice(0, 8)}...</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Waktu:</span>
                  <span>{formatDate(lastTx.createdAt)}</span>
                </div>
              </div>
            </div>
          )}

          {lastTx && (
            <button
              onClick={() => setLastTx(null)}
              className="w-full rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
            >
              Tutup Struk
            </button>
          )}
        </div>
      </div>

      {/* Sales Log Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-900 dark:text-white">Rekap Penjualan Sales Booth</h3>
          <button
            onClick={() => refetchSales()}
            className="flex items-center space-x-1 text-xs text-emerald-600 hover:underline dark:text-emerald-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {isSalesLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">Belum ada riwayat transaksi penjualan booth.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-3">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-xs font-bold text-slate-900 dark:text-white">ID: {tx.id.slice(0, 8)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      tx.status === 'SUCCESS'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                    }`}>
                      {tx.status}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{formatDate(tx.createdAt)} · Wallet: {tx.walletId.slice(0, 8)}</p>
                </div>

                <div className="flex items-center space-x-4">
                  <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                    {formatCurrency(tx.amount)}
                  </span>
                  {tx.status === 'SUCCESS' && (
                    <button
                      onClick={() => setSelectedRefundTx(tx)}
                      className="flex items-center space-x-1 rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Refund</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-center space-x-3 pt-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {page} / {pagination.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Refund Booth Transaction Modal */}
      {selectedRefundTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRefundSubmit}
            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <button
              type="button"
              onClick={() => setSelectedRefundTx(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Refund Transaksi Booth</h3>

            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300 space-y-1">
              <div className="flex justify-between">
                <span>Transaction ID:</span>
                <span className="font-mono font-semibold">{selectedRefundTx.id}</span>
              </div>
              <div className="flex justify-between">
                <span>Nominal Refund:</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">{formatCurrency(selectedRefundTx.amount)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Alasan Refund</label>
              <input
                type="text"
                placeholder="Contoh: Pesanan dibatalkan / barang habis"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            {refundBoothMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(refundBoothMutation.error as Error)?.message || 'Gagal memproses refund.'}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={refundBoothMutation.isPending}
              className="w-full rounded-xl bg-amber-600 py-3 text-sm font-bold text-white transition-colors hover:bg-amber-700 disabled:opacity-50"
            >
              {refundBoothMutation.isPending ? 'Memproses Refund...' : 'Konfirmasi Refund Transaksi →'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default VendorDashboardPage;
