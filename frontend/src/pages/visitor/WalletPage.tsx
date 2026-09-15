import { useState, useEffect } from 'react';
import { useWallet, useWalletTransactions, useTopUpWallet, useRefundWallet } from '../../hooks/useCashless';
import { formatCurrency, openMidtransSnap, loadMidtransSnapScript } from '../../utils';
import { QRCodeSVG } from 'qrcode.react';
import {
  Wallet as WalletIcon, ArrowUpRight, ArrowDownLeft, RefreshCw,
  PlusCircle, AlertCircle, X, ChevronLeft, ChevronRight,
  QrCode, ShieldCheck
} from 'lucide-react';
import type { WalletTxType } from '../../types';

const txStyle: Record<WalletTxType, { label: string; color: string; sign: string }> = {
  TOP_UP: { label: 'TOP-UP SALDO', color: 'text-emerald-700 bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300', sign: '+' },
  PAYMENT: { label: 'PEMBAYARAN BOOTH', color: 'text-amber-800 bg-amber-100 dark:bg-amber-950/60 dark:text-amber-300', sign: '-' },
  REFUND: { label: 'REFUND KE BANK', color: 'text-red-700 bg-red-100 dark:bg-red-950/60 dark:text-red-300', sign: '-' },
};

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export const WalletPage = () => {
  const [page, setPage] = useState(1);
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);

  // Top-Up state
  const [topUpAmount, setTopUpAmount] = useState(50000);
  const [topUpMethod, setTopUpMethod] = useState<'CREDIT_CARD' | 'VIRTUAL_ACCOUNT' | 'QRIS'>('QRIS');

  // Refund state
  const [refundAmount, setRefundAmount] = useState(20000);
  const [bankCode, setBankCode] = useState('BCA');
  const [bankAccount, setBankAccount] = useState('');

  // Queries & Mutations
  const { data: wallet, isLoading: isWalletLoading, isError: isWalletError, refetch: refetchWallet } = useWallet();
  const { data: txData, isLoading: isTxLoading } = useWalletTransactions(page, 10);
  const topUpMutation = useTopUpWallet();
  const refundMutation = useRefundWallet();

  const transactions = txData?.data || [];
  const pagination = txData?.pagination;

  // Preload Midtrans Snap SDK script
  useEffect(() => {
    loadMidtransSnapScript();
  }, []);

  const handleTopUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const idempotencyKey = `topup_${Date.now()}`;
    topUpMutation.mutate(
      { payload: { amount: Number(topUpAmount), paymentMethod: topUpMethod }, idempotencyKey },
      {
        onSuccess: async (data) => {
          if (data?.snapToken) {
            setShowTopUpModal(false);
            await openMidtransSnap(data.snapToken, {
              onSuccess: () => {
                refetchWallet();
                alert('Top-Up saldo berhasil diproses!');
              },
              onPending: () => {
                refetchWallet();
              },
              onError: () => {
                alert('Pembayaran Midtrans gagal atau dibatalkan.');
              },
              onClose: () => {
                refetchWallet();
              },
            });
          } else if (data?.paymentUrl) {
            window.open(data.paymentUrl, '_blank');
            setShowTopUpModal(false);
            refetchWallet();
          }
        },
      }
    );
  };

  const handleRefundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    refundMutation.mutate(
      {
        amount: Number(refundAmount),
        bankCode,
        bankAccountNumber: bankAccount,
      },
      {
        onSuccess: () => {
          setShowRefundModal(false);
          setBankAccount('');
          refetchWallet();
        },
      }
    );
  };

  if (isWalletLoading) {
    return (
      <div className="space-y-6">
        <div className="h-44 animate-pulse rounded-3xl bg-[#ede0ca] dark:bg-[#2d1218]" />
        <div className="h-64 animate-pulse rounded-2xl bg-[#ede0ca] dark:bg-[#2d1218]" />
      </div>
    );
  }

  if (isWalletError || !wallet) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-[#2c1710] dark:text-[#fff8eb]">Gagal Memuat Wallet</h2>
        <p className="max-w-md text-sm text-[#7a5c48] dark:text-[#decbaa]">
          Tidak dapat mengakses data dompet elektronik Anda. Silakan coba lagi.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#2c1710] dark:text-[#fff8eb] sm:text-3xl">Dompet Cashless RamaiKan</h1>
        <p className="mt-1 text-sm text-[#7a5c48] dark:text-[#decbaa]">
          Kelola saldo digital, bayar transaksi booth merchant, dan tarik dana secara mudah.
        </p>
      </div>

      {/* Balance Banner: Butter Gold and Popcorn Crimson Accents */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-amber-500 via-yellow-500 to-amber-600 p-6 text-[#3b1e15] shadow-xl sm:p-8 border border-amber-300 dark:from-amber-950 dark:via-yellow-900 dark:to-orange-950 dark:text-[#fef08a] dark:border-amber-800">
        <div className="absolute right-0 top-0 -mr-12 -mt-12 h-64 w-64 rounded-full bg-white/20 blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-[#4a2810] dark:text-amber-200">
              <WalletIcon className="h-5 w-5" />
              <span className="text-xs font-black uppercase tracking-wider">Saldo Digital Popcorn Cashless</span>
            </div>
            <h2 className="text-3xl font-black sm:text-4xl tracking-tight text-[#2c1710] dark:text-white">
              {formatCurrency(wallet.balance)}
            </h2>
            <p className="font-mono text-xs opacity-75">Wallet ID: {wallet.id}</p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={() => setShowTopUpModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-[#fffdf8] px-4 py-2.5 text-xs font-extrabold text-red-600 shadow-md transition-all hover:bg-[#f7edd9] active:scale-95"
            >
              <PlusCircle className="h-4 w-4" />
              <span>Top-Up Saldo</span>
            </button>

            <button
              onClick={() => setShowQRModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-red-600/15 px-4 py-2.5 text-xs font-extrabold text-[#3b1e15] dark:text-white backdrop-blur-md transition-all hover:bg-red-600/25 active:scale-95"
            >
              <QrCode className="h-4 w-4" />
              <span>QR Bayar Booth</span>
            </button>

            <button
              onClick={() => setShowRefundModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-black/10 px-4 py-2.5 text-xs font-bold text-[#3b1e15] dark:text-white backdrop-blur-md transition-all hover:bg-black/20 active:scale-95"
            >
              <ArrowDownLeft className="h-4 w-4" />
              <span>Tarik Saldo</span>
            </button>
          </div>
        </div>
      </div>

      {/* Transaction History Section */}
      <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#45141b] dark:bg-[#1a0a0d] space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Riwayat Transaksi Dompet</h3>
          <button
            onClick={() => refetchWallet()}
            className="flex items-center space-x-1 text-xs text-red-600 hover:underline dark:text-amber-400"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Refresh</span>
          </button>
        </div>

        {isTxLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-16 animate-pulse rounded-xl bg-[#f7edd9] dark:bg-[#200c10]" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#7a5c48]">
            Belum ada riwayat transaksi dompet.
          </div>
        ) : (
          <div className="divide-y divide-[#f0e4cf] dark:divide-[#381015]/80">
            {transactions.map((tx) => {
              const meta = txStyle[tx.type] || { label: tx.type, color: 'text-[#5a3825] bg-[#f7edd9]', sign: '' };

              return (
                <div key={tx.id} className="flex items-center justify-between py-3.5">
                  <div className="flex items-center space-x-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl font-bold ${meta.color}`}>
                      {tx.type === 'TOP_UP' ? <ArrowDownLeft className="h-5 w-5" /> : <ArrowUpRight className="h-5 w-5" />}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb]">
                        {tx.description || meta.label}
                      </p>
                      <p className="text-xs text-[#7a5c48]">{formatDate(tx.createdAt)}</p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className={`font-mono text-sm font-bold ${tx.type === 'TOP_UP' ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#2c1710] dark:text-[#fff8eb]'}`}>
                      {meta.sign}{formatCurrency(tx.amount)}
                    </p>
                    <span className="text-[10px] font-semibold text-[#a88d7b]">{tx.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-center space-x-3 pt-4">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#ebdcc4] text-[#5a3825] disabled:opacity-40 dark:border-[#45141b] dark:text-[#decbaa]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
              {page} / {pagination.totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={page >= pagination.totalPages}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#ebdcc4] text-[#5a3825] disabled:opacity-40 dark:border-[#45141b] dark:text-[#decbaa]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Modal: Top-Up Saldo */}
      {showTopUpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleTopUpSubmit}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdf8] p-6 shadow-2xl dark:border-[#45141b] dark:bg-[#1a0a0d] space-y-5"
          >
            <button
              type="button"
              onClick={() => setShowTopUpModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#a88d7b] hover:bg-[#f7edd9] dark:hover:bg-[#200c10]"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-[#2c1710] dark:text-[#fff8eb]">Top-Up Saldo Digital</h3>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Pilih Nominal</label>
              <div className="grid grid-cols-3 gap-2">
                {[20000, 50000, 100000, 200000, 500000, 1000000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setTopUpAmount(amt)}
                    className={`rounded-xl border py-2 text-xs font-bold transition-all ${
                      topUpAmount === amt
                        ? 'border-red-500 bg-red-50 text-red-700 dark:border-red-600 dark:bg-red-950/40 dark:text-red-300 font-black'
                        : 'border-[#ebdcc4] text-[#5a3825] dark:border-[#45141b] dark:text-[#decbaa]'
                    }`}
                  >
                    {formatCurrency(amt)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Metode Pembayaran Top-Up</label>
              <select
                value={topUpMethod}
                onChange={(e) => setTopUpMethod(e.target.value as 'CREDIT_CARD' | 'VIRTUAL_ACCOUNT' | 'QRIS')}
                className="w-full rounded-xl border border-[#ebdcc4] bg-white p-3 text-sm font-semibold text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="QRIS">QRIS Instant Payment</option>
                <option value="VIRTUAL_ACCOUNT">Virtual Account Bank</option>
                <option value="CREDIT_CARD">Kartu Kredit / Debit</option>
              </select>
            </div>

            <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200 flex items-center space-x-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-600 text-white font-black text-xs shadow-xs">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="font-bold">Didukung Midtrans Payment Gateway</p>
                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">QRIS Instant (GoPay, OVO, ShopeePay), VA Bank, & Kartu Kredit</p>
              </div>
            </div>

            {topUpMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(topUpMutation.error as Error)?.message || 'Gagal memproses top-up.'}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={topUpMutation.isPending}
              className="w-full rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
            >
              {topUpMutation.isPending ? 'Memproses Top-Up...' : `Konfirmasi Top-Up ${formatCurrency(topUpAmount)} →`}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Tarik / Refund Saldo */}
      {showRefundModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRefundSubmit}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdf8] p-6 shadow-2xl dark:border-[#45141b] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowRefundModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#a88d7b] hover:bg-[#f7edd9] dark:hover:bg-[#200c10]"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-[#2c1710] dark:text-[#fff8eb]">Tarik Saldo Ke Rekening Bank</h3>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nominal Penarikan (Min Rp 10.000)</label>
              <input
                type="number"
                min="10000"
                value={refundAmount}
                onChange={(e) => setRefundAmount(Number(e.target.value))}
                className="w-full rounded-xl border border-[#ebdcc4] p-3 text-sm font-bold text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Bank Tujuan</label>
              <select
                value={bankCode}
                onChange={(e) => setBankCode(e.target.value)}
                className="w-full rounded-xl border border-[#ebdcc4] p-3 text-sm font-semibold text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="BCA">Bank BCA</option>
                <option value="MANDIRI">Bank Mandiri</option>
                <option value="BNI">Bank BNI</option>
                <option value="BRI">Bank BRI</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nomor Rekening</label>
              <input
                type="text"
                placeholder="Contoh: 1234567890"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-3 text-sm font-mono text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            {refundMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(refundMutation.error as Error)?.message || 'Gagal memproses penarikan saldo.'}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={refundMutation.isPending}
              className="w-full rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
            >
              {refundMutation.isPending ? 'Memproses Penarikan...' : `Proses Penarikan ${formatCurrency(refundAmount)}`}
            </button>
          </form>
        </div>
      )}

      {/* Modal: QR Code Payment Token for Booth */}
      {showQRModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-sm rounded-3xl border border-[#ebdcc4] bg-[#fffdf8] p-6 text-center shadow-2xl dark:border-[#45141b] dark:bg-[#1a0a0d] space-y-5">
            <button
              type="button"
              onClick={() => setShowQRModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#a88d7b] hover:bg-[#f7edd9] dark:hover:bg-[#200c10]"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                DYNAMIC CASHLESS QR TOKEN
              </span>
              <h3 className="mt-2 text-xl font-extrabold text-[#2c1710] dark:text-[#fff8eb]">QR Pembayaran Booth</h3>
              <p className="text-xs text-[#7a5c48]">Tunjukkan ke kasir booth merchant di arena event</p>
            </div>

            <div className="flex justify-center rounded-2xl bg-white p-4 shadow-inner ring-1 ring-[#ebdcc4]">
              <QRCodeSVG value={wallet.id} size={200} level="H" includeMargin />
            </div>

            <div className="rounded-xl bg-[#f7edd9] p-3 text-xs text-[#5a3825] dark:bg-[#200c10] dark:text-[#decbaa] space-y-1">
              <div className="flex justify-between">
                <span>Wallet ID:</span>
                <span className="font-mono font-bold text-[#2c1710] dark:text-white">{wallet.id}</span>
              </div>
              <div className="flex justify-between">
                <span>Sisa Saldo:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatCurrency(wallet.balance)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WalletPage;
