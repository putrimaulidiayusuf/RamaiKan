import { Sparkles, ArrowRight, ShieldAlert, X } from 'lucide-react';
import type { PlanLimitErrorDetail } from '../../api/subscriptionService';
import { getWhatsAppUpgradeUrl } from '../../utils/whatsappUpgrade';

interface PlanLimitModalProps {
  isOpen: boolean;
  onClose: () => void;
  errorDetail: PlanLimitErrorDetail | null;
  accountType: 'organizer' | 'vendor';
  accountName?: string;
  email?: string;
}

const RESOURCE_LABELS: Record<string, string> = {
  events: 'Jumlah Acara Aktif',
  max_pax: 'Kapasitas Tiket Pengunjung per Acara',
  gates: 'Jumlah Pintu Gate Masuk',
  gate_staff: 'Jumlah Akun Staf Gate Scanner',
  booths: 'Jumlah Stan/Booth Vendor',
  cashiers: 'Jumlah Kasir POS',
  products: 'Jumlah Menu / Produk',
};

export default function PlanLimitModal({
  isOpen,
  onClose,
  errorDetail,
  accountType,
  accountName,
  email,
}: PlanLimitModalProps) {
  if (!isOpen || !errorDetail) return null;

  const resourceTitle = RESOURCE_LABELS[errorDetail.resource] || errorDetail.resource;
  const upgradeUrl = getWhatsAppUpgradeUrl({
    accountType,
    accountName,
    email,
    currentPlan: errorDetail.currentPlan,
    targetPlan: errorDetail.targetPlan || (accountType === 'organizer' ? 'PRO' : 'PRO_VENDOR'),
    resourceExceeded: resourceTitle,
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/15 p-6 sm:p-8 shadow-2xl text-stone-900 dark:text-white transition-all">
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Warning Icon & Badge */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 flex-shrink-0">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
              Batas Kuota Paket Tercapai
            </div>
            <h3 className="text-lg sm:text-xl font-black mt-1">Upgrade Paket Diperlukan</h3>
          </div>
        </div>

        {/* Details Box */}
        <div className="mt-5 p-4 rounded-2xl bg-stone-50 dark:bg-black/40 border border-stone-200 dark:border-white/10 space-y-2 text-xs">
          <p className="text-stone-600 dark:text-slate-300 leading-relaxed">
            Akun Anda saat ini berada pada paket <span className="font-bold text-[#EC5B13] uppercase">{errorDetail.currentPlan}</span> dan telah mencapai batas maksimal untuk:
          </p>
          <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-between font-bold">
            <span className="text-stone-800 dark:text-slate-200">{resourceTitle}</span>
            <span className="text-[#EC5B13]">{errorDetail.current} / {errorDetail.limit}</span>
          </div>
          <p className="text-stone-500 dark:text-slate-400 text-[11px]">
            Untuk menambahkan lebih banyak kuota operasional dan membuka kapasitas tak terbatas, hubungi Admin RamaiKan untuk upgrade paket.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            onClick={onClose}
            className="w-full sm:w-1/3 py-3 rounded-xl border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5 transition-colors"
          >
            Tutup
          </button>
          <a
            href={upgradeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-2/3 py-3 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-bold shadow-lg shadow-orange-600/30 hover:brightness-110 flex items-center justify-center gap-2 transition-all"
          >
            <Sparkles className="w-4 h-4" />
            <span>Upgrade via WhatsApp</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </div>
  );
}
