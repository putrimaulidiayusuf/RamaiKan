import React from 'react';
import Link from 'next/link';
import { Ticket, ArrowUpRight, ShieldCheck, Heart } from 'lucide-react';
import { CONTACT_CONFIG, getWhatsAppContactUrl } from '@/config/contactConfig';

export default function Footer() {
  return (
    <footer className="relative bg-stone-100/90 dark:bg-[#060203] border-t border-stone-200/80 dark:border-white/10 pt-16 pb-12 overflow-hidden transition-colors">
      {/* Background Ambient Radial Glow */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[800px] h-[300px] bg-gradient-to-t from-[#EC5B13]/10 to-transparent rounded-full filter blur-[120px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-stone-200 dark:border-white/10">
          {/* Brand Col */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#EC5B13] via-[#DC2626] to-amber-500 flex items-center justify-center text-white shadow-lg shadow-orange-600/30">
                <Ticket className="w-5 h-5" />
              </div>
              <span className="text-2xl font-black tracking-tight text-stone-900 dark:text-white">
                RamaiKan
              </span>
            </div>

            <p className="text-sm text-stone-600 dark:text-slate-400 max-w-sm leading-relaxed">
              Platform operasional acara generasi baru yang menyatukan tiket digital, denah kursi interaktif, kontrol gerbang offline-first, tenant festival, hingga dompet cashless dalam satu ekosistem terpadu.
            </p>

            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-slate-500 font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Sistem Aktif & Terverifikasi • 2026 Production</span>
            </div>
          </div>

          {/* Col 1: Ekosistem Web */}
          <div>
            <h4 className="text-xs font-bold text-stone-900 dark:text-slate-200 uppercase tracking-wider mb-4">
              Platform Web
            </h4>
            <ul className="space-y-2.5 text-xs text-stone-600 dark:text-slate-400">
              <li>
                <a href={CONTACT_CONFIG.APP_URL} target="_blank" rel="noopener noreferrer" className="hover:text-stone-950 dark:hover:text-white flex items-center gap-1">
                  Katalog Acara <ArrowUpRight className="w-3 h-3 text-stone-400 dark:text-slate-500" />
                </a>
              </li>
              <li><a href="#web-platform" className="hover:text-stone-950 dark:hover:text-white">Denah Kursi Interaktif</a></li>
              <li><a href="#alur-tiket" className="hover:text-stone-950 dark:hover:text-white">Tiket Hold Anti-Scalping</a></li>
              <li><a href="#mobile-apps" className="hover:text-stone-950 dark:hover:text-white">Dompet Cashless Wallet</a></li>
              <li><a href="#web-platform" className="hover:text-stone-950 dark:hover:text-white">Verifikasi Izin & KBLI</a></li>
            </ul>
          </div>

          {/* Col 2: Aplikasi Mobile */}
          <div>
            <h4 className="text-xs font-bold text-stone-900 dark:text-slate-200 uppercase tracking-wider mb-4">
              Aplikasi Mobile
            </h4>
            <ul className="space-y-2.5 text-xs text-stone-600 dark:text-slate-400">
              <li><a href="#mobile-apps" className="hover:text-stone-950 dark:hover:text-white">Gate Staff Scanner</a></li>
              <li><a href="#mobile-apps" className="hover:text-stone-950 dark:hover:text-white">Validasi Offline SQLite</a></li>
              <li><a href="#mobile-apps" className="hover:text-stone-950 dark:hover:text-white">Cashier Mobile POS</a></li>
              <li><a href="#mobile-apps" className="hover:text-stone-950 dark:hover:text-white">QR Dinamis Pembeli</a></li>
              <li><a href="#mobile-apps" className="hover:text-stone-950 dark:hover:text-white">Struk Transaksi Digital</a></li>
            </ul>
          </div>

          {/* Col 3: Penyelenggara & Akun */}
          <div>
            <h4 className="text-xs font-bold text-stone-900 dark:text-slate-200 uppercase tracking-wider mb-4">
              Paket Penyelenggara
            </h4>
            <ul className="space-y-2.5 text-xs text-stone-600 dark:text-slate-400">
              <li><a href="#harga" className="hover:text-stone-950 dark:hover:text-white">Paket Basic Organizer</a></li>
              <li><a href="#harga" className="hover:text-stone-950 dark:hover:text-white">Paket Pro Ecosystem</a></li>
              <li><a href="#harga" className="hover:text-stone-950 dark:hover:text-white">Paket Enterprise Festival</a></li>
              <li><a href="#harga" className="hover:text-stone-950 dark:hover:text-white">Diskon Durasi 6 & 12 Bulan</a></li>
              <li>
                <a
                  href={getWhatsAppContactUrl('Halo Admin RamaiKan, saya ingin memesan paket akun Penyelenggara Acara.')}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#EC5B13] font-semibold hover:underline"
                >
                  Pesan Akun via WhatsApp →
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500 dark:text-slate-500">
          <p>© 2026 RamaiKan Technologies. Hak Cipta Dilindungi Undang-Undang.</p>
          <div className="flex items-center gap-6">
            <span>Dirancang untuk Festival & Konser Akbar di Indonesia</span>
            <span className="flex items-center gap-1 text-stone-700 dark:text-slate-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Keamanan Enterprise
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
