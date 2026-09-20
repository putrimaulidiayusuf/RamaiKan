'use client';

import React from 'react';
import { OrderRequestPayload, generateWhatsAppOrderUrl } from '@/config/contactConfig';
import { CheckCircle2, MessageCircle, ArrowRight, ShieldCheck, Sparkles, X } from 'lucide-react';

interface OrderSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: OrderRequestPayload | null;
}

export default function OrderSuccessModal({
  isOpen,
  onClose,
  order,
}: OrderSuccessModalProps) {
  if (!isOpen || !order) return null;

  const whatsappUrl = generateWhatsAppOrderUrl(order);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/75 dark:bg-black/85 backdrop-blur-2xl animate-in fade-in duration-200">
      
      {/* Modal Card */}
      <div className="relative w-full max-w-lg rounded-[36px] overflow-hidden bg-white dark:bg-[#140608] border border-emerald-500/40 p-7 sm:p-9 text-center shadow-[0_30px_90px_rgba(0,0,0,0.35)] dark:shadow-[0_30px_90px_rgba(0,0,0,0.95)] transition-colors">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Ambient Top Glow */}
        <div className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-64 bg-emerald-500/25 rounded-full filter blur-3xl pointer-events-none" />

        {/* Success Checkmark Animated Icon */}
        <div className="relative w-20 h-20 mx-auto rounded-full bg-emerald-500/15 border-2 border-emerald-500/40 flex items-center justify-center text-emerald-500 dark:text-emerald-400 shadow-[0_0_40px_rgba(16,185,129,0.35)] animate-bounce" style={{ animationDuration: '2.5s' }}>
          <CheckCircle2 className="w-11 h-11" />
        </div>

        {/* Success Headings */}
        <div className="mt-6 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black tracking-widest uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
            <Sparkles className="w-3 h-3" /> PERMINTAAN DITERIMA RESMI
          </div>
          <h3 className="text-2xl sm:text-3xl font-black text-stone-950 dark:text-white tracking-tight">
            Langkah Terakhir Anda
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
            Data pesanan Anda telah tercatat di sistem kami. Mohon lanjutkan konfirmasi via WhatsApp resmi untuk mengaktifkan akun Anda.
          </p>
        </div>

        {/* Order Details Mini Receipt Card */}
        <div className="mt-6 p-4 rounded-2xl bg-stone-100/90 dark:bg-black/50 border border-stone-200 dark:border-white/10 text-left text-xs space-y-2">
          <div className="flex justify-between items-center pb-2 border-b border-stone-200 dark:border-white/10">
            <span className="text-stone-500 dark:text-slate-400 font-semibold">Paket Akun:</span>
            <span className="font-extrabold text-stone-900 dark:text-white">{order.planName}</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b border-stone-200 dark:border-white/10">
            <span className="text-stone-500 dark:text-slate-400 font-semibold">Durasi Langganan:</span>
            <span className="font-bold text-orange-600 dark:text-orange-400">{order.durationLabel}</span>
          </div>
          <div className="flex justify-between items-center pb-2 border-b border-stone-200 dark:border-white/10">
            <span className="text-stone-500 dark:text-slate-400 font-semibold">Nama / Organisasi:</span>
            <span className="font-medium text-stone-800 dark:text-slate-200 truncate max-w-[200px]">{order.organization}</span>
          </div>
          <div className="flex justify-between items-center pt-1">
            <span className="text-stone-500 dark:text-slate-400 font-semibold">Estimasi Total:</span>
            <span className="text-base font-black text-amber-600 dark:text-amber-400">{order.totalPriceFormatted}</span>
          </div>
        </div>

        {/* Mandatory WhatsApp Notification Banner */}
        <div className="mt-5 p-3.5 rounded-2xl bg-emerald-50 dark:bg-gradient-to-r dark:from-emerald-950/70 dark:to-teal-950/70 border border-emerald-300 dark:border-emerald-500/40 text-[11px] text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5 text-left">
          <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
          <span>
            <strong>Wajib Konfirmasi:</strong> Klik tombol di bawah ini untuk membuka WhatsApp dengan draf pesan otomatis. Tim aktivasi kami siap membantu dalam hitungan menit.
          </span>
        </div>

        {/* WhatsApp Primary Action Button */}
        <div className="mt-6">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-4 px-6 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-slate-950 font-black text-sm shadow-[0_10px_35px_rgba(37,211,102,0.35)] hover:shadow-[0_15px_45px_rgba(37,211,102,0.5)] transition-all flex items-center justify-center gap-2.5 active:scale-95"
          >
            <MessageCircle className="w-5 h-5 fill-slate-950" />
            <span>Lanjutkan ke WhatsApp Sekarang →</span>
          </a>

          <button
            onClick={onClose}
            className="mt-3 text-xs text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-colors"
          >
            Kembali ke Landing Page
          </button>
        </div>

      </div>
    </div>
  );
}
