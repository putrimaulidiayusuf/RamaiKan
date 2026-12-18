import React, { useState, useRef } from 'react';
import { Sparkles, ShieldCheck, Ticket } from 'lucide-react';

export const FloatingTicket3D: React.FC = () => {
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);
  const [glareX, setGlareX] = useState(50);
  const [glareY, setGlareY] = useState(50);
  const [isHovered, setIsHovered] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const normX = (x / rect.width) * 2 - 1;
    const normY = (y / rect.height) * 2 - 1;

    setRotateX(-normY * 8);
    setRotateY(normX * 8);
    setGlareX((x / rect.width) * 100);
    setGlareY((y / rect.height) * 100);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setRotateX(0);
    setRotateY(0);
    setGlareX(50);
    setGlareY(50);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!containerRef.current || e.touches.length === 0) return;
    const touch = e.touches[0];
    const rect = containerRef.current.getBoundingClientRect();
    const x = touch.clientX - rect.left;
    const y = touch.clientY - rect.top;

    const normX = (x / rect.width) * 2 - 1;
    const normY = (y / rect.height) * 2 - 1;

    setRotateX(-normY * 6);
    setRotateY(normX * 6);
    setGlareX((x / rect.width) * 100);
    setGlareY((y / rect.height) * 100);
    setIsHovered(true);
  };

  return (
    <div
      className="relative w-full max-w-[340px] sm:max-w-[380px] mx-auto py-4 sm:py-6"
      style={{ perspective: '1200px' }}
    >
      {/* Ambient Soft Glow */}
      <div className="absolute inset-0 bg-gradient-to-tr from-red-600/20 via-rose-500/15 to-amber-500/15 rounded-[32px] filter blur-2xl opacity-70 pointer-events-none -z-10" />

      {/* Interactive 3D Card */}
      <div
        ref={containerRef}
        onMouseEnter={() => setIsHovered(true)}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleMouseLeave}
        className="relative transition-transform duration-200 ease-out cursor-pointer select-none"
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg) ${isHovered ? 'scale3d(1.02, 1.02, 1.02)' : 'scale3d(1, 1, 1)'}`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Ticket Outer Shell: Crisp White in Light, Deep Obsidian in Dark */}
        <div className="relative rounded-[24px] overflow-hidden bg-white dark:bg-[#12131a] text-stone-900 dark:text-white border border-stone-200/90 dark:border-white/15 shadow-[0_20px_50px_rgba(0,0,0,0.12)] dark:shadow-[0_25px_60px_rgba(0,0,0,0.8)] backdrop-blur-xl transition-all duration-300">
          
          {/* Subtle Glare Refraction */}
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{
              opacity: isHovered ? 0.35 : 0.1,
              background: `radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.7) 0%, rgba(255,255,255,0) 65%)`,
            }}
          />

          {/* ════════════════ TOP SECTION: BRAND & EVENT ════════════════ */}
          <div className="p-6 pb-4">
            {/* Brand Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center shadow-xs">
                  <Ticket className="w-4 h-4 text-white" />
                </div>
                <span className="text-xs font-black tracking-wider text-red-600 dark:text-red-400 uppercase">
                  RamaiKan
                </span>
              </div>

              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400 border border-emerald-500/25">
                <ShieldCheck className="w-3.5 h-3.5" />
                OFFICIAL PASS
              </span>
            </div>

            {/* Event Name */}
            <div className="mt-4">
              <div className="text-[11px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3" />
                Nusantara Arena Tour 2026
              </div>
              <h3 className="text-xl font-black text-stone-950 dark:text-white mt-1 tracking-tight leading-snug">
                RamaiKan Grand Music Fest
              </h3>
            </div>

            {/* Clean 2x2 Meta Grid */}
            <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-stone-100 dark:border-white/10 text-xs">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-400 block">
                  Tanggal & Waktu
                </span>
                <span className="font-bold text-stone-900 dark:text-white mt-0.5 block">
                  14 Okt 2026 • 19:00
                </span>
              </div>
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-400 block">
                  Lokasi Venue
                </span>
                <span className="font-bold text-stone-900 dark:text-white mt-0.5 truncate block">
                  Istora Senayan, Jakarta
                </span>
              </div>
            </div>
          </div>

          {/* ════════════════ PERFORATED DIVIDER ════════════════ */}
          <div className="relative flex items-center justify-between py-1 bg-stone-50/90 dark:bg-[#0c0d12] transition-colors duration-300">
            <div className="w-4 h-4 -ml-2 rounded-full bg-[var(--bg-main,#faf6ee)] dark:bg-[#140709] border-r border-stone-200/80 dark:border-white/15" />
            <div className="w-full border-t border-dashed border-stone-200 dark:border-white/15 mx-2" />
            <div className="w-4 h-4 -mr-2 rounded-full bg-[var(--bg-main,#faf6ee)] dark:bg-[#140709] border-l border-stone-200/80 dark:border-white/15" />
          </div>

          {/* ════════════════ BOTTOM SECTION: TIER, SEAT & QR ════════════════ */}
          <div className="p-6 pt-4 bg-stone-50/50 dark:bg-[#0c0d12]/50 transition-colors duration-300">
            <div className="flex items-center justify-between gap-4">
              
              {/* Left Details */}
              <div className="space-y-3 flex-1 min-w-0">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-400 block">
                    Kategori Tiket
                  </span>
                  <span className="text-sm font-black text-amber-600 dark:text-amber-400 block">
                    VIP DIAMOND PASS
                  </span>
                </div>

                <div className="flex gap-4">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-400 block">
                      Gate
                    </span>
                    <span className="text-xs font-bold text-stone-900 dark:text-white block">
                      PINTU 01
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-400 block">
                      Kursi
                    </span>
                    <span className="text-xs font-black text-stone-900 dark:text-white font-mono block">
                      ROW A • SEAT 14
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 dark:text-slate-400 block">
                    Nama Pengunjung
                  </span>
                  <span className="text-xs font-semibold text-stone-700 dark:text-slate-200 truncate block">
                    Putri Maulidia Yusuf
                  </span>
                </div>
              </div>

              {/* Clean High-Contrast QR Code */}
              <div className="flex flex-col items-center shrink-0">
                <div className="w-20 h-20 p-2 rounded-xl bg-white shadow-xs border border-stone-200 dark:border-white/10 flex items-center justify-center">
                  <svg viewBox="0 0 100 100" className="w-full h-full text-stone-950 fill-current">
                    {/* Corner 1 */}
                    <rect x="5" y="5" width="28" height="28" rx="4" fill="none" stroke="currentColor" strokeWidth="6" />
                    <rect x="14" y="14" width="10" height="10" rx="2" fill="currentColor" />
                    {/* Corner 2 */}
                    <rect x="67" y="5" width="28" height="28" rx="4" fill="none" stroke="currentColor" strokeWidth="6" />
                    <rect x="76" y="14" width="10" height="10" rx="2" fill="currentColor" />
                    {/* Corner 3 */}
                    <rect x="5" y="67" width="28" height="28" rx="4" fill="none" stroke="currentColor" strokeWidth="6" />
                    <rect x="14" y="76" width="10" height="10" rx="2" fill="currentColor" />
                    {/* Crisp Data Pattern */}
                    <rect x="42" y="8" width="6" height="6" rx="1" fill="currentColor" />
                    <rect x="52" y="8" width="6" height="6" rx="1" fill="currentColor" />
                    <rect x="42" y="20" width="6" height="6" rx="1" fill="currentColor" />
                    <rect x="52" y="26" width="6" height="6" rx="1" fill="currentColor" />
                    <rect x="42" y="42" width="16" height="16" rx="2" fill="currentColor" />
                    <rect x="8" y="42" width="6" height="6" rx="1" fill="currentColor" />
                    <rect x="20" y="42" width="6" height="6" rx="1" fill="currentColor" />
                    <rect x="67" y="42" width="8" height="8" rx="1" fill="currentColor" />
                    <rect x="82" y="42" width="12" height="6" rx="1" fill="currentColor" />
                    <rect x="42" y="68" width="6" height="14" rx="1" fill="currentColor" />
                    <rect x="54" y="76" width="6" height="6" rx="1" fill="currentColor" />
                    <rect x="68" y="68" width="12" height="6" rx="1" fill="currentColor" />
                    <rect x="68" y="82" width="6" height="10" rx="1" fill="currentColor" />
                    <rect x="80" y="78" width="14" height="14" rx="2" fill="currentColor" />
                  </svg>
                </div>
                <span className="mt-1 font-mono text-[9px] font-semibold text-stone-400 dark:text-slate-400 tracking-wider">
                  RK-VIP-9941
                </span>
              </div>
            </div>

            {/* Subtle Footer Status */}
            <div className="mt-4 pt-3 border-t border-stone-200/70 dark:border-white/10 flex items-center justify-between text-[10px] text-stone-400 dark:text-slate-400">
              <span className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync Protected
              </span>
              <span className="font-mono text-[9px] text-stone-400 dark:text-slate-500">
                ANTI-SCALPING SECURE
              </span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default FloatingTicket3D;
