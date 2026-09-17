import React, { useEffect, useState } from 'react';
import {
  Clock, ShieldAlert,
  Loader2, Zap, ArrowLeft, Radio
} from 'lucide-react';
import { warQueueService, type WarQueueStatus } from '../../api/warQueueService';

interface WarQueueWaitingRoomProps {
  holdId: string;
  initialQueue?: WarQueueStatus | null;
  onPromotedToActive: (queue: WarQueueStatus) => void;
  onCancel: () => void;
}

export const WarQueueWaitingRoom: React.FC<WarQueueWaitingRoomProps> = ({
  holdId,
  initialQueue,
  onPromotedToActive,
  onCancel,
}) => {
  const [queue, setQueue] = useState<WarQueueStatus | null>(initialQueue || null);
  const [estimatedSeconds, setEstimatedSeconds] = useState<number>(
    initialQueue?.estimatedWaitSeconds || initialQueue?.activeUserRemainingSeconds || 180
  );
  const [pingMs, setPingMs] = useState<number>(initialQueue?.clientLatencyMs || 28);
  const [isLeaving, setIsLeaving] = useState<boolean>(false);

  // Measure latency and poll queue status periodically
  useEffect(() => {
    let isMounted = true;

    const pollStatus = async () => {
      try {
        const start = performance.now();
        const res = await warQueueService.getQueueStatus(holdId);
        const latency = Math.round(performance.now() - start);

        if (!isMounted) return;

        setQueue(res);
        setPingMs(latency > 0 ? latency : 24);
        if (res.estimatedWaitSeconds > 0) {
          setEstimatedSeconds(res.estimatedWaitSeconds);
        } else if (res.activeUserRemainingSeconds > 0) {
          setEstimatedSeconds(res.activeUserRemainingSeconds);
        }

        // Check if promoted to ACTIVE
        if (res.status === 'ACTIVE') {
          onPromotedToActive(res);
        }
      } catch (err) {
        console.error('Failed to poll war queue status:', err);
      }
    };

    // Immediate check
    pollStatus();

    // Regular interval every 2 seconds
    const interval = setInterval(pollStatus, 2000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [holdId, onPromotedToActive]);

  // Smooth local countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setEstimatedSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatCountdown = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleLeaveQueue = async () => {
    if (!window.confirm('Yakin ingin keluar dari antrean war tiket? Tiket reservasi Anda akan dilepaskan.')) {
      return;
    }
    setIsLeaving(true);
    try {
      await warQueueService.leaveQueue(holdId);
    } catch {
      // ignore
    } finally {
      setIsLeaving(false);
      onCancel();
    }
  };

  const queuePosition = queue?.queuePosition || 1;
  const activeRemaining = queue?.activeUserRemainingSeconds ?? estimatedSeconds;

  return (
    <div className="mx-auto max-w-xl space-y-6 animate-fadeIn py-6 px-4 sm:px-0">
      {/* Network Connection Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-xs">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </span>
          <span className="font-bold text-stone-700 dark:text-stone-300">
            Jaringan: {pingMs} ms
          </span>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold">
            {pingMs < 100 ? '⚡ Sangat Cepat & Stabil' : 'Sinyal Normal'}
          </span>
        </div>
        <span className="text-[11px] font-mono text-stone-500 dark:text-slate-400">
          Fair Concurrency Engine
        </span>
      </div>

      {/* Main Waiting Card */}
      <div className="glass-card rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-orange-500/30 dark:border-orange-500/20 bg-gradient-to-b from-orange-50/50 via-white to-orange-50/30 dark:from-[#1f0b0e] dark:via-[#140608] dark:to-[#1a080b] text-center space-y-6 relative overflow-hidden">
        {/* Radar Pulse Background effect */}
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-80 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Pulse Icon */}
        <div className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-orange-600 to-red-600 text-white shadow-xl shadow-orange-600/30">
          <Radio className="h-10 w-10 animate-pulse" />
        </div>

        {/* Status Headings */}
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 text-xs font-black">
            <Clock className="h-3.5 w-3.5 animate-spin" />
            <span>RUANG ANTREAN WAR TIKET</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white tracking-tight">
            Menunggu Giliran Pembayaran
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
            Pengguna lain yang menekan tombol bayar beberapa milidetik lebih awal sedang berada dalam sesi pembayaran.
          </p>
        </div>

        {/* Big Queue Position Display */}
        <div className="p-5 rounded-2xl bg-white dark:bg-black/40 border border-orange-200 dark:border-orange-500/30 shadow-inner space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
            Nomor Antrean Anda
          </div>
          <div className="text-5xl sm:text-6xl font-black font-mono tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-orange-600 to-red-600">
            #{queuePosition}
          </div>
          <p className="text-xs font-semibold text-stone-700 dark:text-slate-200">
            {queuePosition === 1 ? (
              <span className="text-orange-600 dark:text-orange-400 font-bold">
                🎯 Anda antrean berikutnya! Bersiap untuk melakukan pembayaran.
              </span>
            ) : (
              `Ada ${queuePosition - 1} pengguna di depan Anda.`
            )}
          </p>
        </div>

        {/* 3-Minute Window Estimation */}
        <div className="grid grid-cols-2 gap-3 text-left">
          <div className="p-3.5 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 space-y-1">
            <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-orange-500" />
              <span>Sisa Waktu Sesi Aktif</span>
            </div>
            <div className="text-lg font-black font-mono text-stone-900 dark:text-white">
              {formatCountdown(activeRemaining)}
            </div>
            <p className="text-[10px] text-stone-500 dark:text-slate-400">
              Maks. 3 menit per transaksi
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 space-y-1">
            <div className="text-[11px] font-bold text-stone-500 dark:text-slate-400 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Estimasi Giliran Anda</span>
            </div>
            <div className="text-lg font-black font-mono text-stone-900 dark:text-white">
              ~{formatCountdown(estimatedSeconds)}
            </div>
            <p className="text-[10px] text-stone-500 dark:text-slate-400">
              Otomatis beralih ke pembayaran
            </p>
          </div>
        </div>

        {/* Real-time Indicator Notice */}
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 text-left flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">PENTING: Jangan Tutup atau Refresh Halaman Ini!</p>
            <p className="text-[11px] opacity-90 leading-relaxed">
              Sistem akan secara otomatis membuka jendela pembayaran dan memberikan Anda <b>waktu 3 menit penuh</b> begitu pengguna sebelumnya menyelesaikan pembayaran atau waktu 3 menitnya habis.
            </p>
          </div>
        </div>

        {/* Polling indicator & cancel button */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-stone-500 dark:text-slate-400">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" />
            <span>Memperbarui antrean secara real-time...</span>
          </div>

          <button
            type="button"
            disabled={isLeaving}
            onClick={handleLeaveQueue}
            className="flex items-center gap-1 text-red-600 hover:text-red-700 dark:text-red-400 font-bold hover:underline cursor-pointer disabled:opacity-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Batalkan Antrean</span>
          </button>
        </div>
      </div>
    </div>
  );
};
export default WarQueueWaitingRoom;
