import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { usePayment, useSyncPaymentStatus } from '../../hooks/useTicketing';
import { formatCurrency, openMidtransSnap } from '../../utils';
import {
  CheckCircle2, Clock, XCircle, Loader2, Ticket,
  RefreshCw, AlertCircle, ArrowLeft, ExternalLink
} from 'lucide-react';

export const PaymentSuccessPage = () => {
  const { paymentId = '' } = useParams<{ paymentId: string }>();
  const queryClient = useQueryClient();
  const { data: payment, isLoading, isError, error, refetch } = usePayment(paymentId);
  const syncPaymentMutation = useSyncPaymentStatus();

  // Auto-sync status with Midtrans on page mount
  useEffect(() => {
    if (paymentId) {
      syncPaymentMutation.mutate(paymentId, {
        onSuccess: () => {
          refetch();
          queryClient.invalidateQueries({ queryKey: ['payment', paymentId] });
          queryClient.invalidateQueries({ queryKey: ['tickets'] });
          queryClient.invalidateQueries({ queryKey: ['my-active-tickets-summary'] });
        },
      });
    }
  }, [paymentId]);

  const isSuccess = payment?.status === 'SUCCESS' || payment?.status === 'SETTLED';
  const isPending = payment?.status === 'PENDING';
  const isFailed = payment?.status === 'FAILED' || payment?.status === 'EXPIRED';

  // When payment is settled, ensure ticket caches are immediately refreshed
  useEffect(() => {
    if (isSuccess) {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['my-active-tickets-summary'] });
      queryClient.invalidateQueries({ queryKey: ['order'] });
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
    }
  }, [isSuccess, queryClient]);

  const handleReopenSnap = async () => {
    if (payment?.snapToken) {
      await openMidtransSnap(payment.snapToken);
    } else if (payment?.redirectUrl) {
      window.open(payment.redirectUrl, '_blank');
    }
  };

  const handleSyncPayment = () => {
    if (!payment) return;
    syncPaymentMutation.mutate(payment.id, {
      onSuccess: () => {
        refetch();
        queryClient.invalidateQueries({ queryKey: ['payment', payment.id] });
        queryClient.invalidateQueries({ queryKey: ['tickets'] });
        queryClient.invalidateQueries({ queryKey: ['my-active-tickets-summary'] });
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-red-600 dark:text-amber-400" />
        <p className="text-sm font-medium text-[#7a5c48] dark:text-[#decbaa]">Memeriksa status pembayaran Midtrans...</p>
      </div>
    );
  }

  if (isError || !payment) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-[#2c1710] dark:text-[#fff8eb]">Gagal Memuat Detail Pembayaran</h2>
        <p className="max-w-md text-sm text-[#7a5c48] dark:text-[#decbaa]">
          {(error as Error)?.message || 'Terjadi kesalahan saat memuat data transaksi.'}
        </p>
        <Link to="/events" className="text-sm font-semibold text-red-600 hover:underline dark:text-amber-400">
          ← Kembali ke katalog event
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 pt-4">
      <Link to="/events" className="inline-flex items-center space-x-1.5 text-sm font-medium text-red-600 hover:underline dark:text-amber-400">
        <ArrowLeft className="h-4 w-4" />
        <span>Jelajahi Event Lain</span>
      </Link>

      <div className="glass-card overflow-hidden rounded-3xl border border-[#ebdcc4] bg-[#fffdf8] p-8 text-center shadow-lg dark:border-[#45141b] dark:bg-[#1a0a0d]">
        {/* Status Icon Header */}
        {isSuccess && (
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50 dark:bg-emerald-950 dark:text-emerald-400 dark:ring-emerald-900/30 animate-in zoom-in-95">
            <CheckCircle2 className="h-10 w-10" />
          </div>
        )}

        {isPending && (
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-amber-600 ring-8 ring-amber-50 dark:bg-amber-950 dark:text-amber-400 dark:ring-amber-900/30">
            <Clock className="h-10 w-10 animate-pulse" />
          </div>
        )}

        {isFailed && (
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-red-100 text-red-600 ring-8 ring-red-50 dark:bg-red-950 dark:text-red-400 dark:ring-red-900/30">
            <XCircle className="h-10 w-10" />
          </div>
        )}

        {/* Status Text */}
        <h1 className="mt-6 text-2xl font-extrabold text-[#2c1710] dark:text-[#fff8eb]">
          {isSuccess && 'Pembayaran Berhasil!'}
          {isPending && 'Menunggu Pembayaran'}
          {isFailed && 'Pembayaran Gagal / Expired'}
        </h1>

        <p className="mt-2 text-sm text-[#7a5c48] dark:text-[#decbaa]">
          {isSuccess && 'Tiket elektronik Anda telah diterbitkan dan tersimpan di aplikasi. Rincian tiket & tanda terima pembayaran juga telah dikirimkan ke email Anda.'}
          {isPending && 'Silakan selesaikan transaksi sesuai instruksi metode pembayaran Midtrans yang dipilih.'}
          {isFailed && 'Transaksi ini tidak dapat dilanjutkan. Silakan coba lagi.'}
        </p>

        {/* Payment Summary Box */}
        <div className="mt-6 rounded-2xl bg-[#f7edd9]/70 p-5 dark:bg-[#200c10]/60 text-left text-sm space-y-3 border border-[#ebdcc4]/60 dark:border-[#45141b]/60">
          <div className="flex justify-between border-b border-[#ebdcc4] pb-2.5 dark:border-[#381015]/80">
            <span className="text-[#7a5c48] dark:text-[#decbaa]">Payment ID</span>
            <span className="font-mono font-semibold text-[#2c1710] dark:text-[#fff8eb]">{payment.id}</span>
          </div>

          <div className="flex justify-between border-b border-[#ebdcc4] pb-2.5 dark:border-[#381015]/80">
            <span className="text-[#7a5c48] dark:text-[#decbaa]">Order ID</span>
            <span className="font-mono font-semibold text-[#2c1710] dark:text-[#fff8eb]">{payment.orderId}</span>
          </div>

          <div className="flex justify-between border-b border-[#ebdcc4] pb-2.5 dark:border-[#381015]/80">
            <span className="text-[#7a5c48] dark:text-[#decbaa]">Metode</span>
            <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{payment.paymentMethod}</span>
          </div>

          <div className="flex justify-between items-baseline pt-1">
            <span className="text-[#7a5c48] dark:text-[#decbaa]">Total Biaya</span>
            <span className="text-xl font-black text-red-600 dark:text-amber-400">
              {formatCurrency(payment.amount)}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 space-y-3">
          {isSuccess && (
            <Link
              to="/tickets"
              className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3.5 px-4 text-sm font-bold text-white shadow-md shadow-red-500/25 transition-all hover:opacity-95"
            >
              <Ticket className="h-5 w-5" />
              <span>Lihat Tiket Saya →</span>
            </Link>
          )}

          {isPending && (
            <>
              {(payment.snapToken || payment.redirectUrl) && (
                <button
                  type="button"
                  onClick={handleReopenSnap}
                  className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3.5 px-4 text-sm font-bold text-white shadow-md shadow-red-500/25 transition-all hover:opacity-95 cursor-pointer"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Buka / Lanjutkan Pembayaran Midtrans</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleSyncPayment}
                disabled={syncPaymentMutation.isPending}
                className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 px-4 text-xs font-bold text-white shadow-xs transition-all hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                {syncPaymentMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>Sinkronkan Status Midtrans Langsung</span>
              </button>

              <button
                type="button"
                onClick={() => refetch()}
                className="flex w-full items-center justify-center space-x-2 rounded-2xl border border-[#ebdcc4] bg-[#f7edd9]/50 py-3 px-4 text-xs font-semibold text-[#5a3825] hover:bg-[#f5ebd9] dark:border-[#45141b] dark:bg-[#200c10]/40 dark:text-[#decbaa] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Cek Status Pembayaran Manual</span>
              </button>

              <div className="flex items-center justify-center space-x-1.5 text-xs text-[#a88d7b]">
                <Clock className="h-3.5 w-3.5 text-amber-500 animate-spin" />
                <span>Menunggu konfirmasi Midtrans... Polling otomatis setiap 3 detik</span>
              </div>
            </>
          )}

          {isFailed && (
            <Link
              to="/events"
              className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-[#5a3825] py-3.5 px-4 text-sm font-bold text-white transition-all hover:bg-[#422006] dark:bg-[#200c10] dark:hover:bg-[#2d1218]"
            >
              <span>Kembali ke Katalog Event</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentSuccessPage;
