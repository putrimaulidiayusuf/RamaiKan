'use client';

import React, { useState } from 'react';
import { HelpCircle, ChevronDown, MessageSquare, Zap, Shield, Smartphone, QrCode, CreditCard } from 'lucide-react';
import { getWhatsAppContactUrl } from '@/config/contactConfig';

interface FaqItem {
  question: string;
  answer: string;
  category: string;
  icon: React.ElementType;
}

const FAQS: FaqItem[] = [
  {
    category: 'Ticket War & Keamanan',
    icon: Zap,
    question: 'Bagaimana RamaiKan menangani lonjakan ratusan ribu pengunjung saat Ticket War?',
    answer: 'RamaiKan mengimplementasikan Virtual Queue berdaya tampung tinggi berbasis Redis Lock dan goroutine concurrency Go. Setiap transaksi checkout menerapkan atomic row-level locking dengan time-to-live (TTL) 15 menit, sehingga tidak ada double booking maupun bot scalper yang dapat memonopoli tiket.'
  },
  {
    category: 'Pintu Masuk & Scanner',
    icon: QrCode,
    question: 'Apakah petugas Gate Scanner tetap bisa memvalidasi tiket jika internet venue mati total?',
    answer: 'Ya, 100% bisa! Aplikasi Flutter Gate Staff dilengkapi arsitektur Offline-First dengan SQLite local storage. Sebelum acara dimulai, data tiket terenkripsi diunduh ke perangkat petugas. Saat scanning offline, validasi berlangsung dalam < 0.3 detik dan riwayat check-in otomatis disinkronkan kembali begitu perangkat mendeteksi sinyal internet.'
  },
  {
    category: 'E-Ticket & Pengiriman',
    icon: Smartphone,
    question: 'Bagaimana tiket dikirim ke pembeli dan seperti apa bentuk fisiknya?',
    answer: 'Tiket dikirim secara otomatis via email SMTP dalam format Digital Boarding Pass HTML premium berdefinisi tinggi. Tiket memuat detail lengkap (Nama Event, Kategori, Waktu WIB, Venue & Alamat, Nama Pembeli, NIK, Kursi) serta Barcode SVG vektor inline yang dapat dipindai langsung dari layar ponsel maupun dicetak (print-ready) tanpa memerlukan akses website eksternal.'
  },
  {
    category: 'Keuangan & Pembayaran',
    icon: CreditCard,
    question: 'Metode pembayaran apa saja yang didukung dan bagaimana alur payout dananya?',
    answer: 'Didukung penuh oleh Midtrans Payment Gateway (QRIS, BCA/Mandiri/BNI Virtual Account, GoPay, ShopeePay, Kartu Kredit). Dana hasil penjualan tiket tersimpan aman di Lock Wallet dengan proteksi Security PIN, dan dapat ditarik (payout) langsung ke rekening bank penyelenggara setelah diverifikasi.'
  },
  {
    category: 'Kategori Acara',
    icon: Shield,
    question: 'Apa saja kategori acara yang didukung oleh RamaiKan?',
    answer: 'RamaiKan mengusung 5 Kategori Acara Standar Resmi: Konser & Musik, Festival Kuliner & Bazaar, Workshop & Edukasi, Pameran Seni & Galeri, serta Olahraga & Turnamen. Tersedia pula fitur Studio Manajemen Kursi Visual untuk tata letak panggung interaktif.'
  },
  {
    category: 'Lisensi & Akun',
    icon: HelpCircle,
    question: 'Bagaimana cara mendaftar dan mengaktifkan akun Penyelenggara (Organizer)?',
    answer: 'Pilih paket langganan (Jelata, Basic, Organizer Pro, atau Enterprise) pada tabel harga di atas, pilih durasi langganan (1, 3, 6, atau 12 bulan), lalu klik "Pilih Paket" dan lakukan pembayaran langsung via Midtrans Snap (QRIS, VA, Kartu). Setelah pembayaran terverifikasi otomatis oleh sistem, akun Anda langsung aktif seketika dan dapat digunakan tanpa batasan kategori event.'
  }
];

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleItem = (idx: number) => {
    setOpenIndex(openIndex === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-24 relative overflow-hidden bg-[var(--bg-main)]">
      {/* Ambient background glow */}
      <div className="ambient-glow -bottom-20 left-1/2 -translate-x-1/2 w-[750px] h-[350px] bg-gradient-to-t from-orange-600/15 via-red-600/10 to-transparent" />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Heading */}
        <div className="text-center space-y-4 mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Pertanyaan yang Sering Diajukan</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight">
            Transparan, Aman, dan{' '}
            <span className="text-gradient-coral">Siap Operasional.</span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300 max-w-2xl mx-auto">
            Pelajari bagaimana arsitektur RamaiKan menjamin kelancaran acara Anda dari tahap pra-penjualan hingga pembongkaran panggung.
          </p>
        </div>

        {/* Accordion FAQ list */}
        <div className="space-y-4">
          {FAQS.map((faq, idx) => {
            const isOpen = openIndex === idx;
            const Icon = faq.icon;

            return (
              <div
                key={idx}
                className={`rounded-2xl border transition-all duration-300 overflow-hidden ${
                  isOpen
                    ? 'bg-white/95 dark:bg-stone-900/90 border-[#EC5B13]/40 shadow-xl shadow-orange-950/5 dark:shadow-2xl dark:shadow-black/40'
                    : 'bg-white/60 dark:bg-stone-900/40 border-stone-200/80 dark:border-white/10 hover:border-orange-500/30'
                }`}
              >
                <button
                  onClick={() => toggleItem(idx)}
                  className="w-full p-6 text-left flex items-start justify-between gap-4 cursor-pointer select-none"
                  aria-expanded={isOpen}
                >
                  <div className="flex items-start gap-3.5">
                    <div className={`p-2.5 rounded-xl transition-colors ${
                      isOpen
                        ? 'bg-gradient-to-tr from-[#EC5B13] to-[#DC2626] text-white shadow-md shadow-orange-600/30'
                        : 'bg-stone-100 dark:bg-white/5 text-stone-600 dark:text-slate-400'
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 mb-1 block">
                        {faq.category}
                      </span>
                      <h3 className="text-base sm:text-lg font-bold text-stone-900 dark:text-white">
                        {faq.question}
                      </h3>
                    </div>
                  </div>

                  <div className={`p-1.5 rounded-full transition-transform duration-300 ${
                    isOpen ? 'rotate-180 text-[#EC5B13]' : 'text-stone-400 dark:text-slate-500'
                  }`}>
                    <ChevronDown className="w-5 h-5" />
                  </div>
                </button>

                {isOpen && (
                  <div className="px-6 pb-6 pt-1 text-sm sm:text-base text-stone-600 dark:text-slate-300 leading-relaxed border-t border-stone-100 dark:border-white/5 animate-fadeIn">
                    <p>{faq.answer}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Bottom WhatsApp CS Callout Box */}
        <div className="mt-14 p-8 rounded-3xl bg-gradient-to-r from-orange-600/10 via-red-600/10 to-amber-600/10 border border-orange-500/20 backdrop-blur-xl flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
          <div className="space-y-1.5">
            <h4 className="text-lg font-bold text-stone-950 dark:text-white flex items-center justify-center sm:justify-start gap-2">
              <MessageSquare className="w-5 h-5 text-emerald-500" />
              <span>Punya pertanyaan teknis atau kebutuhan khusus?</span>
            </h4>
            <p className="text-sm text-stone-600 dark:text-slate-400">
              Tim Solution Architect & Customer Support kami siap membantu konsultasi kapasitas dan arsitektur acara Anda 24/7.
            </p>
          </div>

          <a
            href={getWhatsAppContactUrl('Halo Admin RamaiKan, saya ingin konsultasi teknis kebutuhan sistem acara kami.')}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-lg shadow-emerald-600/25 hover:shadow-emerald-600/40 hover:scale-105 active:scale-95 transition-all flex items-center gap-2"
          >
            <span>Hubungi WhatsApp CS</span>
          </a>
        </div>

      </div>
    </section>
  );
}
