import {
  Lock, X, Sparkles, CreditCard, Store,
} from 'lucide-react';
import type { UseFormReturn } from 'react-hook-form';
import type { CreatePayoutFormValues } from '../../types';

interface OrganizerPayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  payoutForm?: UseFormReturn<CreatePayoutFormValues>;
  onSubmit?: (values: CreatePayoutFormValues) => void;
  isSubmitting?: boolean;
  submitError?: string | null;
  events?: { id: string; title: string }[];
  totalSalesOverall?: number;
}

export const OrganizerPayoutModal = ({
  isOpen,
  onClose,
}: OrganizerPayoutModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-md rounded-3xl border border-amber-200/80 bg-white p-7 shadow-2xl dark:border-amber-900/40 dark:bg-[#1a0a0d] space-y-6 my-8 text-center">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#7a5c48] hover:bg-[#ebdcc4]/40 dark:hover:bg-[#381015] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Lock Icon */}
        <div className="flex justify-center pt-2">
          <div className="relative">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 dark:bg-amber-950/60 shadow-lg shadow-amber-200/50 dark:shadow-amber-950/30">
              <Lock className="h-8 w-8 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-red-500 shadow-md shadow-red-500/30 animate-pulse">
              <Sparkles className="h-3 w-3 text-white" />
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="space-y-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/80 px-3 py-0.5 text-[11px] font-black uppercase text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
            🔒 Fitur Sedang Dikembangkan
          </span>
          <h3 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
            Pencairan Dana (Payout)
          </h3>
          <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
            Modul penarikan dana manual internal sedang dalam tahap finalisasi audit keamanan & rekonsiliasi perbankan otomatis. Fitur ini akan segera dibuka pada rilis platform berikutnya.
          </p>
        </div>

        {/* Payment Methods Notice */}
        <div className="rounded-2xl border border-stone-200 bg-stone-50/80 p-3.5 text-left dark:border-[#381015] dark:bg-[#200c10]/50 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Transaksi Aktif Platform (Resmi Midtrans)
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex items-center gap-2 rounded-xl bg-white p-2 border border-emerald-200 dark:bg-[#1a0a0d] dark:border-emerald-900/40">
              <CreditCard className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="text-[11px] font-bold text-slate-800 dark:text-white">Beli Tiket</p>
                <p className="text-[9px] text-emerald-600 font-bold">✓ Midtrans</p>
              </div>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white p-2 border border-emerald-200 dark:bg-[#1a0a0d] dark:border-emerald-900/40">
              <Store className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="text-[11px] font-bold text-slate-800 dark:text-white">Kasir F&B</p>
                <p className="text-[9px] text-emerald-600 font-bold">✓ Kasir POS</p>
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3 text-xs font-black text-white shadow-lg shadow-red-500/20 hover:from-red-700 hover:to-rose-700 transition cursor-pointer"
        >
          Mengerti & Tutup
        </button>
      </div>
    </div>
  );
};
