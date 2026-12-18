import { useState } from 'react';
import {
  DollarSign, X, Building2, AlertCircle, ArrowUpRight, Check,
} from 'lucide-react';
import { formatCurrency } from '../../utils';
import type { UseFormReturn } from 'react-hook-form';
import type { CreatePayoutFormValues } from '../../types';

const BANK_OPTIONS = [
  { code: 'BCA', label: 'Bank BCA', bg: 'bg-blue-50 dark:bg-blue-950/40', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-300 dark:border-blue-700', ring: 'ring-blue-500' },
  { code: 'MANDIRI', label: 'Bank Mandiri', bg: 'bg-indigo-50 dark:bg-indigo-950/40', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-300 dark:border-indigo-700', ring: 'ring-indigo-500' },
  { code: 'BRI', label: 'Bank BRI', bg: 'bg-sky-50 dark:bg-sky-950/40', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-300 dark:border-sky-700', ring: 'ring-sky-500' },
  { code: 'BNI', label: 'Bank BNI', bg: 'bg-orange-50 dark:bg-orange-950/40', text: 'text-orange-700 dark:text-orange-300', border: 'border-orange-300 dark:border-orange-700', ring: 'ring-orange-500' },
];

const QUICK_AMOUNTS = [100000, 500000, 1000000];

interface OrganizerPayoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  payoutForm: UseFormReturn<CreatePayoutFormValues>;
  onSubmit: (values: CreatePayoutFormValues) => void;
  isSubmitting: boolean;
  submitError?: string | null;
  events: { id: string; title: string }[];
  totalSalesOverall: number;
}

export const OrganizerPayoutModal = ({
  isOpen,
  onClose,
  payoutForm,
  onSubmit,
  isSubmitting,
  submitError,
  events,
  totalSalesOverall,
}: OrganizerPayoutModalProps) => {
  const [selectedBank, setSelectedBank] = useState(payoutForm.getValues('bankCode') || 'BCA');

  if (!isOpen) return null;

  const currentAmount = Number(payoutForm.watch('amount')) || 0;

  const handleBankSelect = (code: string) => {
    setSelectedBank(code);
    payoutForm.setValue('bankCode', code);
  };

  const handleQuickAmount = (amount: number) => {
    payoutForm.setValue('amount', amount as any);
  };

  const handleWithdrawAll = () => {
    if (totalSalesOverall >= 100000) {
      payoutForm.setValue('amount', totalSalesOverall as any);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
      <form
        onSubmit={payoutForm.handleSubmit(onSubmit)}
        className="relative w-full max-w-lg rounded-2xl border border-[#ebdcc4] bg-white p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-5 my-8"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-[#ebdcc4]/40 dark:hover:bg-[#381015] cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/50">
              <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tarik Saldo Penjualan</h3>
          </div>
          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
            Saldo tersedia: <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(totalSalesOverall)}</strong> · Min. penarikan Rp100.000
          </p>
        </div>

        {/* Event Selection */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Event Terkait</label>
          <select
            {...payoutForm.register('eventId')}
            className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
          >
            {events.map((e) => (
              <option key={e.id} value={e.id}>{e.title}</option>
            ))}
          </select>
        </div>

        {/* Bank Selection - Visual Cards */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Pilih Bank Tujuan</label>
          <div className="grid grid-cols-2 gap-2">
            {BANK_OPTIONS.map((bank) => {
              const isSelected = selectedBank === bank.code;
              return (
                <button
                  key={bank.code}
                  type="button"
                  onClick={() => handleBankSelect(bank.code)}
                  className={`relative flex items-center gap-2 rounded-xl border-2 px-3.5 py-3 text-left transition cursor-pointer ${
                    isSelected
                      ? `${bank.bg} ${bank.border} ring-2 ${bank.ring} ring-offset-1`
                      : 'border-[#ebdcc4] bg-white hover:bg-[#faf6f0] dark:border-[#45141b] dark:bg-[#200c10] dark:hover:bg-[#381015]'
                  }`}
                >
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${isSelected ? bank.bg : 'bg-[#faf6f0] dark:bg-[#381015]'}`}>
                    <Building2 className={`h-3.5 w-3.5 ${isSelected ? bank.text : 'text-[#7a5c48] dark:text-[#decbaa]'}`} />
                  </div>
                  <span className={`text-xs font-bold ${isSelected ? bank.text : 'text-[#2c1710] dark:text-[#fff8eb]'}`}>
                    {bank.label}
                  </span>
                  {isSelected && (
                    <div className="absolute right-2 top-2">
                      <Check className={`h-3.5 w-3.5 ${bank.text}`} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Account Number */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nomor Rekening</label>
          <input
            {...payoutForm.register('bankAccountNumber')}
            type="text"
            placeholder="1234567890"
            className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs font-mono text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
          />
        </div>

        {/* Amount with Quick Chips */}
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nominal Penarikan</label>
          <input
            {...payoutForm.register('amount')}
            type="number"
            min={100000}
            className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
          />
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {QUICK_AMOUNTS.map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => handleQuickAmount(amount)}
                className={`rounded-lg border px-3 py-1.5 text-[10px] font-bold transition cursor-pointer ${
                  currentAmount === amount
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                    : 'border-[#ebdcc4] bg-white text-[#5a3825] hover:bg-[#faf6f0] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]'
                }`}
              >
                {formatCurrency(amount)}
              </button>
            ))}
            <button
              type="button"
              onClick={handleWithdrawAll}
              disabled={totalSalesOverall < 100000}
              className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-[10px] font-bold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 dark:border-emerald-800 dark:bg-[#200c10] dark:text-emerald-300 transition cursor-pointer"
            >
              Tarik Semua
            </button>
          </div>
        </div>

        {/* Summary */}
        <div className="rounded-xl border border-[#ebdcc4] bg-[#faf6f0] p-3.5 space-y-2 dark:border-[#381015] dark:bg-[#200c10]">
          <div className="flex justify-between text-[11px]">
            <span className="text-[#7a5c48] dark:text-[#decbaa]">Nominal Penarikan</span>
            <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{formatCurrency(currentAmount)}</span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-[#7a5c48] dark:text-[#decbaa]">Biaya Admin</span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">Gratis</span>
          </div>
          <div className="border-t border-dashed border-[#ebdcc4] dark:border-[#381015] my-1" />
          <div className="flex justify-between text-xs">
            <span className="font-bold text-[#5a3825] dark:text-[#decbaa]">Estimasi Transfer</span>
            <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">1×24 Jam Kerja</span>
          </div>
        </div>

        {/* Error */}
        {submitError && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-600 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-400 flex items-center space-x-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-black text-white hover:bg-emerald-700 transition disabled:opacity-50 cursor-pointer active:scale-[0.98]"
        >
          <ArrowUpRight className="h-4 w-4" />
          <span>{isSubmitting ? 'Mengajukan Penarikan...' : 'Kirim Permohonan Payout →'}</span>
        </button>
      </form>
    </div>
  );
};
