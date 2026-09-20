import React, { useState, useRef } from 'react';
import { Sparkles, ShieldCheck, Calendar, MapPin, Ticket } from 'lucide-react';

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

    setRotateX(-normY * 12);
    setRotateY(normX * 12);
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

    setRotateX(-normY * 10);
    setRotateY(normX * 10);
    setGlareX((x / rect.width) * 100);
    setGlareY((y / rect.height) * 100);
    setIsHovered(true);
  };

  return (
    <div
      className="relative w-full max-w-[340px] sm:max-w-[390px] md:max-w-[420px] mx-auto py-4 sm:py-6"
      style={{ perspective: '1200px' }}
    >
      {/* Ambient Backlight Glow */}
      <div className="absolute inset-0 bg-gradient-to-tr from-red-600/30 via-rose-600/25 to-amber-500/25 rounded-[32px] filter blur-3xl opacity-70 animate-pulse pointer-events-none -z-10" />

      {/* Interactive 3D Tilt Wrapper */}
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
        {/* Ticket Outer Shell */}
        <div className="relative rounded-[28px] overflow-hidden bg-gradient-to-b from-[#1c0a0f] to-[#120508] border border-white/20 shadow-[0_25px_70px_rgba(0,0,0,0.7)] backdrop-blur-2xl">
          {/* Holographic Refraction Overlay */}
          <div
            className="absolute inset-0 pointer-events-none transition-opacity duration-300"
            style={{
              opacity: isHovered ? 0.75 : 0.35,
              background: `radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.22) 0%, rgba(236,91,19,0.2) 30%, rgba(220,38,38,0.12) 60%, transparent 80%)`,
            }}
          />

          {/* Top Notch Edge Decorators */}
          <div className="relative p-5 sm:p-7 border-b border-white/10">
            {/* Header / Brand */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-red-600 to-amber-500 flex items-center justify-center shadow-lg shadow-red-600/30">
                  <Ticket className="w-4 h-4 text-white" />
                </div>
                <div>
                  <span className="text-xs font-black tracking-widest text-red-500 uppercase">RamaiKan</span>
                  <div className="text-[10px] text-slate-400 -mt-0.5">SMART EVENT PASS</div>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.25)]">
                <ShieldCheck className="w-3.5 h-3.5" />
                VALID TICKET
              </span>
            </div>

            {/* Event Name */}
            <div className="mt-4 sm:mt-5">
              <div className="text-[10px] sm:text-[11px] font-semibold text-amber-400 tracking-wider uppercase flex items-center gap-1.5">
                <Sparkles className="w-3 h-3 text-amber-400 animate-spin" style={{ animationDuration: '8s' }} />
                Nusantara Arena Tour 2026
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white mt-1 tracking-tight">
                RamaiKan Grand Music Festival
              </h3>
            </div>

            {/* Date, Time, Venue */}
            <div className="grid grid-cols-2 gap-3 mt-3.5 pt-3.5 border-t border-white/10 text-xs">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-red-400" /> Tanggal
                </div>
                <div className="font-semibold text-slate-100 mt-0.5 text-[11px] sm:text-xs">14 Okt 2026, 19:00</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-amber-400" /> Venue
                </div>
                <div className="font-semibold text-slate-100 mt-0.5 truncate text-[11px] sm:text-xs">Istora Senayan, Jakarta</div>
              </div>
            </div>
          </div>

          {/* Perforated Divider with Cutouts */}
          <div className="relative flex items-center justify-between py-1 bg-[#120508]">
            <div className="w-5 h-5 sm:w-6 sm:h-6 -ml-2.5 sm:-ml-3 rounded-full bg-[#080304] border-r border-white/15" />
            <div className="w-full border-t border-dashed border-white/20 mx-2" />
            <div className="w-5 h-5 sm:w-6 sm:h-6 -mr-2.5 sm:-mr-3 rounded-full bg-[#080304] border-l border-white/15" />
          </div>

          {/* Ticket Body / Seat Allocation & Dynamic QR */}
          <div className="p-5 sm:p-7 pt-3.5 bg-gradient-to-b from-[#120508] to-[#1a0a0d]">
            <div className="flex items-center justify-between gap-3 sm:gap-4">
              {/* Seat Details */}
              <div className="space-y-2 sm:space-y-3 flex-1 min-w-0">
                <div>
                  <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400">Kategori Tiket</div>
                  <div className="text-sm sm:text-base font-extrabold text-amber-400 truncate">VIP DIAMOND TIER</div>
                </div>
                <div className="flex gap-3 sm:gap-4">
                  <div>
                    <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400">Pintu Gate</div>
                    <div className="text-xs sm:text-sm font-bold text-white">GATE 01</div>
                  </div>
                  <div>
                    <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400">Nomor Kursi</div>
                    <div className="text-xs sm:text-sm font-bold text-emerald-400 font-mono">SEAT A-14</div>
                  </div>
                </div>
                <div>
                  <div className="text-[9px] sm:text-[10px] uppercase tracking-wider text-slate-400">Pemilik Tiket</div>
                  <div className="text-xs font-medium text-slate-200 truncate">Penonton Terverifikasi</div>
                </div>
              </div>

              {/* Dynamic QR Code Badge with Laser Scan */}
              <div className="relative group/qr flex flex-col items-center shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 p-2 rounded-2xl bg-white shadow-xl shadow-black/60 flex items-center justify-center relative overflow-hidden">
                  {/* Subtle Scanning Laser Line */}
                  <div
                    className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_8px_#ef4444] animate-bounce"
                    style={{ animationDuration: '2.5s' }}
                  />

                  {/* QR Pattern Representation */}
                  <div className="w-full h-full bg-slate-950 rounded-xl p-1 flex flex-col justify-between">
                    <div className="flex justify-between">
                      <div className="w-4 h-4 border-2 border-white rounded-xs flex items-center justify-center">
                        <div className="w-2 h-2 bg-white rounded-2xs" />
                      </div>
                      <div className="w-1.5 h-1.5 bg-amber-500 rounded-full" />
                      <div className="w-4 h-4 border-2 border-white rounded-xs flex items-center justify-center">
                        <div className="w-2 h-2 bg-white rounded-2xs" />
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-0.5 px-0.5">
                      <div className="w-1.5 h-1.5 bg-white/80" />
                      <div className="w-1.5 h-1.5 bg-amber-400" />
                      <div className="w-1.5 h-1.5 bg-white/70" />
                      <div className="w-1.5 h-1.5 bg-white" />
                    </div>
                    <div className="flex justify-between items-end">
                      <div className="w-4 h-4 border-2 border-white rounded-xs flex items-center justify-center">
                        <div className="w-2 h-2 bg-white rounded-2xs" />
                      </div>
                      <div className="w-1.5 h-1.5 bg-white" />
                      <div className="w-2.5 h-2.5 bg-red-500 rounded-xs" />
                    </div>
                  </div>
                </div>
                <div className="mt-1.5 font-mono text-[9px] text-slate-400 tracking-wider">
                  RK-2026-VIP-9941
                </div>
              </div>
            </div>

            {/* Bottom Barcode Foil */}
            <div className="mt-4 pt-2.5 border-t border-white/10 flex items-center justify-between text-[9px] sm:text-[10px] text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                Live Sync Protected
              </span>
              <span className="font-mono text-slate-500">SHA-256 ENCRYPTED</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FloatingTicket3D;
