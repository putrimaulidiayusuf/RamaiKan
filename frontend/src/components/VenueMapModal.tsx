import { X, MapPin, Sparkles, Footprints, Armchair, Store, ShieldCheck, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';

interface VenueMapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VenueMapModal = ({ isOpen, onClose }: VenueMapModalProps) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-[#140709]/80 animate-in fade-in duration-200">
      <div
        className="w-full max-w-3xl rounded-3xl bg-[#fffdfa] dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b] shadow-2xl overflow-hidden flex flex-col max-h-[90vh] transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-[#ebdcc4] dark:border-[#45141b] flex items-center justify-between bg-white/70 dark:bg-[#200c10]/70">
          <div className="flex items-center space-x-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 to-amber-500 text-white text-base">
              📍
            </span>
            <div>
              <h3 className="text-base sm:text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                Denah Tata Letak Arena & Panggung Konser
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Peta zonasi panggung, gate scanner masuk, kursi bernomor, dan booth kuliner festival.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#a88d7b] hover:bg-[#f7edd9] hover:text-[#2c1710] dark:hover:bg-[#381015] dark:hover:text-white transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content: Interactive Arena Diagram */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
          {/* Visual SVG Stage & Zone Layout */}
          <div className="rounded-3xl border-2 border-[#ebdcc4] dark:border-[#45141b] bg-[#140709] p-6 text-white space-y-6 shadow-inner relative overflow-hidden">
            {/* Background Atmosphere glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-36 bg-red-600/20 blur-3xl pointer-events-none" />

            {/* STAGE */}
            <div className="mx-auto max-w-md rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 p-4 text-center shadow-lg shadow-red-500/30 border border-white/20">
              <span className="text-xs font-black uppercase tracking-widest text-white block">
                🎤 MAIN STAGE & MULTIMEDIA SCREEN
              </span>
              <span className="text-[10px] text-amber-200">Tata Suara Rigging & Lighting Konser Utama</span>
            </div>

            {/* ZONES CONTAINER */}
            <div className="grid grid-cols-12 gap-3 max-w-xl mx-auto pt-2 text-center text-xs">
              {/* Left Tribune */}
              <div className="col-span-3 rounded-2xl bg-purple-950/80 border border-purple-500/50 p-3.5 flex flex-col justify-center items-center space-y-1 shadow-md">
                <Armchair className="h-4 w-4 text-purple-400" />
                <span className="font-black text-purple-200">Tribune A</span>
                <span className="text-[9px] text-purple-300/80">Duduk Kursi</span>
              </div>

              {/* Center Pit: VIP & Festival */}
              <div className="col-span-6 space-y-3">
                {/* VIP Zone */}
                <div className="rounded-2xl bg-gradient-to-r from-amber-500/30 to-amber-600/30 border-2 border-amber-400 p-3 shadow-md">
                  <div className="flex items-center justify-center space-x-1 text-amber-300 font-black">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>VIP FRONT ROW</span>
                  </div>
                  <span className="text-[10px] text-amber-200/80 block">Kenyamanan Terbaik Dekat Artis</span>
                </div>

                {/* Festival Standing Pit */}
                <div className="rounded-2xl bg-pink-950/70 border border-pink-500/50 p-4 shadow-md">
                  <div className="flex items-center justify-center space-x-1 text-pink-300 font-black">
                    <Footprints className="h-4 w-4" />
                    <span>FESTIVAL STANDING PIT</span>
                  </div>
                  <span className="text-[10px] text-pink-200/80 block">Area Berdiri Bebas Enerjik</span>
                </div>
              </div>

              {/* Right Tribune */}
              <div className="col-span-3 rounded-2xl bg-purple-950/80 border border-purple-500/50 p-3.5 flex flex-col justify-center items-center space-y-1 shadow-md">
                <Armchair className="h-4 w-4 text-purple-400" />
                <span className="font-black text-purple-200">Tribune B</span>
                <span className="text-[9px] text-purple-300/80">Duduk Kursi</span>
              </div>
            </div>

            {/* GATE & FACILITIES BAR */}
            <div className="pt-4 border-t border-slate-800 grid grid-cols-3 gap-3 text-center text-xs max-w-xl mx-auto">
              <div className="rounded-xl bg-slate-900/90 border border-slate-700 p-2.5 space-y-1">
                <div className="flex items-center justify-center space-x-1 text-emerald-400 font-bold">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Gate 1 & 2</span>
                </div>
                <span className="text-[9px] text-slate-400 block">Fast QR Scanner Pass</span>
              </div>

              <div className="rounded-xl bg-slate-900/90 border border-slate-700 p-2.5 space-y-1">
                <div className="flex items-center justify-center space-x-1 text-amber-400 font-bold">
                  <Store className="h-3.5 w-3.5" />
                  <span>F&B Booth</span>
                </div>
                <span className="text-[9px] text-slate-400 block">Dompet Cashless POS</span>
              </div>

              <div className="rounded-xl bg-slate-900/90 border border-slate-700 p-2.5 space-y-1">
                <div className="flex items-center justify-center space-x-1 text-rose-400 font-bold">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Medis & Toilet</span>
                </div>
                <span className="text-[9px] text-slate-400 block">Sayap Luar Arena</span>
              </div>
            </div>
          </div>

          {/* Quick Info & Navigation Actions */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#f7edd9]/50 dark:bg-[#200c10]/60 border border-[#ebdcc4] dark:border-[#45141b] space-y-1.5 text-xs">
              <h4 className="font-bold text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>Alur Masuk Tiket Dynamic QR</span>
              </h4>
              <p className="text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                Tunjukkan QR pass yang selalu diperbarui otomatis dari halaman <strong>Tiket Saya</strong> di pintu masuk gate arena.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#f7edd9]/50 dark:bg-[#200c10]/60 border border-[#ebdcc4] dark:border-[#45141b] space-y-1.5 text-xs">
              <h4 className="font-bold text-[#2c1710] dark:text-[#fff8eb] flex items-center space-x-1.5">
                <Store className="h-4 w-4 text-amber-600" />
                <span>Transaksi Kuliner Arena</span>
              </h4>
              <p className="text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                Semua tenant makanan & merchandise menggunakan sistem pembayaran cepat dengan saldo <strong>Dompet Cashless</strong>.
              </p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-[#ebdcc4] dark:border-[#45141b] bg-[#fffdf8] dark:bg-[#200c10] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-2xl border border-[#ebdcc4] dark:border-[#45141b] bg-white dark:bg-[#200c10] px-5 py-2.5 text-xs font-bold text-[#5a3825] dark:text-[#decbaa] hover:bg-[#f7edd9] transition"
          >
            Tutup
          </button>
          <Link
            to="/events"
            onClick={onClose}
            className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/25 transition hover:opacity-95"
          >
            <Ticket className="h-4 w-4" />
            <span>Pilih Event & Tiket Sesuai Denah →</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default VenueMapModal;
