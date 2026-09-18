import {
  Lock, TrendingUp, CreditCard, ShoppingBag,
  ShieldCheck, Sparkles, ArrowRight, FileText, Clock,
} from 'lucide-react';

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

export const AdminPayoutsTab = (_props: AdminPayoutsTabProps) => {
  return (
    <div className="space-y-6">
      {/* Coming Soon Hero */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-200/60 bg-gradient-to-br from-[#fffdf8] via-[#fef9ef] to-[#fdf1db] p-8 shadow-xl dark:border-[#45141b] dark:from-[#1a0a0d] dark:via-[#200c10] dark:to-[#2d1218]">
        {/* Decorative Blurs */}
        <div className="absolute right-0 top-0 -mr-16 -mt-16 h-72 w-72 rounded-full bg-amber-400/10 blur-3xl pointer-events-none dark:bg-amber-500/5" />
        <div className="absolute left-0 bottom-0 -ml-10 -mb-10 h-48 w-48 rounded-full bg-red-400/10 blur-3xl pointer-events-none dark:bg-red-500/5" />

        <div className="relative z-10 flex flex-col items-center text-center space-y-6">
          {/* Lock Icon */}
          <div className="relative">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-100 via-amber-50 to-yellow-100 shadow-lg shadow-amber-200/50 dark:from-amber-950/60 dark:via-[#2d1218] dark:to-amber-950/40 dark:shadow-amber-950/30 ring-1 ring-amber-200/50 dark:ring-amber-800/40">
              <Lock className="h-9 w-9 text-amber-600 dark:text-amber-400" />
            </div>
            <div className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full bg-red-500 shadow-md shadow-red-500/30 animate-pulse">
              <Sparkles className="h-3.5 w-3.5 text-white" />
            </div>
          </div>

          {/* Title */}
          <div className="max-w-lg space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              <Lock className="h-3 w-3" />
              <span>Segera Hadir — Under Development</span>
            </div>

            <h2 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl leading-tight flex items-center justify-center gap-2">
              <TrendingUp className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              <span>Manajemen Pencairan Dana (Payouts)</span>
            </h2>

            <p className="text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
              Fitur settlement pencairan saldo ke rekening bank Organizer & Vendor sedang dalam tahap pengembangan.
              Sistem payout otomatis dengan validasi rekening dan persetujuan admin akan tersedia di rilis mendatang.
            </p>
          </div>

          {/* Locked Feature Preview Cards */}
          <div className="w-full max-w-lg grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: FileText, label: 'Total Pengajuan', value: '🔒', color: 'text-amber-600 dark:text-amber-400', bgIcon: 'bg-amber-100 dark:bg-amber-900/50' },
              { icon: Clock, label: 'Menunggu Review', value: '🔒', color: 'text-rose-600 dark:text-rose-400', bgIcon: 'bg-rose-100 dark:bg-rose-900/50' },
              { icon: Lock, label: 'Cairkan Dana', value: 'Terkunci', color: 'text-slate-600 dark:text-slate-400', bgIcon: 'bg-slate-100 dark:bg-slate-900/50' },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-white/80 p-4 shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]/80">
                <div className="flex items-center gap-2 mb-2">
                  <div className={`flex h-7 w-7 items-center justify-center rounded-lg ${item.bgIcon}`}>
                    <item.icon className={`h-3.5 w-3.5 ${item.color}`} />
                  </div>
                  <span className={`text-[10px] font-bold uppercase tracking-wider ${item.color}`}>{item.label}</span>
                </div>
                <p className="text-lg font-black text-slate-900 dark:text-white">{item.value}</p>
              </div>
            ))}
          </div>

          {/* Active Payment Methods */}
          <div className="w-full max-w-lg space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5a3825] dark:text-[#decbaa]">
              Pembayaran Midtrans Tetap 100% Aktif
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900/50 dark:bg-[#1a0a0d]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/40">
                    <CreditCard className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-slate-900 dark:text-white">Beli Tiket Event</p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">✓ Aktif via Midtrans</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900/50 dark:bg-[#1a0a0d]">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/40">
                    <ShoppingBag className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-slate-900 dark:text-white">Beli Makanan / F&B</p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">✓ Aktif via Kasir App</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Features */}
          <div className="w-full max-w-lg rounded-2xl border border-sky-200/60 bg-sky-50/60 p-4 text-left dark:border-sky-900/40 dark:bg-sky-950/20">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-900/40">
                <ShieldCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-sky-800 dark:text-sky-300">
                  Fitur payout admin yang akan hadir:
                </p>
                <ul className="space-y-0.5 text-[11px] text-sky-700 dark:text-sky-400">
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> Review & approve pencairan Organizer</li>
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> Validasi rekening bank otomatis</li>
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> Laporan settlement per event & vendor</li>
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> Pencairan batch & riwayat audit trail</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
