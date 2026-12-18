'use client';

import React, { useState } from 'react';
import { PricingPlan } from '@/config/pricingPlans';
import { DurationOption, calculatePrice, formatRupiah } from '@/config/durationOptions';
import { openMidtransSnap } from '@/utils/midtrans';
import {
  X,
  Sparkles,
  ShieldCheck,
  Building2,
  User,
  Mail,
  Phone,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  CreditCard,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface SubscriptionCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPlan: PricingPlan;
  selectedDuration: DurationOption;
}

export default function SubscriptionCheckoutModal({
  isOpen,
  onClose,
  selectedPlan,
  selectedDuration,
}: SubscriptionCheckoutModalProps) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    organization: '',
  });

  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [orderInfo, setOrderInfo] = useState<{
    orderId: string;
    grossAmount: number;
    planName: string;
    durationMonths: number;
  } | null>(null);

  if (!isOpen) return null;

  const pricing = calculatePrice(selectedPlan.monthlyBasePrice, selectedDuration);

  // Map frontend plan id to canonical backend plan code
  const getBackendPlanCode = (planId: string, accountType: string) => {
    const cleanId = planId.toLowerCase();
    if (accountType === 'vendor') {
      if (cleanId.includes('enterprise')) return 'VENDOR_ENTERPRISE';
      if (cleanId.includes('pro')) return 'VENDOR_PRO';
      return 'VENDOR_BASIC';
    }
    if (cleanId.includes('enterprise')) return 'ORGANIZER_ENTERPRISE';
    if (cleanId.includes('pro')) return 'ORGANIZER_PRO';
    if (cleanId.includes('basic')) return 'ORGANIZER_BASIC';
    return 'ORGANIZER_JELATA';
  };

  const validate = () => {
    const errs: { [key: string]: string } = {};

    if (!formData.name.trim()) {
      errs.name = 'Nama lengkap penanggung jawab wajib diisi.';
    }

    if (!formData.email.trim()) {
      errs.email = 'Alamat email wajib diisi.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errs.email = 'Format alamat email tidak valid.';
    }

    if (!formData.phone.trim()) {
      errs.phone = 'Nomor telepon / WhatsApp wajib diisi.';
    } else if (!/^[0-9+-\s]{8,20}$/.test(formData.phone)) {
      errs.phone = 'Format nomor telepon tidak valid.';
    }

    if (!formData.organization.trim()) {
      errs.organization = 'Nama organisasi / perusahaan event wajib diisi.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsProcessing(true);
    setErrors({});

    const planCode = getBackendPlanCode(selectedPlan.id, selectedPlan.accountType);
    const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

    try {
      const res = await fetch(`${apiUrl}/subscription/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          package_id: planCode,
          duration: selectedDuration.months,
          email: formData.email.trim(),
          name: formData.name.trim(),
          phone: formData.phone.trim(),
          organization: formData.organization.trim(),
        }),
      });

      const data = await res.json();
      const checkoutData = data?.data;
      const snapToken = checkoutData?.snapToken || checkoutData?.snap_token;
      const orderId = checkoutData?.orderId || checkoutData?.order_id;
      const redirectUrl = checkoutData?.redirectUrl || checkoutData?.redirect_url;

      if (!res.ok || !snapToken || !orderId) {
        throw new Error(data?.error?.message || data?.message || 'Gagal membuat sesi pembayaran Midtrans.');
      }

      setOrderInfo({
        orderId,
        grossAmount: checkoutData.grossAmount ?? checkoutData.gross_amount ?? pricing.finalTotal,
        planName: checkoutData.planName || checkoutData.plan_name || selectedPlan.name,
        durationMonths: checkoutData.durationMonths ?? checkoutData.duration_months ?? selectedDuration.months,
      });

      const syncOrder = async () => {
        try {
          await fetch(`${apiUrl}/subscription/checkout/${encodeURIComponent(orderId)}/sync`, {
            method: 'POST',
          });
        } catch {}
      };

      // Launch Midtrans Snap Popup
      const snapOpened = await openMidtransSnap(snapToken, {
        onSuccess: async () => {
          await syncOrder();
          try {
            confetti({
              particleCount: 90,
              spread: 80,
              origin: { y: 0.6 },
            });
          } catch {}
          setIsSuccess(true);
        },
        onPending: async () => {
          await syncOrder();
          try {
            confetti({
              particleCount: 50,
              spread: 60,
              origin: { y: 0.6 },
            });
          } catch {}
          setIsSuccess(true);
        },
        onError: () => {
          setErrors({ global: 'Pembayaran gagal diproses oleh gateway Midtrans. Silakan coba metode pembayaran lain.' });
        },
        onClose: () => {
          // Snap closed by user
        },
      });

      if (!snapOpened && redirectUrl) {
        window.location.assign(redirectUrl);
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Terjadi kendala koneksi ke server pembayaran.';
      setErrors({ global: errorMsg });
    } finally {
      setIsProcessing(false);
    }
  };

  const portalUrl =
    process.env.NEXT_PUBLIC_PORTAL_URL ||
    (process.env.NEXT_PUBLIC_APP_URL ? `${process.env.NEXT_PUBLIC_APP_URL}/login` : 'http://localhost:5173/login');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/75 backdrop-blur-md transition-opacity animate-in fade-in"
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-xl rounded-[32px] overflow-hidden bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/20 p-6 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.3)] dark:shadow-[0_25px_80px_rgba(0,0,0,0.9)] max-h-[92vh] overflow-y-auto transition-colors">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-all cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {!isSuccess ? (
          <>
            {/* Modal Header */}
            <div className="space-y-2 pr-8">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold bg-[#EC5B13]/15 text-[#EC5B13] border border-[#EC5B13]/30">
                <Sparkles className="w-3.5 h-3.5" />
                <span>SELF-SERVICE SUBSCRIPTION CHECKOUT</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-stone-950 dark:text-white tracking-tight">
                Aktivasi Paket {selectedPlan.name}
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300">
                Lengkapi rincian akun Anda dan lakukan pembayaran langsung melalui Midtrans Snap. Subscription aktif secara instan.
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
                <div className="text-[10px] uppercase font-bold text-stone-600 dark:text-slate-400">Total Tagihan</div>
                <div className="text-xl font-black text-amber-600 dark:text-amber-400">{formatRupiah(pricing.finalTotal)}</div>
                {pricing.discountAmount > 0 && (
                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                    Hemat {formatRupiah(pricing.discountAmount)}
                  </div>
                )}
              </div>
            </div>

            {/* Global Error Notice */}
            {errors.global && (
              <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{errors.global}</span>
              </div>
            )}

            {/* Checkout Form */}
            <form onSubmit={handleCheckout} className="mt-6 space-y-4 text-xs">
              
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
                  <Building2 className="w-3.5 h-3.5 text-[#EC5B13]" /> Nama Perusahaan / Event Organizer *
                </label>
                <input
                  type="text"
                  placeholder="Contoh: PT Kreasi Nusantara Event"
                  value={formData.organization}
                  onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                  className={`w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                    errors.organization ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                  }`}
                />
                {errors.organization && <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">{errors.organization}</p>}
              </div>

              {/* Email & Phone Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1.5 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#EC5B13]" /> Email Akun *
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
                    <Phone className="w-3.5 h-3.5 text-[#EC5B13]" /> Nomor Telepon / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    placeholder="081234567890"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className={`w-full px-4 py-3 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                      errors.phone ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                    }`}
                  />
                  {errors.phone && <p className="text-[11px] text-red-500 dark:text-red-400 mt-1">{errors.phone}</p>}
                </div>
              </div>

              {/* Secure Payment Assurance */}
              <div className="p-3 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="text-[11px] text-stone-600 dark:text-slate-300">
                  <strong className="text-stone-900 dark:text-white">Pembayaran Aman via Midtrans Snap:</strong> QRIS, Virtual Account (BCA, Mandiri, BNI, BRI), Kartu Kredit, & E-Wallet.
                </div>
              </div>

              {/* Submit & Pay Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] font-bold text-sm text-white shadow-xl shadow-orange-600/35 hover:brightness-110 active:scale-95 disabled:opacity-50 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isProcessing ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Mempersiapkan Gateway Midtrans...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4" />
                      <span>Bayar {formatRupiah(pricing.finalTotal)} Sekarang →</span>
                    </>
                  )}
                </button>
                <p className="text-center text-[10px] text-stone-500 dark:text-slate-500 mt-2">
                  🔒 Setelah pembayaran berhasil diverifikasi, paket langganan langsung aktif secara otomatis.
                </p>
              </div>

            </form>
          </>
        ) : (
          /* Payment Success View */
          <div className="py-6 text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border-2 border-emerald-500/30">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                PEMBAYARAN DIVERIFIKASI • SUBSCRIPTION ACTIVE
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-stone-950 dark:text-white tracking-tight">
                Selamat! Akun Anda Telah Aktif 🎉
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300 max-w-md mx-auto">
                Paket <strong>{orderInfo?.planName || selectedPlan.name}</strong> ({orderInfo?.durationMonths || selectedDuration.months} Bulan) telah aktif. Anda dapat langsung login dan membuat event tanpa batasan kategori.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-left text-xs space-y-2 max-w-md mx-auto">
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Order ID:</span>
                <span className="font-mono font-bold text-stone-900 dark:text-white">{orderInfo?.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Paket:</span>
                <span className="font-bold text-stone-900 dark:text-white">{orderInfo?.planName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Total Terbayar:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatRupiah(orderInfo?.grossAmount || pricing.finalTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Kategori Event:</span>
                <span className="font-bold text-[#EC5B13]">Bebas / Tanpa Batas (100% Free)</span>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2 max-w-md mx-auto">
              <a
                href={portalUrl}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] font-bold text-sm text-white shadow-xl shadow-orange-600/35 hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2"
              >
                <span>Masuk ke Dashboard Penyelenggara</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                onClick={onClose}
                className="py-2.5 text-xs text-stone-500 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white font-medium cursor-pointer"
              >
                Tutup Jendela Ini
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
