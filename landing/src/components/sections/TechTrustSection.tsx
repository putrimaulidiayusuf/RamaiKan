'use client';

import React from 'react';
import { 
  Cpu, ShieldCheck, Database, Zap, 
  Lock, RefreshCw, Server, CheckCircle2 
} from 'lucide-react';

export default function TechTrustSection() {
  const techCards = [
    {
      icon: Server,
      title: 'Backend Go (Golang) Berkecepatan Tinggi',
      desc: 'Dibangun dengan Gin Gonic untuk menangani puluhan ribu request per detik dengan latency rendah saat pembukaan tiket (ticket war).',
      badge: 'Core Engine',
    },
    {
      icon: Lock,
      title: 'Distributed Locking Anti-Scalping',
      desc: 'Mencegah dua pengunjung memilih kursi yang sama secara bersamaan dengan sistem kunci sementara (seat reservation hold 10 menit).',
      badge: 'High Concurrency',
    },
    {
      icon: Database,
      title: 'Resiliensi Offline-First SQLite',
      desc: 'Pintu masuk gate tetap berfungsi 100% tanpa internet berkat database SQLite lokal pada smartphone petugas dengan sinkronisasi otomatis.',
      badge: 'Zero Downtime',
    },
    {
      icon: ShieldCheck,
      title: 'Integritas Transaksi ACID & Enkripsi',
      desc: 'Menjamin saldo dompet digital dan kuota tiket tidak akan mengalami selisih berkat transaksi database ACID dan token QR ber-tanda tangan digital.',
      badge: 'Fintech Grade',
    },
  ];

  return (
    <section id="teknologi" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5 bg-stone-50/50 dark:bg-[#060203]">
      {/* Background Glow */}
      <div className="ambient-glow bottom-0 left-1/2 -translate-x-1/2 w-[800px] h-[350px] bg-gradient-to-t from-red-600/15 via-[#EC5B13]/10 to-transparent rounded-full filter blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider">
            <Cpu className="w-3.5 h-3.5 text-[#EC5B13]" />
            <span>Arsitektur & Keamanan Sistem</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            Fondasi Teknologi Tanpa Kompromi.{' '}
            <span className="text-gradient-coral">
              Siap untuk Skala Terbesar.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300">
            Ditinjau dan dirancang untuk ketahanan lapangan — dari lonjakan server saat presale hingga hilangnya koneksi internet di tengah kerumunan puluhan ribu orang.
          </p>
        </div>

        {/* Architecture Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {techCards.map((c, i) => {
            const Icon = c.icon;
            return (
              <div
                key={i}
                className="group relative p-6 rounded-3xl glass-panel glass-panel-hover border border-stone-200/80 dark:border-white/10 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-center text-[#EC5B13] group-hover:scale-110 group-hover:bg-[#EC5B13]/20 transition-all">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-slate-300 border border-stone-200 dark:border-white/10">
                      {c.badge}
                    </span>
                  </div>

                  <h4 className="text-base font-bold text-stone-900 dark:text-white tracking-tight leading-snug">
                    {c.title}
                  </h4>

                  <p className="text-xs text-stone-600 dark:text-slate-400 mt-2.5 leading-relaxed">
                    {c.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-stone-200 dark:border-white/5 flex items-center gap-1.5 text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>TERUJI PRODUKSI</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Big Why RamaiKan Quote Banner */}
        <div className="mt-16 p-8 sm:p-12 rounded-[36px] bg-gradient-to-r from-orange-50/90 via-amber-50/50 to-orange-50/90 dark:from-[#1E0B10] dark:via-[#120508] dark:to-[#1E0B10] border border-orange-200/60 dark:border-white/15 text-center relative overflow-hidden shadow-2xl">
          <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none" />
          <div className="relative z-10 max-w-3xl mx-auto space-y-4">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#EC5B13]">
              FILOSOFI RAMAIKAN
            </span>
            <blockquote className="text-xl sm:text-3xl font-extrabold text-stone-900 dark:text-white tracking-tight leading-snug">
              &ldquo;Sebuah festival musik atau pameran bukan sekadar penjualan tiket online — ini adalah orkestrasi ribuan penonton, gerbang masuk, dan puluhan stan kuliner.&rdquo;
            </blockquote>
            <p className="text-sm text-stone-600 dark:text-slate-400">
              RamaiKan menyatukan seluruh elemen tersebut dalam satu sistem operasional tunggal yang dapat Anda kendalikan secara mandiri.
            </p>
          </div>
        </div>

      </div>
    </section>
  );
}
