import {
  Lock, Wallet as WalletIcon, CreditCard, ShoppingBag,
  ShieldCheck, Sparkles, ArrowRight,
} from 'lucide-react';

export const WalletPage = () => {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-extrabold text-[#2c1710] dark:text-[#fff8eb] sm:text-3xl">Dompet Cashless RamaiKan</h1>
        <p className="mt-1 text-sm text-[#7a5c48] dark:text-[#decbaa]">
          Kelola saldo digital, bayar transaksi booth merchant, dan tarik dana secara mudah.
        </p>
      </div>

      {/* Coming Soon Hero Card */}
      <div className="relative overflow-hidden rounded-3xl border border-amber-200/60 bg-gradient-to-br from-[#fffdf8] via-[#fef9ef] to-[#fdf1db] p-8 shadow-xl dark:border-[#45141b] dark:from-[#1a0a0d] dark:via-[#200c10] dark:to-[#2d1218] sm:p-10">
        {/* Decorative Elements */}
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

          {/* Title & Description */}
          <div className="max-w-lg space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
              <Lock className="h-3 w-3" />
              <span>Segera Hadir — Under Development</span>
            </div>
            
            <h2 className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] sm:text-3xl leading-tight">
              Dompet Cashless & Saldo Digital
            </h2>
            
            <p className="text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
              Fitur dompet digital dengan saldo internal (top-up, tarik saldo, QR bayar booth) sedang dalam tahap pengembangan
              dan akan tersedia di versi mendatang. Tim RamaiKan sedang menyiapkan sistem yang aman dan terintegrasi penuh.
            </p>
          </div>

          {/* Current Active Payment Methods */}
          <div className="w-full max-w-md space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5a3825] dark:text-[#decbaa]">
              Metode Pembayaran Aktif Saat Ini
            </p>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Beli Tiket */}
              <div className="group relative overflow-hidden rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm transition-all hover:shadow-md hover:border-emerald-300 dark:border-emerald-900/50 dark:bg-[#1a0a0d] dark:hover:border-emerald-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/40">
                    <CreditCard className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Beli Tiket Event</p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">✓ Aktif via Midtrans</p>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  <ShieldCheck className="h-3 w-3 text-emerald-500" />
                  <span>QRIS, VA Bank, Kartu Kredit</span>
                </div>
              </div>

              {/* Beli Makanan */}
              <div className="group relative overflow-hidden rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm transition-all hover:shadow-md hover:border-emerald-300 dark:border-emerald-900/50 dark:bg-[#1a0a0d] dark:hover:border-emerald-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/40">
                    <ShoppingBag className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Beli Makanan / F&B</p>
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">✓ Aktif via Kasir App</p>
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  <ShieldCheck className="h-3 w-3 text-emerald-500" />
                  <span>Midtrans di Aplikasi Kasir Flutter</span>
                </div>
              </div>
            </div>
          </div>

          {/* Info Banner */}
          <div className="w-full max-w-md rounded-2xl border border-sky-200/60 bg-sky-50/60 p-4 text-left dark:border-sky-900/40 dark:bg-sky-950/20">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 dark:bg-sky-900/40">
                <WalletIcon className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-sky-800 dark:text-sky-300">
                  Fitur yang akan hadir di rilis mendatang:
                </p>
                <ul className="space-y-0.5 text-[11px] text-sky-700 dark:text-sky-400">
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> Top-up saldo digital via Midtrans</li>
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> QR Code bayar di booth merchant</li>
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> Tarik saldo ke rekening bank</li>
                  <li className="flex items-center gap-1.5"><ArrowRight className="h-3 w-3 shrink-0" /> Riwayat transaksi dompet lengkap</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default WalletPage;
