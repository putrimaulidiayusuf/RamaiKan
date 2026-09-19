'use client';

import React, { useState } from 'react';
import { PricingPlan } from '@/config/pricingPlans';
import { DurationOption, calculatePrice, formatRupiah } from '@/config/durationOptions';
import { OrderRequestPayload } from '@/config/contactConfig';
import { X, Sparkles, Send, AlertCircle, Building2, User, Mail, Phone, MessageSquare } from 'lucide-react';
import confetti from 'canvas-confetti';

interface OrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPlan: PricingPlan;
  selectedDuration: DurationOption;
  onSuccess: (order: OrderRequestPayload) => void;
}

export default function OrderModal({
  isOpen,
  onClose,
  selectedPlan,
  selectedDuration,
  onSuccess,
}: OrderModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    whatsapp: '',
    organization: '',
    message: '',
  });

  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const pricing = calculatePrice(selectedPlan.monthlyBasePrice, selectedDuration);

  const validate = () => {
    const errs: { [key: string]: string } = {};

    if (!formData.name.trim()) {
      errs.name = 'Nama lengkap wajib diisi.';
    }

    if (!formData.email.trim()) {
      errs.email = 'Alamat email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errs.email = 'Format alamat email tidak valid.';
    }

    if (!formData.whatsapp.trim()) {
      errs.whatsapp = 'Nomor WhatsApp aktif wajib diisi.';
    } else if (!/^[0-9+-\s]{8,20}$/.test(formData.whatsapp)) {
      errs.whatsapp = 'Format nomor WhatsApp tidak valid.';
    }

    if (!formData.organization.trim()) {
      errs.organization = 'Nama organisasi / perusahaan event wajib diisi.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);

    const payload: OrderRequestPayload = {
      name: formData.name.trim(),
      email: formData.email.trim(),
      whatsapp: formData.whatsapp.trim(),
      organization: formData.organization.trim(),
      planId: selectedPlan.id,
      planName: selectedPlan.name,
      durationMonths: selectedDuration.months,
      durationLabel: selectedDuration.label,
      totalPriceFormatted: formatRupiah(pricing.finalTotal),
      message: formData.message.trim(),
    };

    try {
      const res = await fetch('/api/order-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error('Gagal mengirimkan formulir pemesanan.');
      }

      // Trigger Confetti Celebration
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch (err) {
        // ignore if confetti blocked
      }

      onSuccess(payload);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Terjadi kendala koneksi.';
      setErrors({ global: errorMsg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/70 dark:bg-black/80 backdrop-blur-md transition-opacity animate-in fade-in"
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-xl rounded-[32px] overflow-hidden bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/20 p-6 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.3)] dark:shadow-[0_25px_80px_rgba(0,0,0,0.9)] max-h-[92vh] overflow-y-auto transition-colors">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-all"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="space-y-2 pr-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-[#EC5B13]/15 text-[#EC5B13] border border-[#EC5B13]/30">
            <Sparkles className="w-3 h-3" /> FORMULIR PEMESANAN AKUN PENYELENGGARA
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-stone-950 dark:text-white tracking-tight">
            Konfirmasi Pesanan Akun RamaiKan
          </h3>
          <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300">
            Isi data Anda untuk pengajuan akun resmi. Setelah pengiriman, Anda akan diarahkan ke WhatsApp kami untuk instruksi aktivasi instan.
          </p>
        </div>

        {/* Selected Plan Summary Banner */}
        <div className="mt-5 p-4 rounded-2xl bg-gradient-to-r from-orange-50/90 to-amber-50/90 dark:from-[#200B10] dark:to-[#120508] border border-orange-300/80 dark:border-[#EC5B13]/40 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase font-bold text-stone-600 dark:text-slate-400">Paket Terpilih</div>
            <div className="text-base font-black text-stone-950 dark:text-white">{selectedPlan.name}</div>
            <div className="text-xs text-orange-600 dark:text-orange-400 font-semibold mt-0.5">
              Durasi {selectedDuration.label}
              {selectedDuration.discountRate > 0 && ` (Hemat ${Math.round(selectedDuration.discountRate * 100)}%)`}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase font-bold text-stone-600 dark:text-slate-400">Total Investasi</div>
            <div className="text-lg font-black text-amber-600 dark:text-amber-400">{formatRupiah(pricing.finalTotal)}</div>
          </div>
        </div>

        {/* Global Error Notice */}
        {errors.global && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errors.global}</span>
          </div>
        )}

        {/* Order Form */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
          
          {/* Name Field */}
          <div>
            <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-[#EC5B13]" /> Nama Lengkap Penanggung Jawab *
            </label>
            <input
              type="text"
              placeholder="Contoh: Putri Maulidia Yusuf"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={`w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                errors.name ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
              }`}
            />
            {errors.name && <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">{errors.name}</p>}
          </div>

          {/* Organization Field */}
          <div>
            <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-[#EC5B13]" /> Nama Perusahaan / Event Organizer / Komunitas *
            </label>
            <input
              type="text"
              placeholder="Contoh: PT Kreasi Nusantara Event / Komunitas Musik"
              value={formData.organization}
              onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
              className={`w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                errors.organization ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
              }`}
            />
            {errors.organization && <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">{errors.organization}</p>}
          </div>

          {/* Email & WhatsApp Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
                <Mail className="w-3.5 h-3.5 text-[#EC5B13]" /> Alamat Email Resmi *
              </label>
              <input
                type="email"
                placeholder="nama@organisasi.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={`w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                  errors.email ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                }`}
              />
              {errors.email && <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">{errors.email}</p>}
            </div>

            <div>
              <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#EC5B13]" /> Nomor WhatsApp Aktif *
              </label>
              <input
                type="tel"
                placeholder="081234567890"
                value={formData.whatsapp}
                onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                className={`w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                  errors.whatsapp ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                }`}
              />
              {errors.whatsapp && <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">{errors.whatsapp}</p>}
            </div>
          </div>

          {/* Message / Event Details Field */}
          <div>
            <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-stone-400" /> Rencana Acara / Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={2}
              placeholder="Contoh: Konser musik 3.000 penonton pada bulan depan, membutuhkan 3 gate scanner..."
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              className="w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-black/40 border border-stone-300 dark:border-white/10 text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-[#EC5B13] transition-all resize-none"
            />
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] font-bold text-sm text-white shadow-xl shadow-orange-600/35 hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Memproses Permintaan...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Kirim Permintaan & Lanjut ke WhatsApp →</span>
                </>
              )}
            </button>
            <p className="text-center text-[10px] text-stone-500 dark:text-slate-500 mt-2">
              🔒 Data Anda terlindungi dan hanya digunakan untuk verifikasi akun RamaiKan.
            </p>
          </div>

        </form>

      </div>
    </div>
  );
}
