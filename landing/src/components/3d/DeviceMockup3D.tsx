'use client';

import React, { useState } from 'react';
import { 
  CheckCircle2, AlertTriangle, Database, 
  WifiOff, Wifi, QrCode, Plus, Minus, 
  ArrowRight, RefreshCw, Zap 
} from 'lucide-react';

interface DeviceMockupProps {
  mode?: 'gate' | 'cashier';
}

export default function DeviceMockup3D({ mode = 'gate' }: DeviceMockupProps) {
  // Gate Staff Interactive State
  const [gateState, setGateState] = useState<'valid' | 'duplicate' | 'offline'>('valid');

  // Cashier POS Interactive State
  const [cartQty, setCartQty] = useState<{ [key: string]: number }>({
    'item-1': 2,
    'item-2': 1,
  });
  const [posStep, setPosStep] = useState<'cart' | 'qr' | 'success'>('cart');

  const products = [
    { id: 'item-1', name: 'Nusantara Wagyu Bowl', price: 65000, category: 'Food' },
    { id: 'item-2', name: 'Es Kopi Aren Fest 2026', price: 28000, category: 'Beverage' },
  ];

  const totalPosPrice = Object.entries(cartQty).reduce((acc, [id, qty]) => {
    const item = products.find((p) => p.id === id);
    return acc + (item ? item.price * qty : 0);
  }, 0);

  return (
    <div className="relative w-full max-w-[340px] sm:max-w-[370px] mx-auto select-none">
      {/* Dynamic Background Glow */}
      <div 
        className={`absolute -inset-4 rounded-[50px] filter blur-3xl opacity-40 transition-colors duration-700 -z-10 ${
          mode === 'gate'
            ? gateState === 'valid'
              ? 'bg-emerald-500/30'
              : gateState === 'duplicate'
              ? 'bg-amber-500/30'
              : 'bg-blue-500/30'
            : posStep === 'success'
            ? 'bg-emerald-500/35'
            : 'bg-[#EC5B13]/30'
        }`} 
      />

      {/* Smartphone Outer Hardware Shell */}
      <div className="relative rounded-[44px] p-3 bg-gradient-to-b from-stone-200 via-stone-300 to-stone-400 dark:from-[#2A1116] dark:via-[#160609] dark:to-[#0A0204] border-[3px] border-stone-300/80 dark:border-white/20 shadow-[0_25px_70px_rgba(0,0,0,0.15)] dark:shadow-[0_25px_70px_rgba(0,0,0,0.85)] transition-all duration-300">
        
        {/* Dynamic Island / Camera Notch */}
        <div className="absolute top-5 left-1/2 -translate-x-1/2 w-28 h-5 bg-stone-900 dark:bg-black rounded-full z-30 flex items-center justify-between px-3 shadow-md">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center">
            <div className="w-1 h-1 rounded-full bg-blue-900" />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[8px] font-mono text-slate-400 tracking-tight">LIVE</span>
          </div>
        </div>

        {/* Screen Bezel */}
        <div className="relative rounded-[36px] overflow-hidden bg-white dark:bg-[#0D0406] border border-stone-200 dark:border-white/10 min-h-[580px] flex flex-col justify-between pt-7 pb-4 px-4 text-stone-900 dark:text-slate-100 transition-colors duration-300">
          
          {/* Top Status Bar */}
          <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 pt-1 pb-3 px-1 border-b border-stone-100 dark:border-white/5">
            <span className="font-semibold">09:41</span>
            <span className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-[#EC5B13]">RAMAIKAN OS</span>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </span>
          </div>

          {/* SCREEN CONTENT: MODE 1 — GATE STAFF SCANNER */}
          {mode === 'gate' && (
            <div className="flex-1 flex flex-col justify-between py-2">
              <div>
                {/* Mode Selector Pill Buttons */}
                <div className="grid grid-cols-3 gap-1 p-1 bg-stone-100 dark:bg-white/5 rounded-xl border border-stone-200/80 dark:border-white/10 text-[10px] font-semibold text-center mt-1">
                  <button
                    onClick={() => setGateState('valid')}
                    className={`py-1.5 rounded-lg transition-all ${
                      gateState === 'valid'
                        ? 'bg-emerald-500 text-white shadow-md font-bold'
                        : 'text-stone-600 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white'
                    }`}
                  >
                    ✓ Valid
                  </button>
                  <button
                    onClick={() => setGateState('duplicate')}
                    className={`py-1.5 rounded-lg transition-all ${
                      gateState === 'duplicate'
                        ? 'bg-amber-500 text-white shadow-md font-bold'
                        : 'text-stone-600 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white'
                    }`}
                  >
                    ⚠ Terpakai
                  </button>
                  <button
                    onClick={() => setGateState('offline')}
                    className={`py-1.5 rounded-lg transition-all ${
                      gateState === 'offline'
                        ? 'bg-blue-500 text-white shadow-md font-bold'
                        : 'text-stone-600 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white'
                    }`}
                  >
                    ⚡ Offline
                  </button>
                </div>

                {/* Gate Header Info */}
                <div className="mt-3 flex items-center justify-between text-xs px-1">
                  <div>
                    <div className="text-[10px] text-stone-500 dark:text-slate-400 uppercase font-semibold">Petugas Gate</div>
                    <div className="font-bold text-stone-900 dark:text-white">Gate 01 • North Entrance</div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-stone-100 dark:bg-white/10 border border-stone-200 dark:border-white/10 text-stone-700 dark:text-slate-200">
                    {gateState === 'offline' ? (
                      <>
                        <WifiOff className="w-3 h-3 text-blue-500 dark:text-blue-400" /> SQLite Mode
                      </>
                    ) : (
                      <>
                        <Wifi className="w-3 h-3 text-emerald-500 dark:text-emerald-400" /> Cloud Sync
                      </>
                    )}
                  </span>
                </div>

                {/* Camera Viewfinder Mockup */}
                <div className="relative mt-3 h-44 rounded-2xl overflow-hidden bg-stone-900 dark:bg-slate-950 border border-stone-800 dark:border-white/10 flex items-center justify-center">
                  {/* Camera Reticle Corners */}
                  <div className="absolute inset-5 border-2 border-dashed border-[#EC5B13]/60 rounded-xl pointer-events-none flex flex-col justify-between p-2">
                    <div className="flex justify-between">
                      <div className="w-3 h-3 border-t-2 border-l-2 border-[#EC5B13]" />
                      <div className="w-3 h-3 border-t-2 border-r-2 border-[#EC5B13]" />
                    </div>
                    <div className="flex justify-between">
                      <div className="w-3 h-3 border-b-2 border-l-2 border-[#EC5B13]" />
                      <div className="w-3 h-3 border-b-2 border-r-2 border-[#EC5B13]" />
                    </div>
                  </div>

                  {/* QR Target Scanning Indicator */}
                  <div className="relative z-10 flex flex-col items-center">
                    <div className="w-16 h-16 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center backdrop-blur-md">
                      <QrCode className="w-10 h-10 text-white/90" />
                    </div>
                    <span className="text-[10px] text-slate-300 dark:text-slate-400 mt-2 font-mono">ARAHKAN KE QR CODE</span>
                  </div>
                </div>
              </div>

              {/* Dynamic Result Card */}
              <div className="mt-3">
                {gateState === 'valid' && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-500/40 shadow-lg shadow-emerald-500/10 dark:shadow-emerald-950/50 transition-colors">
                    <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                      <div>
                        <div className="text-xs font-black uppercase tracking-wide">AKSES DIBERIKAN (VALID)</div>
                        <div className="text-[10px] text-emerald-600/90 dark:text-emerald-300/80">Tiket Terverifikasi Resmi • 14 Okt 19:04:12 WIB</div>
                      </div>
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-emerald-200 dark:border-emerald-500/20 grid grid-cols-2 text-[10px]">
                      <div>
                        <span className="text-stone-500 dark:text-slate-400">Pengunjung:</span>
                        <div className="font-bold text-stone-900 dark:text-white">Putri Maulidia Yusuf</div>
                      </div>
                      <div>
                        <span className="text-stone-500 dark:text-slate-400">Tier / Kursi:</span>
                        <div className="font-bold text-amber-700 dark:text-amber-300">VIP • SEAT A-14</div>
                      </div>
                    </div>
                  </div>
                )}

                {gateState === 'duplicate' && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-500/40 shadow-lg shadow-amber-500/10 dark:shadow-amber-950/50 transition-colors">
                    <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-400">
                      <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                      <div>
                        <div className="text-xs font-black uppercase tracking-wide">TIKET PERNAH DIGUNAKAN</div>
                        <div className="text-[10px] text-amber-600/90 dark:text-amber-300/80">Sudah check-in di Gate 01 pada 18:42:05 WIB</div>
                      </div>
                    </div>
                    <div className="mt-2 text-[10px] text-amber-800 dark:text-amber-200/90 font-medium">
                      ⚠️ Tolak akses atau arahkan pengunjung ke Helpdesk Akreditasi.
                    </div>
                  </div>
                )}

                {gateState === 'offline' && (
                  <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-300 dark:border-blue-500/40 shadow-lg shadow-blue-500/10 dark:shadow-blue-950/50 transition-colors">
                    <div className="flex items-center gap-2.5 text-blue-700 dark:text-blue-400">
                      <Database className="w-5 h-5 flex-shrink-0" />
                      <div>
                        <div className="text-xs font-black uppercase tracking-wide">VALIDASI OFFLINE (SQLITE)</div>
                        <div className="text-[10px] text-blue-600/90 dark:text-blue-300/80">Database Lokal Sinkron • 4.850 Tiket Terdaftar</div>
                      </div>
                    </div>
                    <div className="mt-2 text-[10px] text-blue-800 dark:text-blue-200/80">
                      Pintu tetap beroperasi tanpa internet. Log akan otomatis terkirim saat online.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SCREEN CONTENT: MODE 2 — CASHIER MOBILE POS */}
          {mode === 'cashier' && (
            <div className="flex-1 flex flex-col justify-between py-2">
              {posStep === 'cart' && (
                <>
                  <div>
                    {/* Booth Header */}
                    <div className="flex items-center justify-between text-xs px-1">
                      <div>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400 uppercase font-semibold">Stan Festival</div>
                        <div className="font-bold text-stone-900 dark:text-white">Booth B-04 • Dapur Nusantara</div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#EC5B13]/15 text-[#EC5B13] border border-[#EC5B13]/30">
                        KASIR AKTIF
                      </span>
                    </div>

                    {/* Product List with Stepper */}
                    <div className="mt-3 space-y-2">
                      {products.map((p) => {
                        const qty = cartQty[p.id] || 0;
                        return (
                          <div key={p.id} className="p-2.5 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-center justify-between transition-colors">
                            <div className="flex-1 pr-2">
                              <div className="text-xs font-bold text-stone-900 dark:text-white leading-snug">{p.name}</div>
                              <div className="text-[11px] font-semibold text-orange-600 dark:text-amber-400 mt-0.5">
                                Rp {p.price.toLocaleString('id-ID')}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 bg-stone-200/80 dark:bg-black/40 px-2 py-1 rounded-lg border border-stone-300 dark:border-white/10">
                              <button
                                onClick={() => setCartQty({ ...cartQty, [p.id]: Math.max(0, qty - 1) })}
                                className="w-5 h-5 rounded flex items-center justify-center text-stone-600 hover:text-stone-950 dark:text-slate-400 dark:hover:text-white"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="text-xs font-bold w-4 text-center text-stone-900 dark:text-white">{qty}</span>
                              <button
                                onClick={() => setCartQty({ ...cartQty, [p.id]: qty + 1 })}
                                className="w-5 h-5 rounded flex items-center justify-center text-[#EC5B13] hover:text-orange-600"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Checkout Action Bar */}
                  <div className="mt-3 p-3 rounded-2xl bg-gradient-to-tr from-orange-50 to-amber-50 dark:from-[#1C0A0D] dark:to-[#2B0E14] border border-[#EC5B13]/30 transition-colors">
                    <div className="flex justify-between text-xs mb-2">
                      <span className="text-stone-600 dark:text-slate-400 font-medium">Total Tagihan:</span>
                      <span className="text-sm font-black text-orange-600 dark:text-amber-400">
                        Rp {totalPosPrice.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <button
                      onClick={() => setPosStep('qr')}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] font-bold text-xs text-white flex items-center justify-center gap-1.5 shadow-lg shadow-orange-600/30 hover:brightness-110 active:scale-95 transition-all cursor-pointer"
                    >
                      <span>Terbitkan QR Pembayaran</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </>
              )}

              {posStep === 'qr' && (
                <div className="flex-1 flex flex-col justify-between py-2 text-center">
                  <div>
                    <div className="text-[10px] text-orange-600 dark:text-orange-400 font-bold tracking-wider uppercase">
                      SCAN UNTUK MEMBAYAR
                    </div>
                    <div className="text-lg font-black text-stone-900 dark:text-white mt-0.5">
                      Rp {totalPosPrice.toLocaleString('id-ID')}
                    </div>
                    <div className="text-[11px] text-stone-500 dark:text-slate-400">Order #RK-POS-8821</div>

                    {/* QR Code Frame */}
                    <div className="my-4 mx-auto w-40 h-40 p-3 rounded-2xl bg-white shadow-2xl flex items-center justify-center relative border border-stone-200 dark:border-transparent">
                      <div className="w-full h-full bg-slate-900 rounded-xl p-2 flex flex-col justify-between">
                        <div className="flex justify-between">
                          <div className="w-7 h-7 border-2 border-white rounded-md flex items-center justify-center">
                            <div className="w-3 h-3 bg-white" />
                          </div>
                          <div className="w-7 h-7 border-2 border-white rounded-md flex items-center justify-center">
                            <div className="w-3 h-3 bg-white" />
                          </div>
                        </div>
                        <div className="flex justify-center items-center">
                          <div className="p-1 rounded bg-[#EC5B13]">
                            <Zap className="w-4 h-4 text-white" />
                          </div>
                        </div>
                        <div className="flex justify-between items-end">
                          <div className="w-7 h-7 border-2 border-white rounded-md flex items-center justify-center">
                            <div className="w-3 h-3 bg-white" />
                          </div>
                          <div className="text-[8px] font-mono text-white">CASHLESS</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
                      <RefreshCw className="w-3 h-3 animate-spin" />
                      <span>Menunggu scan dompet pembeli...</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button
                      onClick={() => setPosStep('success')}
                      className="w-full py-2.5 rounded-xl bg-emerald-500 font-bold text-xs text-white shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-1.5 hover:bg-emerald-600 transition-all cursor-pointer"
                    >
                      <span>Simulasikan Pembayaran Berhasil</span>
                    </button>
                    <button
                      onClick={() => setPosStep('cart')}
                      className="w-full py-2 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white text-xs cursor-pointer transition-colors"
                    >
                      Batal / Ubah Pesanan
                    </button>
                  </div>
                </div>
              )}

              {posStep === 'success' && (
                <div className="flex-1 flex flex-col justify-between py-4 text-center">
                  <div className="pt-6">
                    <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.3)]">
                      <CheckCircle2 className="w-10 h-10" />
                    </div>
                    <div className="text-base font-black text-stone-900 dark:text-white mt-4">
                      TRANSAKSI BERHASIL!
                    </div>
                    <div className="text-xs text-stone-500 dark:text-slate-400 mt-1">
                      Saldo Terpotong via Dompet RamaiKan
                    </div>
                    <div className="mt-4 p-3 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-xs text-left transition-colors">
                      <div className="flex justify-between py-1 border-b border-stone-200/80 dark:border-white/5">
                        <span className="text-stone-500 dark:text-slate-400">Total Transaksi</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">Rp {totalPosPrice.toLocaleString('id-ID')}</span>
                      </div>
                      <div className="flex justify-between py-1">
                        <span className="text-stone-500 dark:text-slate-400">Metode</span>
                        <span className="font-mono text-stone-900 dark:text-white">QRIS / Saldo Cashless</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setPosStep('cart');
                      setCartQty({ 'item-1': 1, 'item-2': 1 });
                    }}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] font-bold text-xs text-white shadow-lg shadow-orange-600/30 hover:brightness-110 transition-all cursor-pointer"
                  >
                    Transaksi Baru
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bottom Home Indicator Bar */}
          <div className="w-32 h-1 bg-stone-300 dark:bg-white/25 rounded-full mx-auto mt-2" />
        </div>
      </div>
    </div>
  );
}
