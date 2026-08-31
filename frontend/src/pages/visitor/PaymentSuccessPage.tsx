import { useParams, Link } from 'react-router-dom';
import { usePayment, useSimulatePaymentCallback } from '../../hooks/useTicketing';
import { formatCurrency, generatePaymentSignature } from '../../utils';
import {
  CheckCircle2, Clock, XCircle, Loader2, Ticket,
  Zap, AlertCircle, ArrowLeft
} from 'lucide-react';

export const PaymentSuccessPage = () => {
  const { paymentId = '' } = useParams<{ paymentId: string }>();
  const { data: payment, isLoading, isError, error } = usePayment(paymentId);
  const simulatePaymentMutation = useSimulatePaymentCallback();

  const handleSimulatePayment = async () => {
    if (!payment) return;

    const txId = payment.transactionId || `tx_${payment.id}`;
    const signature = await generatePaymentSignature(txId, payment.orderId, 'SETTLED');

    simulatePaymentMutation.mutate({
      payload: {
        transactionId: txId,
        orderId: payment.orderId,
        amount: payment.amount,
        status: 'SETTLED',
      },
      signature,
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <Loader2 className="h-10 w-10 animate-spin text-indigo-600 dark:text-indigo-400" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-400">Memeriksa status pembayaran...</p>
      </div>
    );
  }

  if (isError || !payment) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Gagal Memuat Detail Pembayaran</h2>
        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
          {(error as Error)?.message || 'Terjadi kesalahan saat memuat data transaksi.'}
        </p>
        <Link to="/events" className="text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          ← Kembali ke katalog event
        </Link>
      </div>
    );
  }

  const isSuccess = payment.status === 'SUCCESS' || payment.status === 'SETTLED';
  const isPending = payment.status === 'PENDING';
  const isFailed = payment.status === 'FAILED' || payment.status === 'EXPIRED';


  return (
    <div className="mx-auto max-w-xl space-y-6 pt-4">
      <Link to="/events" className="inline-flex items-center space-x-1.5 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
        <ArrowLeft className="h-4 w-4" />
        <span>Jelajahi Event Lain</span>
      </Link>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-lg dark:border-slate-800 dark:bg-slate-900">
        {/* Status Icon Header */}
        {isSuccess && (
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50 dark:bg-emerald-950 dark:text-emerald-400 dark:ring-emerald-900/30">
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
        <h1 className="mt-6 text-2xl font-extrabold text-slate-900 dark:text-white">
          {isSuccess && 'Pembayaran Berhasil!'}
          {isPending && 'Menunggu Pembayaran'}
          {isFailed && 'Pembayaran Gagal / Expired'}
        </h1>

        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {isSuccess && 'Tiket elektronik Anda telah diterbitkan dan siap digunakan.'}
          {isPending && 'Silakan selesaikan transaksi sesuai instruksi metode pembayaran.'}
          {isFailed && 'Transaksi ini tidak dapat dilanjutkan. Silakan coba lagi.'}
        </p>

        {/* Payment Summary Box */}
        <div className="mt-6 rounded-2xl bg-slate-50 p-5 dark:bg-slate-800/60 text-left text-sm space-y-3">
          <div className="flex justify-between border-b border-slate-200/60 pb-2.5 dark:border-slate-700/60">
            <span className="text-slate-500 dark:text-slate-400">Payment ID</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">{payment.id}</span>
          </div>

          <div className="flex justify-between border-b border-slate-200/60 pb-2.5 dark:border-slate-700/60">
            <span className="text-slate-500 dark:text-slate-400">Order ID</span>
            <span className="font-mono font-semibold text-slate-900 dark:text-white">{payment.orderId}</span>
          </div>

          <div className="flex justify-between border-b border-slate-200/60 pb-2.5 dark:border-slate-700/60">
            <span className="text-slate-500 dark:text-slate-400">Metode</span>
            <span className="font-semibold text-slate-900 dark:text-white">{payment.paymentMethod}</span>
          </div>

          <div className="flex justify-between items-baseline pt-1">
            <span className="text-slate-500 dark:text-slate-400">Total Biaya</span>
            <span className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
              {formatCurrency(payment.amount)}
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="mt-8 space-y-3">
          {isSuccess && (
            <Link
              to="/tickets"
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-emerald-600 py-3.5 px-4 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-all hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              <Ticket className="h-5 w-5" />
              <span>Lihat Tiket Saya →</span>
            </Link>
          )}

          {isPending && (
            <>
              <button
                onClick={handleSimulatePayment}
                disabled={simulatePaymentMutation.isPending}
                className="flex w-full items-center justify-center space-x-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 py-3.5 px-4 text-sm font-bold text-white shadow-md shadow-orange-500/20 transition-all hover:brightness-110 disabled:opacity-50"
              >
                {simulatePaymentMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Zap className="h-5 w-5 fill-current" />
                )}
                <span>Simulasi Selesaikan Pembayaran (Demo Callback)</span>
              </button>

              <p className="text-xs text-slate-400 dark:text-slate-500">
                Polling otomatis berjalan setiap 3 detik...
              </p>
            </>
          )}

          {isFailed && (
            <Link
              to="/events"
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-slate-900 py-3.5 px-4 text-sm font-bold text-white transition-all hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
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
