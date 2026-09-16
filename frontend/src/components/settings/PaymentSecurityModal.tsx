import React, { useState } from 'react';
import { Lock, KeyRound, ShieldAlert, CheckCircle2, X } from 'lucide-react';
import { subscriptionService } from '../../api/subscriptionService';

interface PaymentSecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
  isConfigured: boolean;
  onSuccess: (code: string) => void;
}

export default function PaymentSecurityModal({
  isOpen,
  onClose,
  isConfigured,
  onSuccess,
}: PaymentSecurityModalProps) {
  const [code, setCode] = useState('');
  const [confirmCode, setConfirmCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (code.length !== 6 || !/^\d{6}$/.test(code)) {
      setError('Kode keamanan pembayaran harus tepat 6 digit angka.');
      return;
    }

    if (!isConfigured) {
      if (code !== confirmCode) {
        setError('Konfirmasi kode 6 digit tidak cocok.');
        return;
      }

      setLoading(true);
      try {
        await subscriptionService.setPaymentSecurityCode(code);
        onSuccess(code);
        onClose();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Gagal mengatur kode keamanan pembayaran';
        setError(msg);
      } finally {
        setLoading(false);
      }
    } else {
      setLoading(true);
      try {
        await subscriptionService.verifyPaymentSecurityCode(code);
        onSuccess(code);
        onClose();
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Kode keamanan pembayaran salah';
        setError(msg);
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/15 p-6 sm:p-8 shadow-2xl text-stone-900 dark:text-white transition-all">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-[#EC5B13] to-[#DC2626] flex items-center justify-center text-white shadow-md shadow-orange-600/30 flex-shrink-0">
            <Lock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase tracking-wider text-orange-600 dark:text-orange-400">
              Otorisasi Pemilik (Owner-Only)
            </div>
            <h3 className="text-lg font-black mt-0.5">
              {isConfigured ? 'Verifikasi Kode Keamanan' : 'Buat Kode Keamanan Pembayaran'}
            </h3>
          </div>
        </div>

        <p className="mt-3 text-xs text-stone-600 dark:text-slate-300 leading-relaxed">
          {isConfigured
            ? 'Masukkan 6 digit Kode Keamanan Pembayaran akun Anda untuk membuka data rekening & konfigurasi pencairan dana.'
            : 'Akun Anda belum memiliki kode keamanan pembayaran. Silakan buat 6 digit PIN khusus penanggung jawab akun.'}
        </p>

        {/* Error Notice */}
        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#EC5B13]" /> Kode PIN 6-Digit
            </label>
            <input
              type="password"
              maxLength={6}
              placeholder="••••••"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              className="w-full px-4 py-3 text-center text-xl tracking-[0.5em] font-mono rounded-xl bg-stone-50 dark:bg-black/40 border border-stone-300 dark:border-white/10 text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-[#EC5B13] transition-all"
              autoFocus
            />
          </div>

          {!isConfigured && (
            <div>
              <label className="block text-xs font-bold text-stone-700 dark:text-slate-300 mb-1.5 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Konfirmasi Kode PIN 6-Digit
              </label>
              <input
                type="password"
                maxLength={6}
                placeholder="••••••"
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, ''))}
                className="w-full px-4 py-3 text-center text-xl tracking-[0.5em] font-mono rounded-xl bg-stone-50 dark:bg-black/40 border border-stone-300 dark:border-white/10 text-stone-900 dark:text-white placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-[#EC5B13] transition-all"
              />
            </div>
          )}

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 py-3 rounded-xl border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading || code.length !== 6}
              className="w-2/3 py-3 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-bold shadow-lg shadow-orange-600/30 hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : isConfigured ? (
                'Buka Konfigurasi'
              ) : (
                'Simpan & Buka Akses'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
