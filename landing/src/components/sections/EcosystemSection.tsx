'use client';

import React, { useState } from 'react';
import { 
  Music2, UtensilsCrossed, GraduationCap, 
  Palette, Trophy, Sparkles, ArrowRight,
  ShieldCheck, Users, Calendar, MapPin, Check
} from 'lucide-react';
import { CONTACT_CONFIG } from '@/config/contactConfig';

export default function CategoriesSection() {
  const [selectedCat, setSelectedCat] = useState<number>(0);

  const categories = [
    {
      id: 'CONCERT',
      name: 'Konser & Musik',
      tagline: 'Live Stadium & Intimate Music Tours',
      icon: Music2,
      gradient: 'from-rose-600 via-red-600 to-amber-500',
      badgeBg: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
      accentColor: '#E11D48',
      desc: 'Pengelolaan konser musik skala stadion hingga intimate gig dengan proteksi antrean war tiket otomatis, denah kursi duduk bernomor, dan barcode dinamis anti-calo.',
      sampleEvents: [
        { title: 'Nusantara Soundwave Arena 2026', venue: 'Istora Senayan, Jakarta', date: '28 Okt 2026', capacity: '12.500 Kursi', price: 'Mulai Rp 350.000' },
        { title: 'Indie Sunset Rooftop Fest', venue: 'Sky Ballroom, Bandung', date: '14 Nov 2026', capacity: '2.500 Standing', price: 'Mulai Rp 175.000' },
      ],
      features: [
        'Denah Kursi 3D (Row & Seat Numbering)',
        'Antrean Virtual War Ticket Anti-Bot',
        'Barcode Dinamis Rotasi 30 Detik',
        'Multi-Gate Scanner Masuk Serentak',
      ],
    },
    {
      id: 'CULINARY',
      name: 'Festival Kuliner & F&B',
      tagline: 'Food Festival & UMKM Night Bazaar',
      icon: UtensilsCrossed,
      gradient: 'from-amber-500 via-orange-500 to-red-600',
      badgeBg: 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
      accentColor: '#F59E0B',
      desc: 'Solusi lengkap festival makanan terpadu: tiket masuk terintegrasi langsung dengan puluhan stan tenant F&B melalui aplikasi Kasir Mobile POS dan pembayaran Midtrans QRIS.',
      sampleEvents: [
        { title: 'Rasa Nusantara Taste Festival', venue: 'Plaza Barat GBK, Jakarta', date: '05 - 08 Nov 2026', capacity: '45 Tenant F&B', price: 'Tiket Masuk Rp 35.000' },
        { title: 'Jogja Street Food Carnival', venue: 'Alun-Alun Selatan, Yogyakarta', date: '19 - 22 Des 2026', capacity: '60 Tenant F&B', price: 'Tiket Masuk Rp 25.000' },
      ],
      features: [
        'Aplikasi Kasir POS Stan Festival (Flutter)',
        'Katalog Menu Makanan & Stok Realtime',
        'Pembayaran Terpadu Midtrans QRIS',
        'Rekap Omzet & Laporan Penjualan Tenant',
      ],
    },
    {
      id: 'WORKSHOP',
      name: 'Workshop & Edukasi',
      tagline: 'Masterclass, Seminar & Training',
      icon: GraduationCap,
      gradient: 'from-blue-600 via-indigo-600 to-purple-600',
      badgeBg: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30',
      accentColor: '#3B82F6',
      desc: 'Pelatihan bersertifikat, seminar bisnis, dan workshop keahlian dengan validasi data peserta akurat, pencatatan NIK/WhatsApp, dan pengiriman sertifikat digital otomatis.',
      sampleEvents: [
        { title: 'AI Engineering & Agentic Masterclass', venue: 'Grand Sahid Jaya, Jakarta', date: '12 Des 2026', capacity: '350 Peserta', price: 'Mulai Rp 650.000' },
        { title: 'National Creative Industry Summit', venue: 'Grand City, Surabaya', date: '18 Jan 2027', capacity: '1.200 Kursi', price: 'Mulai Rp 250.000' },
      ],
      features: [
        'Formulir Pendaftaran & Identitas NIK',
        'Kategori Tiket Early Bird & Group Pass',
        'E-Ticket PDF Resmi Langsung ke Email',
        'Check-in Kehadiran Sesi Realtime',
      ],
    },
    {
      id: 'EXHIBITION',
      name: 'Pameran & Seni',
      tagline: 'Art Gallery, Tech Expo & Trade Shows',
      icon: Palette,
      gradient: 'from-purple-600 via-pink-600 to-rose-600',
      badgeBg: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30',
      accentColor: '#A855F7',
      desc: 'Pameran seni rupa, galeri kontemporer, dan ekspo inovasi dengan pengaturan sesi kunjungan per jam, kontrol kapasitas ruang galeri, dan reservasi tiket berjadwal.',
      sampleEvents: [
        { title: 'Indonesia Modern Art Biennale 2026', venue: 'National Gallery, Jakarta', date: '01 - 30 Nov 2026', capacity: '6 Sesi Harian', price: 'Mulai Rp 75.000' },
        { title: 'Future Tech & Startup Expo 2027', venue: 'ICE BSD City, Tangerang', date: '25 - 28 Feb 2027', capacity: '250 Booth', price: 'Tiket Masuk Rp 50.000' },
      ],
      features: [
        'Sistem Sesi Kunjungan Berjadwal (Slot Waktu)',
        'Batas Kuota Pengunjung per Sesi',
        'Katalog Karya & Stan Pameran Interaktif',
        'Check-in Cepat Barcode QRIS',
      ],
    },
    {
      id: 'SPORTS',
      name: 'Olahraga & Turnamen',
      tagline: 'Marathon, Esports & Sports Matches',
      icon: Trophy,
      gradient: 'from-emerald-600 via-teal-600 to-cyan-600',
      badgeBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
      accentColor: '#10B981',
      desc: 'Kompetisi atletik, lomba lari maraton, turnamen esport, dan pertandingan olahraga dengan nomor dada peserta (BIB number), zona tribun penonton, dan validasi gerbang ketat.',
      sampleEvents: [
        { title: 'RamaiKan Night Marathon 10K/21K', venue: 'Kawasan Monas, Jakarta Pusat', date: '15 Nov 2026', capacity: '5.000 Pelari', price: 'Mulai Rp 275.000' },
        { title: 'Southeast Asia Champions Arena 2026', venue: 'Tennis Indoor Senayan', date: '04 - 06 Des 2026', capacity: '3.800 Kursi', price: 'Mulai Rp 120.000' },
      ],
      features: [
        'Penerbitan Nomor Dada / Peserta Otomatis',
        'Alokasi Zona Tribun & Kategori Kelas',
        'Pemindaian Tiket Cepat di Gerbang Arena',
        'Integrasi Keamanan & Emergency Contact',
      ],
    },
  ];

  const current = categories[selectedCat];

  return (
    <section id="kategori-resmi" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5 bg-gradient-to-b from-[#FFFDF9] via-stone-50/50 to-[#FFFDF9] dark:from-[#080304] dark:via-[#120508] dark:to-[#080304]">
      {/* Ambient background blur */}
      <div className="ambient-glow top-1/3 right-0 w-[500px] h-[500px] bg-red-600/10 filter blur-[100px] pointer-events-none" />
      <div className="ambient-glow bottom-10 left-0 w-[500px] h-[500px] bg-amber-500/10 filter blur-[100px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/90 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-[#EC5B13]" />
            <span>Standar Industri Terverifikasi</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            5 Kategori Industri Event.{' '}
            <span className="text-gradient-coral">
              Terstandarisasi & Resmi.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300 leading-relaxed">
            RamaiKan menerapkan 5 kategori industri baku sesuai regulasi perizinan nasional — dirancang dengan alur tiket, denah kursi, dan kebutuhan spesifik untuk setiap jenis acara.
          </p>
        </div>

        {/* Category Navigation Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 max-w-4xl mx-auto mb-10">
          {categories.map((cat, idx) => {
            const Icon = cat.icon;
            const isSelected = selectedCat === idx;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(idx)}
                className={`flex flex-col items-center justify-center p-3.5 rounded-2xl border transition-all duration-300 text-center cursor-pointer ${
                  isSelected
                    ? 'bg-white dark:bg-[#1E0B10] border-[#EC5B13] shadow-lg shadow-orange-600/20 scale-[1.03] ring-2 ring-[#EC5B13]/30'
                    : 'bg-white/70 dark:bg-white/5 border-stone-200/80 dark:border-white/10 hover:border-orange-500/40 hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-2 transition-transform ${
                  isSelected ? 'bg-gradient-to-tr from-[#EC5B13] to-[#DC2626] text-white shadow-md' : 'bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-slate-300'
                }`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <span className={`text-xs font-bold leading-tight ${isSelected ? 'text-stone-950 dark:text-white' : 'text-stone-600 dark:text-slate-400'}`}>
                  {cat.name}
                </span>
                <span className="text-[10px] text-stone-400 font-mono mt-0.5">({cat.id})</span>
              </button>
            );
          })}
        </div>

        {/* Selected Category Feature Display Card */}
        <div className="rounded-3xl border border-stone-200 dark:border-white/15 bg-white/90 dark:bg-[#140608]/90 backdrop-blur-2xl p-6 sm:p-10 shadow-2xl transition-all">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* Left Col: Category Description & Features */}
            <div className="lg:col-span-7 space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${current.badgeBg}`}>
                  {current.name} • {current.id}
                </span>
                <span className="text-xs text-stone-500 dark:text-slate-400 font-medium">
                  {current.tagline}
                </span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-black text-stone-950 dark:text-white tracking-tight leading-snug">
                Arsitektur Khusus untuk Acara {current.name}
              </h3>

              <p className="text-sm sm:text-base text-stone-600 dark:text-slate-300 leading-relaxed">
                {current.desc}
              </p>

              {/* Feature Checklist */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                {current.features.map((feat, fIdx) => (
                  <div key={fIdx} className="flex items-start gap-2.5 p-3 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-200/70 dark:border-white/5">
                    <div className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3" />
                    </div>
                    <span className="text-xs font-semibold text-stone-800 dark:text-slate-200">
                      {feat}
                    </span>
                  </div>
                ))}
              </div>

              {/* CTA Action */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href={CONTACT_CONFIG.APP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#EC5B13] to-[#DC2626] shadow-lg shadow-orange-600/25 hover:brightness-110 active:scale-95 transition-all flex items-center gap-2"
                >
                  <span>Jelajahi Event {current.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
                <span className="text-xs text-stone-500 dark:text-slate-400 font-mono">
                  ✓ Pembayaran Resmi Midtrans
                </span>
              </div>
            </div>

            {/* Right Col: Sample Event Showcase Cards */}
            <div className="lg:col-span-5 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Contoh Event Aktif di Kategori Ini:</span>
              </div>

              {current.sampleEvents.map((ev, evIdx) => (
                <div
                  key={evIdx}
                  className="p-5 rounded-2xl bg-gradient-to-br from-stone-50 to-white dark:from-[#1E0B10] dark:to-[#120508] border border-stone-200/80 dark:border-white/10 hover:border-orange-500/40 shadow-md transition-all group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase bg-orange-500/10 text-orange-600 dark:text-orange-400 mb-1.5">
                        {current.name}
                      </span>
                      <h4 className="text-sm font-bold text-stone-900 dark:text-white group-hover:text-orange-600 transition-colors">
                        {ev.title}
                      </h4>
                    </div>
                    <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 shrink-0">
                      {ev.price}
                    </span>
                  </div>

                  <div className="mt-3 pt-3 border-t border-stone-200/60 dark:border-white/5 grid grid-cols-2 gap-2 text-[11px] text-stone-500 dark:text-slate-400 font-medium">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin className="w-3 h-3 text-orange-500 shrink-0" />
                      <span className="truncate">{ev.venue}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Users className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span className="truncate">{ev.capacity}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}

