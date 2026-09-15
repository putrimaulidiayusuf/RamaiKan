'use client';

import React, { useState } from 'react';
import { 
  Compass, Armchair, CreditCard, QrCode, 
  ScanLine, MapPin, Wallet, ArrowRight, 
  CheckCircle2, Sparkles, Clock, ShieldCheck 
} from 'lucide-react';

export default function VisitorJourneyStory() {
  const [activeStep, setActiveStep] = useState(0);

  const stages = [
    {
      step: '01',
      title: 'Eksplorasi & Temukan Acara',
      subtitle: 'Katalog Konser, Festival Musik & Pameran Terlengkap',
      desc: 'Pengunjung menelusuri katalog acara berdasarkan kategori, lokasi venue, dan jadwal pertunjukan. Dilengkapi ulasan resmi dan rating bintang penyelenggara.',
      icon: Compass,
      tag: 'Discovery',
      color: 'from-amber-500 to-orange-500',
      mockupDetails: {
        header: 'KATALOG ACARA • RAMAIKAN WEB',
        primaryText: 'Nusantara Arena Tour 2026',
        meta: 'Istora Senayan, Jakarta • 14 Oktober 2026',
        badge: 'TIKET TERSEDIA',
        preview: 'Katalog interaktif dengan filter multi-genre, ulasan bintang terverifikasi, dan rundown acara.',
      },
    },
    {
      step: '02',
      title: 'Pemilihan Kursi Visual & Hold Tiket',
      subtitle: 'Denah Kursi Real-Time Tanpa Risiko Rebutan Ganda',
      desc: 'Pilih kursi favorit langsung pada visual denah arena. Sistem reservasi tiket hold (Redis Distributed Lock) mengamankan kursi selama 10 menit saat checkout.',
      icon: Armchair,
      tag: 'Interactive Seat Map',
      color: 'from-orange-500 to-red-500',
      mockupDetails: {
        header: 'STUDIO DENAH KURSI INTERAKTIF',
        primaryText: 'Blok VIP Diamond • Kursi A-14',
        meta: 'Terkunci 10:00 Menit • Bebas Bot Scalper',
        badge: 'KURSI TERPESAN',
        preview: 'Visual denah panggung presisi, menampilkan baris kursi terisi, kosong, dan kursi festival berdiri bebas.',
      },
    },
    {
      step: '03',
      title: 'Checkout Pembayaran Fleksibel',
      subtitle: 'Dukungan Midtrans Gateway & Tiket Gratis Rp 0',
      desc: 'Mendukung QRIS, Virtual Account semua bank nasional, dan kartu kredit. Tiket seminar/komunitas gratis (Rp 0) terbit instan tanpa perlu gateway pembayaran.',
      icon: CreditCard,
      tag: 'Payment Velocity',
      color: 'from-red-500 to-rose-600',
      mockupDetails: {
        header: 'RINGKASAN CHECKOUT PEMBAYARAN',
        primaryText: 'Total Transaksi: Rp 750.000',
        meta: 'QRIS Instan / VA / Tiket Gratis Rp 0',
        badge: 'PEMBAYARAN AMAN',
        preview: 'Koneksi payment gateway resmi dengan auto-reconciliation dan email notifikasi e-ticket langsung.',
      },
    },
    {
      step: '04',
      title: 'Penerbitan Smart QR E-Ticket',
      subtitle: 'QR Code Dinamis & Email Tiket Otomatis',
      desc: 'Setiap lembar tiket memuat kode QR unik terenkripsi, nomor kursi, dan waktu acara. E-ticket juga otomatis terkirim rapi ke inbox email pembeli.',
      icon: QrCode,
      tag: 'Dynamic E-Ticket',
      color: 'from-rose-500 to-purple-600',
      mockupDetails: {
        header: 'E-TICKET RESMI RAMAIKAN',
        primaryText: 'Pass #RK-2026-VIP-9941',
        meta: 'Dilengkapi Barcode Enkripsi & Kursi A-14',
        badge: 'TERVERIFIKASI',
        preview: 'Format siap simpan di ponsel, dilengkapi petunjuk pintu gate masuk dan rundown sesi pertunjukan.',
      },
    },
    {
      step: '05',
      title: 'Tiba di Gerbang & Scan Kilat',
      subtitle: 'Pemindaian Kamera < 1 Detik di Pintu Masuk',
      desc: 'Petugas lapangan memindai kode QR dari layar smartphone pengunjung. Sistem mendeteksi tiket valid dalam waktu kurang dari satu detik untuk mencegah antrean menumpuk.',
      icon: ScanLine,
      tag: 'Gate Access Control',
      color: 'from-emerald-500 to-teal-500',
      mockupDetails: {
        header: 'GATE STAFF SCANNER APP',
        primaryText: '✓ VALID: Akses Diberikan',
        meta: 'Gate 01 North • Scan Kamera 0.4 Detik',
        badge: 'STATUS: HIJAU EMERALD',
        preview: 'Feedback audio-visual jelas di layar petugas, mencegah tiket palsu atau pemakaian ulang (duplikasi).',
      },
    },
    {
      step: '06',
      title: 'Resiliensi Offline SQLite Saat Sinyal Drop',
      subtitle: 'Pintu Tetap Jalan Tanpa Internet Venue',
      desc: 'Jika jaringan seluler atau WiFi stadium terputus, aplikasi gate otomatis beralih ke cache lokal SQLite. Pengunjung tetap masuk tanpa kendala.',
      icon: ShieldCheck,
      tag: 'Offline-First Tech',
      color: 'from-teal-500 to-cyan-500',
      mockupDetails: {
        header: 'OFFLINE CACHE ENGINE',
        primaryText: 'Mode Offline Aktif Otomatis',
        meta: 'Database SQLite Lokal • Auto-Sync 2-Arah',
        badge: '100% OPERASIONAL',
        preview: 'Seluruh riwayat scan tersimpan aman di perangkat dan tersinkronisasi otomatis saat internet pulih.',
      },
    },
    {
      step: '07',
      title: 'Jajan Festival via Dompet Cashless',
      subtitle: 'Transaksi Kilat di Seluruh Stan Tenant Festival',
      desc: 'Di dalam arena konser, pengunjung menggunakan dompet digital RamaiKan untuk jajan kuliner dan merchandise. Kasir stan menggunakan aplikasi mobile POS mandiri.',
      icon: Wallet,
      tag: 'Cashless Ecosystem',
      color: 'from-purple-500 to-indigo-600',
      mockupDetails: {
        header: 'DOMPET DIGITAL FESTIVAL',
        primaryText: 'Scan QR di Booth Makanan & Minuman',
        meta: 'Bebas Uang Tunai • Laporan Struk Digital',
        badge: 'CASHLESS WALLET',
        preview: 'Ekosistem lengkap yang meningkatkan perputaran omzet stan festival tanpa hambatan kembalian uang.',
      },
    },
  ];

  const currentStage = stages[activeStep];
  const StageIcon = currentStage.icon;

  return (
    <section id="alur-tiket" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5 bg-stone-50/50 dark:bg-[#070204]">
      {/* Background Ambient Popcorn Glow */}
      <div className="absolute top-1/3 -left-48 w-96 h-96 bg-[#EC5B13]/15 rounded-full filter blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 -right-48 w-96 h-96 bg-[#DC2626]/15 rounded-full filter blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#EC5B13]" />
            <span>Alur Pengunjung & Penyelenggara</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            Dari Pembelian Tiket Hingga{' '}
            <span className="text-gradient-coral">
              Pintu Masuk & Stan Festival.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300">
            Simak alur pengalaman tanpa celah yang dinikmati oleh ribuan pengunjung dan tim operasional di lapangan.
          </p>
        </div>

        {/* Interactive 7-Stage Stepper Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Left Column: Vertical Timeline Steps */}
          <div className="lg:col-span-6 space-y-2.5">
            {stages.map((st, idx) => {
              const isSelected = idx === activeStep;

              return (
                <button
                  key={st.step}
                  onClick={() => setActiveStep(idx)}
                  className={`w-full text-left p-4 rounded-2xl border transition-all duration-300 flex items-start gap-4 ${
                    isSelected
                      ? 'bg-orange-50/90 dark:bg-white/10 border-[#EC5B13] shadow-[0_10px_30px_rgba(236,91,19,0.2)] dark:shadow-[0_10px_30px_rgba(236,91,19,0.25)] scale-[1.01]'
                      : 'bg-white/80 dark:bg-white/5 border-stone-200/80 dark:border-white/5 hover:border-orange-300 dark:hover:border-white/15 hover:bg-stone-100 dark:hover:bg-white/8 opacity-85 hover:opacity-100'
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-xl flex-shrink-0 flex items-center justify-center font-mono font-bold text-xs ${
                      isSelected
                        ? 'bg-gradient-to-tr from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                        : 'bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-slate-400'
                    }`}
                  >
                    {st.step}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-stone-900 dark:text-white tracking-tight truncate">
                        {st.title}
                      </span>
                      {isSelected && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#EC5B13]/15 text-orange-600 dark:text-orange-400 border border-[#EC5B13]/30">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                      {st.desc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Stage Showcase Screen Mockup */}
          <div className="lg:col-span-6">
            <div className="relative rounded-[32px] overflow-hidden glass-panel p-6 sm:p-8 border border-stone-200 dark:border-white/15 shadow-2xl">
              
              {/* Header Badge */}
              <div className="flex items-center justify-between pb-4 border-b border-stone-200 dark:border-white/10 text-xs">
                <div className="flex items-center gap-2 text-stone-500 dark:text-slate-400 font-mono">
                  <span className="w-2 h-2 rounded-full bg-[#EC5B13] animate-ping" />
                  <span>TAHAP {currentStage.step} DARI 07</span>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-stone-100 dark:bg-white/10 text-stone-800 dark:text-slate-200 border border-stone-200 dark:border-white/15">
                  {currentStage.tag}
                </span>
              </div>

              {/* Stage Headline & Icon */}
              <div className="mt-6 flex items-start gap-4">
                <div className={`w-14 h-14 rounded-2xl bg-gradient-to-tr ${currentStage.color} flex items-center justify-center text-white shadow-xl shadow-orange-600/30 flex-shrink-0`}>
                  <StageIcon className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white tracking-tight">
                    {currentStage.title}
                  </h3>
                  <div className="text-xs sm:text-sm font-semibold text-orange-600 dark:text-orange-400 mt-0.5">
                    {currentStage.subtitle}
                  </div>
                </div>
              </div>

              {/* Deep Narrative */}
              <p className="mt-4 text-sm text-stone-600 dark:text-slate-300 leading-relaxed">
                {currentStage.desc}
              </p>

              {/* Mockup Card Representing UI State */}
              <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-stone-100/90 dark:bg-black/50 border border-stone-200 dark:border-white/10 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-slate-400 font-mono border-b border-stone-200 dark:border-white/5 pb-2">
                  <span>{currentStage.mockupDetails.header}</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">{currentStage.mockupDetails.badge}</span>
                </div>

                <div>
                  <div className="text-base sm:text-lg font-bold text-stone-900 dark:text-white">
                    {currentStage.mockupDetails.primaryText}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                    {currentStage.mockupDetails.meta}
                  </div>
                </div>

                <div className="pt-2 text-xs text-stone-600 dark:text-slate-400 border-t border-stone-200 dark:border-white/5 leading-normal">
                  {currentStage.mockupDetails.preview}
                </div>
              </div>

              {/* Stepper Navigation Controls */}
              <div className="mt-6 pt-4 border-t border-stone-200 dark:border-white/10 flex items-center justify-between">
                <button
                  disabled={activeStep === 0}
                  onClick={() => setActiveStep(Math.max(0, activeStep - 1))}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-stone-600 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white disabled:opacity-30 disabled:pointer-events-none transition-all"
                >
                  ← Tahap Sebelumnya
                </button>

                <button
                  disabled={activeStep === stages.length - 1}
                  onClick={() => setActiveStep(Math.min(stages.length - 1, activeStep + 1))}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#EC5B13] to-[#DC2626] disabled:opacity-30 disabled:pointer-events-none shadow-md hover:brightness-110 transition-all flex items-center gap-1.5"
                >
                  <span>Tahap Berikutnya</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
