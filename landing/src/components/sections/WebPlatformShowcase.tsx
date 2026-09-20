'use client';

import React, { useState } from 'react';
import { 
  LayoutDashboard, Armchair, ShieldCheck, 
  Users, CheckCircle2, TrendingUp, Calendar, 
  MapPin, Clock, FileText, ArrowUpRight, BarChart3 
} from 'lucide-react';
import { CONTACT_CONFIG } from '@/config/contactConfig';

export default function WebPlatformShowcase() {
  const [activeTab, setActiveTab] = useState<'organizer' | 'seatmap' | 'compliance' | 'gates'>('organizer');

  return (
    <section id="web-platform" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5 bg-stone-50/50 dark:bg-[#060203]">
      {/* Ambient Mesh Glow */}
      <div className="ambient-glow top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[400px] bg-gradient-to-r from-[#EC5B13]/15 via-[#DC2626]/10 to-transparent rounded-full filter blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider">
            <LayoutDashboard className="w-3.5 h-3.5 text-[#EC5B13]" />
            <span>Web Platform Enterprise</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            Pusat Kendali Penyelenggara.{' '}
            <span className="text-gradient-coral">
              Kuat, Lengkap, dan Presisi.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300">
            Didesain khusus untuk menangani kompleksitas acara riil: dari penjualan tiket jutaan rupiah, pemetaan ribuan kursi arena, hingga verifikasi berkas izin kepolisian.
          </p>
        </div>

        {/* Feature Tabs Bar */}
        <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 max-w-3xl mx-auto rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 backdrop-blur-xl mb-8">
          <button
            onClick={() => setActiveTab('organizer')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'organizer'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/30'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Dasbor Penyelenggara</span>
          </button>

          <button
            onClick={() => setActiveTab('seatmap')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'seatmap'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/30'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Armchair className="w-3.5 h-3.5" />
            <span>Studio Denah Kursi</span>
          </button>

          <button
            onClick={() => setActiveTab('compliance')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'compliance'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/30'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Kepatuhan Izin Acara</span>
          </button>

          <button
            onClick={() => setActiveTab('gates')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              activeTab === 'gates'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/30'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Pintu & Staf Lapangan</span>
          </button>
        </div>

        {/* Dynamic Interactive Tab Content Showcase */}
        <div className="relative rounded-[32px] overflow-hidden glass-panel p-6 sm:p-10 border border-stone-200 dark:border-white/15 shadow-2xl">
          
          {/* TAB 1: DASBOR PENYELENGGARA */}
          {activeTab === 'organizer' && (
            <div className="space-y-6">
              {/* Header Info */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200 dark:border-white/10">
                <div>
                  <div className="text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">COMMAND CENTER PENYELENGGARA</div>
                  <h3 className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5">Ringkasan Operasional Acara Live</h3>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" /> EVENT PUBLISHED
                  </span>
                  <a
                    href={CONTACT_CONFIG.APP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1 rounded-full text-xs font-bold bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-slate-300 hover:text-stone-900 dark:hover:text-white border border-stone-200 dark:border-white/15 flex items-center gap-1"
                  >
                    Buka Portal ↗
                  </a>
                </div>
              </div>

              {/* Real Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs text-stone-500 dark:text-slate-400">Total Tiket Terjual</div>
                  <div className="text-2xl font-black text-stone-900 dark:text-white mt-1">4.850 / 5.000</div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">97% Terjual • Sisa 150 Kursi</div>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs text-stone-500 dark:text-slate-400">Total Pendapatan (GMV)</div>
                  <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">Rp 1.455.000.000</div>
                  <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-1">Midtrans Auto-Settled</div>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs text-stone-500 dark:text-slate-400">Check-in Pintu Masuk</div>
                  <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">3.920 Orang</div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1">80.8% Kehadiran di Arena</div>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs text-stone-500 dark:text-slate-400">Stan Tenant / Vendor</div>
                  <div className="text-2xl font-black text-orange-600 dark:text-orange-400 mt-1">24 Booth Aktif</div>
                  <div className="text-[11px] text-stone-500 dark:text-slate-400 mt-1">Omzet Tenant Rp 142 Juta</div>
                </div>
              </div>

              {/* Rundown & Multi-Tier Preview */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
                <div className="p-5 rounded-2xl bg-stone-100/90 dark:bg-black/40 border border-stone-200 dark:border-white/10">
                  <div className="text-xs font-bold text-stone-700 dark:text-slate-300 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#EC5B13]" /> Rundown Acara Hari Ini
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-white dark:bg-white/5 border border-stone-200 dark:border-white/5 flex justify-between">
                      <span className="font-bold text-stone-900 dark:text-white">16:00 - 18:30 WIB</span>
                      <span className="text-stone-600 dark:text-slate-300">Open Gate & Akreditasi Pengunjung</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Selesai</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-orange-50 dark:bg-white/10 border border-orange-300 dark:border-[#EC5B13]/30 flex justify-between">
                      <span className="font-bold text-amber-700 dark:text-amber-400">19:00 - 21:30 WIB</span>
                      <span className="text-stone-950 dark:text-white font-bold">Main Stage Performance</span>
                      <span className="text-orange-600 dark:text-orange-400 font-bold animate-pulse">SEDANG BERJALAN</span>
                    </div>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-stone-100/90 dark:bg-black/40 border border-stone-200 dark:border-white/10">
                  <div className="text-xs font-bold text-stone-700 dark:text-slate-300 uppercase tracking-wide mb-3 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Kategori Tiket Multi-Tier
                  </div>
                  <div className="space-y-2 text-xs">
                    <div className="p-2 rounded-xl bg-white dark:bg-white/5 border border-stone-200/70 dark:border-transparent flex justify-between items-center">
                      <div>
                        <span className="font-bold text-amber-700 dark:text-amber-300">VIP Diamond (Duduk)</span>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400">Kapasitas 500 Pax • Rp 1.500.000</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-red-500/15 text-red-600 dark:text-red-400 font-bold text-[10px]">SOLDOUT</span>
                    </div>
                    <div className="p-2 rounded-xl bg-white dark:bg-white/5 border border-stone-200/70 dark:border-transparent flex justify-between items-center">
                      <div>
                        <span className="font-bold text-orange-700 dark:text-orange-300">Festival A (Berdiri Bebas)</span>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400">Kapasitas 3.000 Pax • Rp 650.000</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 font-bold text-[10px]">TERJUAL 98%</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: STUDIO DENAH KURSI */}
          {activeTab === 'seatmap' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200 dark:border-white/10">
                <div>
                  <div className="text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">STUDIO TATA LETAK DENAH</div>
                  <h3 className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5">Pemetaan Kursi Berbasis Blok & Grid Visual</h3>
                </div>
                <div className="flex items-center gap-3 text-xs text-stone-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-500" /> Tersedia</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-amber-500" /> Sedang Hold</span>
                  <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-500" /> Terjual</span>
                </div>
              </div>

              {/* Interactive Stage & Seat Grid Mockup */}
              <div className="p-6 rounded-2xl bg-stone-100/90 dark:bg-black/60 border border-stone-200 dark:border-white/10 text-center">
                {/* Stage Banner */}
                <div className="w-3/4 max-w-md mx-auto py-2.5 rounded-xl bg-gradient-to-r from-[#EC5B13] via-[#DC2626] to-amber-500 text-white font-black text-xs tracking-widest uppercase shadow-lg shadow-orange-600/30 mb-8">
                  PANGGUNG UTAMA (MAIN STAGE)
                </div>

                {/* Simulated Seats Grid */}
                <div className="space-y-3 max-w-lg mx-auto">
                  <div className="text-[11px] font-mono text-stone-500 dark:text-slate-400">BLOK VIP DIAMOND • BARIS A & B</div>
                  <div className="grid grid-cols-8 gap-2 justify-center">
                    {Array.from({ length: 16 }).map((_, i) => {
                      const isSold = i === 2 || i === 5 || i === 9 || i === 12;
                      const isHold = i === 7;
                      const isSelected = i === 13;

                      return (
                        <div
                          key={i}
                          className={`h-9 rounded-lg border flex items-center justify-center text-[10px] font-mono font-bold transition-all ${
                            isSelected
                              ? 'bg-emerald-500 border-emerald-600 text-white scale-110 shadow-lg shadow-emerald-500/50'
                              : isSold
                              ? 'bg-red-500/15 border-red-500/30 text-red-600 dark:text-red-400 opacity-60'
                              : isHold
                              ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                              : 'bg-white dark:bg-white/10 border-stone-200 dark:border-white/15 text-stone-800 dark:text-slate-200 hover:border-emerald-500 cursor-pointer'
                          }`}
                        >
                          A-{i + 1}
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-4 text-[11px] font-mono text-stone-500 dark:text-slate-400">ZONA FESTIVAL BERDIRI (FREE STANDING)</div>
                  <div className="py-6 rounded-2xl bg-gradient-to-r from-orange-500/10 via-red-500/10 to-purple-500/10 border border-dashed border-stone-300 dark:border-white/20 text-xs font-semibold text-stone-700 dark:text-slate-300 flex items-center justify-center gap-2">
                    <span>🧍 Kapasitas Festival: 3.000 Penonton Berdiri Bebas Tanpa Nomor Kursi</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: KEPATUHAN IZIN ACARA */}
          {activeTab === 'compliance' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200 dark:border-white/10">
                <div>
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">SUPER ADMIN COMPLIANCE REVIEW</div>
                  <h3 className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5">Audit Kelayakan & 5 Dokumen Legalitas Acara</h3>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                  5/5 DOKUMEN TERVERIFIKASI
                </span>
              </div>

              {/* 5 Real Dynamic Compliance Items */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-stone-900 dark:text-white">1. Izin Keramaian Kepolisian (Intelkam)</div>
                    <div className="text-stone-500 dark:text-slate-400 text-[11px] mt-0.5">Surat Izin Resmi Polresta / Polda Metro Jaya Terlampir</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-stone-900 dark:text-white">2. Surat Perjanjian Sewa Venue Resmi</div>
                    <div className="text-stone-500 dark:text-slate-400 text-[11px] mt-0.5">Kontrak Penggunaan Arena Istora Senayan Valid</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-stone-900 dark:text-white">3. KBLI Penyelenggaraan Acara (90002)</div>
                    <div className="text-stone-500 dark:text-slate-400 text-[11px] mt-0.5">NIB & Legalitas Perusahaan Event Organizer Terverifikasi</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-stone-900 dark:text-white">4. Asuransi Keselamatan Pengunjung (Public Liability)</div>
                    <div className="text-stone-500 dark:text-slate-400 text-[11px] mt-0.5">Polis Asuransi Penonton Konser & Staf Aktif</div>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start gap-3 sm:col-span-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-stone-900 dark:text-white">5. SOP Jalur Evakuasi & Penanganan Medis Darurat</div>
                    <div className="text-stone-500 dark:text-slate-400 text-[11px] mt-0.5">Denah Pintu Darurat, Titik Kumpul, & Tim Medis Ambulans Standby</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: PINTU & STAF LAPANGAN */}
          {activeTab === 'gates' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-200 dark:border-white/10">
                <div>
                  <div className="text-xs font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">GATE & STAFF ACCESS CONTROL</div>
                  <h3 className="text-2xl font-extrabold text-stone-900 dark:text-white mt-0.5">Manajemen Gerbang & Perangkat Staf</h3>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-slate-300 border border-stone-200 dark:border-white/15">
                  4 Gerbang Aktif Bersamaan
                </span>
              </div>

              {/* Gates Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-4 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Gate 01 • North Entrance</div>
                  <div className="text-[11px] text-orange-600 dark:text-orange-400 font-semibold mt-1">Akses VIP & Media</div>
                  <div className="mt-3 pt-2 border-t border-stone-200 dark:border-white/5 text-[11px] text-stone-500 dark:text-slate-400">
                    Staf: Andi & Budi (2 Device) • 420 Tiket Terscan
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Gate 02 • West Entrance</div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">Akses Festival A</div>
                  <div className="mt-3 pt-2 border-t border-stone-200 dark:border-white/5 text-[11px] text-stone-500 dark:text-slate-400">
                    Staf: Rian & Tim (4 Device) • 1.450 Tiket Terscan
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Gate 03 • East Entrance</div>
                  <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">Akses Festival B</div>
                  <div className="mt-3 pt-2 border-t border-stone-200 dark:border-white/5 text-[11px] text-stone-500 dark:text-slate-400">
                    Staf: Dedi & Tim (4 Device) • 1.500 Tiket Terscan
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10">
                  <div className="text-xs font-bold text-stone-900 dark:text-white">Gate 04 • South Crew</div>
                  <div className="text-[11px] text-purple-600 dark:text-purple-400 font-semibold mt-1">Akses Tenant & Crew</div>
                  <div className="mt-3 pt-2 border-t border-stone-200 dark:border-white/5 text-[11px] text-stone-500 dark:text-slate-400">
                    Staf: Eko (1 Device) • 250 ID Card Terscan
                  </div>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </section>
  );
}
