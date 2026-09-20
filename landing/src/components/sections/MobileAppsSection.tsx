'use client';

import React, { useState } from 'react';
import DeviceMockup3D from '@/components/3d/DeviceMockup3D';
import { 
  ScanLine, Smartphone, Database, WifiOff, 
  Zap, ShoppingBag, QrCode, CheckCircle2, 
  Layers, ArrowRight, ShieldAlert 
} from 'lucide-react';

export default function MobileAppsSection() {
  const [activeApp, setActiveApp] = useState<'gate' | 'cashier'>('gate');

  return (
    <section id="mobile-apps" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5 bg-stone-50/70 dark:bg-[#080305]">
      {/* Background Ambient Popcorn Glow */}
      <div className="ambient-glow top-1/4 -right-40 w-[600px] h-[600px] bg-[#EC5B13]/15" />
      <div className="ambient-glow bottom-1/4 -left-40 w-[600px] h-[600px] bg-[#DC2626]/15" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider">
            <Smartphone className="w-3.5 h-3.5 text-[#EC5B13]" />
            <span>Aplikasi Mobile Operasional Lapangan</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            Kekuatan Penuh di Genggaman Staf.{' '}
            <span className="text-gradient-coral">
              Gate Scanner & Kasir POS.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300">
            Dua aplikasi mobile Flutter native yang dibangun khusus untuk petugas gerbang dan kasir stan — cepat, tangguh, dan tidak bergantung pada kestabilan internet venue.
          </p>
        </div>

        {/* App Switcher Tabs */}
        <div className="flex justify-center gap-3 mb-12">
          <button
            onClick={() => setActiveApp('gate')}
            className={`flex items-center gap-2.5 px-6 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
              activeApp === 'gate'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-xl shadow-orange-600/30 scale-105'
                : 'bg-white/80 dark:bg-white/5 text-stone-700 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white border border-stone-200 dark:border-white/10'
            }`}
          >
            <ScanLine className="w-4 h-4" />
            <span>1. Gate Staff Scanner (Pintu Masuk)</span>
          </button>

          <button
            onClick={() => setActiveApp('cashier')}
            className={`flex items-center gap-2.5 px-6 py-3 rounded-2xl text-xs sm:text-sm font-bold transition-all ${
              activeApp === 'cashier'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-xl shadow-orange-600/30 scale-105'
                : 'bg-white/80 dark:bg-white/5 text-stone-700 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white border border-stone-200 dark:border-white/10'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>2. Cashier POS (Stan & Dompet Cashless)</span>
          </button>
        </div>

        {/* Interactive Showcase Grid: Details on Left, Interactive Smartphone on Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          {/* Left Column: Deep Feature Explanation */}
          <div className="lg:col-span-6 space-y-6">
            {activeApp === 'gate' ? (
              <>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  <Database className="w-3.5 h-3.5" />
                  <span>OFFLINE-FIRST ARCHITECTURE • SQLITE SYNC</span>
                </div>

                <h3 className="text-3xl sm:text-4xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
                  Dari Tiket ke Arena dalam <span className="text-emerald-600 dark:text-emerald-400">0.4 Detik.</span>
                </h3>

                <p className="text-sm sm:text-base text-stone-600 dark:text-slate-300 leading-relaxed">
                  Tidak ada penonton yang tertahan di pintu masuk. Gate Staff App dirancang untuk memproses gelombang ribuan penonton dengan respon instan, bahkan saat ribuan sinyal seluler menenggelamkan jaringan venue.
                </p>

                <div className="space-y-3 pt-2">
                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-stone-900 dark:text-white">Validasi Offline-First dengan SQLite</div>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        Daftar tiket terenkripsi diunduh ke database internal perangkat sebelum pintu dibuka. Scan tetap valid tanpa koneksi internet.
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-stone-900 dark:text-white">Deteksi Tiket Duplikat (Anti-Fraud)</div>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        Peringatan visual kuning dan haptic saat tiket yang sama coba dipindai kedua kalinya, lengkap dengan log jam scan pertama.
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                    <Zap className="w-5 h-5 text-[#EC5B13] flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-stone-900 dark:text-white">Sinkronisasi Otomatis 2-Arah</div>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        Saat koneksi internet terhubung kembali, seluruh riwayat scan otomatis tersinkronisasi ke server pusat secara mulus.
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-[#EC5B13]/15 text-[#EC5B13] border border-[#EC5B13]/30">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>MOBILE POINT OF SALE (POS) FESTIVAL</span>
                </div>

                <h3 className="text-3xl sm:text-4xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
                  Ubah Setiap Booth Jadi <span className="text-gradient-coral">Bisnis Mandiri.</span>
                </h3>

                <p className="text-sm sm:text-base text-stone-600 dark:text-slate-300 leading-relaxed">
                  Menghilangkan kerumitan uang tunai dan kembalian receh. Kasir stan memilih menu pesanan, memunculkan QR dinamis di layar smartphone, dan saldo dompet pembeli langsung terpotong aman.
                </p>

                <div className="space-y-3 pt-2">
                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-stone-900 dark:text-white">Katalog Menu & Stepper Cepat</div>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        Dukungan penambahan produk dengan sekali tap, kontrol kuantitas praktis, dan kalkulasi total otomatis dalam milidetik.
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                    <QrCode className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-stone-900 dark:text-white">QR Dinamis per Pesanan</div>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        QR code memuat nominal pas pesanan tersebut. Pembeli cukup memindai dari ponsel untuk menyelesaikan pembayaran.
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                    <Zap className="w-5 h-5 text-purple-600 dark:text-purple-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-stone-900 dark:text-white">Terhubung ke Dompet Cashless RamaiKan</div>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        Hasil penjualan langsung tercatat rapi ke dasbor omzet vendor untuk rekonsiliasi dan pencairan dana (payout).
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right Column: Live Interactive Smartphone Simulator */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center">
            <DeviceMockup3D mode={activeApp} />
            <div className="mt-4 text-center text-xs text-stone-500 dark:text-slate-500 font-mono">
              💡 Coba klik tombol di dalam layar ponsel untuk mensimulasikan pemindaian tiket & kasir
            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
