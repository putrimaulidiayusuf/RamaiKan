'use client';

import React from 'react';
import { Sparkles, ArrowRight, ShieldCheck, Zap, Layers, Smartphone, ArrowDown } from 'lucide-react';
import FloatingTicket3D from '@/components/3d/FloatingTicket3D';
import { CONTACT_CONFIG } from '@/config/contactConfig';

interface HeroSectionProps {
  onOpenOrderModal: () => void;
}

export default function HeroSection({ onOpenOrderModal }: HeroSectionProps) {
  return (
    <section className="relative min-h-[95vh] pt-32 pb-20 flex flex-col justify-center overflow-hidden bg-grid-pattern">
      {/* Dynamic Ambient Background Glows */}
      <div className="ambient-glow -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[550px] bg-gradient-to-b from-[#EC5B13]/30 via-[#DC2626]/20 to-transparent" />
      <div className="ambient-glow top-1/3 -left-40 w-[600px] h-[600px] bg-orange-600/15" />
      <div className="ambient-glow top-1/2 -right-40 w-[600px] h-[600px] bg-red-600/15" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Col: Hero Copy */}
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            
            {/* Top Pill Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-stone-100/90 dark:bg-white/5 border border-stone-200 dark:border-white/12 backdrop-blur-xl shadow-xs">
              <span className="w-2 h-2 rounded-full bg-[#EC5B13] animate-ping" />
              <span className="text-[11px] font-bold tracking-wider uppercase text-orange-600 dark:text-orange-400">
                RamaiKan • The Event Operating Ecosystem
              </span>
            </div>

            {/* Editorial Headline */}
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-stone-950 dark:text-white tracking-tight leading-[1.06]">
              Run the event.{' '}
              <span className="text-gradient-coral">
                Own the experience.
              </span>
            </h1>

            {/* Supporting Copy */}
            <p className="text-base sm:text-lg lg:text-xl text-stone-600 dark:text-slate-300 font-normal leading-relaxed max-w-2xl mx-auto lg:mx-0">
              Ekosistem teknologi acara terpadu — menyatukan tiket digital visual, proteksi antrean anti-scalping, kontrol pintu masuk <span className="text-stone-900 dark:text-white font-semibold">offline-first</span>, stan festival, hingga kasir POS kasir dalam satu platform tanpa celah.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
              <button
                onClick={onOpenOrderModal}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl text-sm font-bold text-white bg-gradient-to-r from-[#EC5B13] to-[#DC2626] shadow-[0_10px_35px_rgba(236,91,19,0.35)] hover:shadow-[0_15px_45px_rgba(236,91,19,0.5)] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2.5 group"
              >
                <Sparkles className="w-4 h-4 text-orange-200" />
                <span>Pesan Akun Penyelenggara</span>
                <ArrowRight className="w-4 h-4 text-white group-hover:translate-x-1 transition-transform" />
              </button>

              <a
                href="#ekosistem"
                className="w-full sm:w-auto px-7 py-4 rounded-2xl text-sm font-semibold text-stone-700 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white bg-stone-100 hover:bg-stone-200/80 dark:bg-white/5 dark:hover:bg-white/10 border border-stone-200 dark:border-white/15 backdrop-blur-md transition-all flex items-center justify-center gap-2"
              >
                <span>Pelajari Ekosistem</span>
                <ArrowDown className="w-4 h-4 text-stone-500 dark:text-slate-400" />
              </a>
            </div>

            {/* Trust Metrics Pill Strip */}
            <div className="pt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto lg:mx-0 border-t border-stone-200 dark:border-white/10 text-left">
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/5 shadow-xs">
                <div className="text-xs font-mono text-stone-500 dark:text-slate-400">&lt; 1 Detik</div>
                <div className="text-sm font-black text-stone-900 dark:text-white">Scan Kamera</div>
                <div className="text-[10px] text-stone-500 dark:text-slate-400">Pintu bebas antre</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/5 shadow-xs">
                <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">100% Offline</div>
                <div className="text-sm font-black text-stone-900 dark:text-white">SQLite Cache</div>
                <div className="text-[10px] text-stone-500 dark:text-slate-400">Aman tanpa internet</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/5 shadow-xs">
                <div className="text-xs font-mono text-amber-600 dark:text-amber-400">Anti-Scalp</div>
                <div className="text-sm font-black text-stone-900 dark:text-white">Redis Lock</div>
                <div className="text-[10px] text-stone-500 dark:text-slate-400">Reservasi kursi aman</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/5 shadow-xs">
                <div className="text-xs font-mono text-orange-600 dark:text-orange-400">Cashless</div>
                <div className="text-sm font-black text-stone-900 dark:text-white">Mobile POS</div>
                <div className="text-[10px] text-stone-500 dark:text-slate-400">Stan booth terintegrasi</div>
              </div>
            </div>
          </div>

          {/* Right Col: 3D Holographic Ticket Centerpiece */}
          <div className="lg:col-span-5 flex items-center justify-center">
            <div className="w-full">
              <FloatingTicket3D />
              <div className="text-center mt-2 text-xs text-stone-500 dark:text-slate-500 font-mono flex items-center justify-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EC5B13]" />
                Gerakkan kursor / sentuh tiket untuk rotasi 3D interaktif
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
