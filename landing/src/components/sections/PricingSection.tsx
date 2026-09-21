'use client';

import React, { useState, useEffect } from 'react';
import { ORGANIZER_PLANS, VENDOR_PLANS, PricingPlan, AccountType } from '@/config/pricingPlans';
import { DURATION_OPTIONS, DurationOption, calculatePrice, formatRupiah } from '@/config/durationOptions';
import { Check, Sparkles, ArrowRight, ShieldCheck, Zap, Store, Calendar, Sliders } from 'lucide-react';

interface PricingSectionProps {
  onSelectPlan: (plan: PricingPlan, duration: DurationOption) => void;
  onOpenCustomBuilder?: () => void;
}

interface ApiPlan {
  id?: string;
  code?: string;
  tier?: string;
  name: string;
  tagline?: string;
  monthlyPrice?: number;
  priceMonthly?: number;
  attendeeLimit?: number;
  maxEvents?: number;
  maxPaxPerEvent?: number;
  maxStaff?: number;
  maxGates?: number;
  maxVendors?: number;
  maxVenues?: number;
  boothLimit?: number;
  staffLimit?: number;
  productLimit?: number;
  features?: string[];
}

export default function PricingSection({ onSelectPlan, onOpenCustomBuilder }: PricingSectionProps) {
  const [accountType, setAccountType] = useState<AccountType>('organizer');
  const [selectedDuration, setSelectedDuration] = useState<DurationOption>(DURATION_OPTIONS[1]); // Default 6 bulan
  const [orgPlans, setOrgPlans] = useState<PricingPlan[]>(ORGANIZER_PLANS);
  const [vendorPlans, setVendorPlans] = useState<PricingPlan[]>(VENDOR_PLANS);

  useEffect(() => {
    const fetchApiPlans = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:8080/api/v1';
        const res = await fetch(`${apiUrl}/plans`);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.data) {
          // If returned as object with ORGANIZER / VENDOR arrays
          if (data.data.ORGANIZER && Array.isArray(data.data.ORGANIZER)) {
            const mappedOrg: PricingPlan[] = data.data.ORGANIZER.map((p: ApiPlan) => {
              const tierCode = (p.tier || p.code || p.id || '').toUpperCase();
              let badge = '';
              let isPopular = false;
              let highlightColor = 'from-blue-500/20 to-cyan-500/20';

              if (tierCode.includes('PRO')) {
                badge = 'Paling Populer ⭐';
                isPopular = true;
                highlightColor = 'from-[#EC5B13]/30 to-[#DC2626]/30';
              } else if (tierCode.includes('ENTERPRISE')) {
                badge = 'Skala Stadion & Promotor';
                highlightColor = 'from-purple-500/25 to-pink-500/25';
              } else if (tierCode.includes('BASIC')) {
                badge = 'Pilihan Komunitas';
                highlightColor = 'from-amber-500/20 to-orange-500/20';
              } else {
                badge = 'Mulai Praktis';
                highlightColor = 'from-blue-500/20 to-cyan-500/20';
              }

              return {
                id: tierCode.toLowerCase().replace('organizer_', ''),
                accountType: 'organizer',
                name: p.name,
                tagline: p.tagline || '',
                monthlyBasePrice: p.monthlyPrice || p.priceMonthly || 99999,
                badge,
                isPopular,
                highlightColor,
                capacityLabel: p.attendeeLimit ? `Hingga ${p.attendeeLimit.toLocaleString()} Pengunjung / Event` : (p.tagline || 'Kapasitas Platform'),
                suitableFor: p.tagline || '',
                summaryFeatures: Array.isArray(p.features) && p.features.length > 0 ? p.features : [
                  `${p.maxEvents || 1} Event Aktif`,
                  `${p.maxPaxPerEvent || 100} Tiket / Event`,
                  `${p.maxStaff || 2} Gate Staff App`,
                  'Dynamic Barcode 30s',
                ],
                features: [],
              };
            });
            if (mappedOrg.length > 0) setOrgPlans(mappedOrg);
          }
          if (data.data.VENDOR && Array.isArray(data.data.VENDOR)) {
            const mappedVen: PricingPlan[] = data.data.VENDOR.map((p: ApiPlan) => ({
              id: p.tier?.toLowerCase() || p.id || '',
              accountType: 'vendor',
              name: p.name,
              tagline: p.tagline || '',
              monthlyBasePrice: p.monthlyPrice || p.priceMonthly || 99000,
              badge: p.tier === 'PRO' ? 'Paling Diminati Tenant' : p.tier === 'BASIC' ? 'Mulai Praktis' : 'Skala Food Court',
              isPopular: p.tier === 'PRO',
              highlightColor: p.tier === 'PRO' ? 'from-[#EC5B13]/30 to-[#DC2626]/30' : 'from-amber-500/20 to-emerald-500/20',
              capacityLabel: `${p.boothLimit || 1} Booth • ${p.staffLimit || 2} Kasir • ${p.productLimit || 30} Produk`,
              suitableFor: p.tagline || '',
              summaryFeatures: Array.isArray(p.features) ? p.features : [],
              features: [],
            }));
            if (mappedVen.length > 0) setVendorPlans(mappedVen);
          }
        }
      } catch {
        // Graceful fallback to static definitions
      }
    };
    fetchApiPlans();
  }, []);

  const currentPlans = accountType === 'organizer' ? orgPlans : vendorPlans;

  return (
    <section id="harga" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5 bg-stone-50/70 dark:bg-[#080305]">
      {/* Background Ambient Popcorn Glow */}
      <div className="ambient-glow top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] bg-gradient-to-r from-[#EC5B13]/15 via-[#DC2626]/10 to-transparent rounded-full filter blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5 text-[#EC5B13]" />
            <span>Transparansi Biaya & Berlangganan</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            Investasi Transparan.{' '}
            <span className="text-gradient-coral">
              Pilih Skala Bisnis Anda.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300">
            Dapatkan akses penuh ke platform web, gate scanner mobile, dan kasir POS tanpa komisi tersembunyi.
          </p>
        </div>

        {/* Account Role Selector Tabs (Organizer vs Tenant/Vendor) */}
        <div className="flex justify-center mb-10">
          <div className="inline-flex p-1.5 rounded-2xl bg-stone-200/70 dark:bg-white/5 border border-stone-300/80 dark:border-white/10 backdrop-blur-xl">
            <button
              onClick={() => setAccountType('organizer')}
              className={`flex items-center gap-2.5 px-6 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer ${
                accountType === 'organizer'
                  ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/30 scale-[1.02]'
                  : 'text-stone-700 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Paket Penyelenggara (Organizer)</span>
            </button>
            <button
              onClick={() => setAccountType('vendor')}
              className={`flex items-center gap-2.5 px-6 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer ${
                accountType === 'vendor'
                  ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/30 scale-[1.02]'
                  : 'text-stone-700 dark:text-slate-400 hover:text-stone-950 dark:hover:text-white'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Paket Tenant & Merchant (Vendor)</span>
            </button>
          </div>
        </div>

        {/* Duration Selector Switcher (1 Bulan, 3 Bulan, 6 Bulan, 12 Bulan) */}
        <div className="flex flex-col items-center justify-center mb-16">
          <div className="text-xs font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider mb-3">
            PILIH DURASI AKTIVASI AKUN:
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 backdrop-blur-xl">
            {DURATION_OPTIONS.map((dur) => {
              const isSelected = dur.id === selectedDuration.id;

              return (
                <button
                  key={dur.id}
                  onClick={() => setSelectedDuration(dur)}
                  className={`relative flex items-center gap-2 px-5 py-3 rounded-xl text-xs sm:text-sm font-bold transition-all duration-300 cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/35 scale-[1.03]'
                      : 'text-stone-700 dark:text-slate-300 hover:text-stone-950 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/5'
                  }`}
                >
                  <span>{dur.label}</span>
                  {dur.discountRate > 0 && (
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      isSelected ? 'bg-white text-slate-950' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                    }`}>
                      Hemat {Math.round(dur.discountRate * 100)}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-3 text-xs text-orange-600 dark:text-orange-400 font-medium">
            ✨ {selectedDuration.savingsNote}
          </div>
        </div>

        {/* Pricing Cards Grid (Responsive for 4 Organizer Tiers or 3 Vendor Tiers) */}
        <div className={`grid grid-cols-1 ${currentPlans.length >= 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'lg:grid-cols-3'} gap-6 items-stretch`}>
          {currentPlans.map((plan) => {
            const pricing = calculatePrice(plan.monthlyBasePrice, selectedDuration);

            return (
              <div
                key={plan.id}
                className={`relative rounded-[32px] p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 ${
                  plan.isPopular
                    ? 'bg-gradient-to-b from-orange-50/90 via-white to-white dark:from-[#260C12] dark:to-[#140608] border-2 border-[#EC5B13] shadow-xl shadow-orange-600/10 dark:shadow-[0_20px_60px_rgba(236,91,19,0.3)] scale-[1.02] z-20'
                    : 'glass-panel border border-stone-200/80 dark:border-white/10 hover:border-orange-300 dark:hover:border-white/20'
                }`}
              >
                {/* Popular Badge */}
                {plan.isPopular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-[11px] font-black uppercase tracking-wider shadow-md whitespace-nowrap">
                    {plan.badge}
                  </div>
                )}

                <div>
                  {/* Plan Name & Tagline */}
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-lg font-black text-stone-950 dark:text-white">{plan.name}</h3>
                      <div className="text-xs text-stone-500 dark:text-slate-400 mt-1">{plan.suitableFor}</div>
                    </div>
                    {!plan.isPopular && plan.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-slate-300 shrink-0">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  {/* Pricing Calculation Display */}
                  <div className="mt-5 pt-5 border-t border-stone-200/80 dark:border-white/10">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl sm:text-3xl font-black text-stone-950 dark:text-white">
                        {formatRupiah(pricing.effectiveMonthlyPrice)}
                      </span>
                      <span className="text-xs text-stone-500 dark:text-slate-400 font-semibold">/ bln</span>
                    </div>

                    {/* Total Billing & Savings Indicator */}
                    <div className="mt-2 text-xs text-stone-600 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                      <span>Total: {formatRupiah(pricing.finalTotal)}</span>
                      {pricing.discountAmount > 0 && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-500/15 px-1.5 py-0.5 rounded text-[10px]">
                          Hemat {formatRupiah(pricing.discountAmount)}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-amber-600 dark:text-amber-300 font-semibold">
                      <Zap className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>{plan.capacityLabel}</span>
                    </div>
                  </div>

                  {/* Summary Features List */}
                  <div className="mt-5 pt-5 border-t border-stone-200/80 dark:border-white/10 space-y-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-slate-400">
                      Fitur & Limit Termasuk:
                    </div>
                    <ul className="space-y-2 text-xs text-stone-700 dark:text-slate-300">
                      {plan.summaryFeatures.map((feat, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <div className="w-3.5 h-3.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                            <Check className="w-2.5 h-2.5" />
                          </div>
                          <span className="leading-tight text-[11px]">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Select Plan Button */}
                <div className="mt-6 pt-5 border-t border-stone-200/80 dark:border-white/10">
                  <button
                    onClick={() => onSelectPlan(plan, selectedDuration)}
                    className={`w-full py-3.5 rounded-2xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      plan.isPopular
                        ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-lg shadow-orange-600/35 hover:brightness-110 active:scale-95'
                        : 'bg-stone-100 hover:bg-stone-200/80 text-stone-900 dark:bg-white/10 dark:hover:bg-white/20 dark:text-white border border-stone-200/80 dark:border-white/15 active:scale-95'
                    }`}
                  >
                    <span>Pilih Paket {plan.name}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <div className="text-center mt-2 text-[10px] text-stone-500 dark:text-slate-500">
                    Aktivasi instan via Midtrans Snap (QRIS, VA, Kartu)
                  </div>
                </div>

              </div>
            );
          })}

          {/* 5th Card: BUILD YOUR OWN PLAN (Custom Package) */}
          {accountType === 'organizer' && (
            <div className="relative rounded-[32px] p-6 sm:p-7 flex flex-col justify-between transition-all duration-300 bg-gradient-to-b from-stone-900 to-[#18080C] text-white border-2 border-dashed border-[#EC5B13]/70 shadow-xl hover:border-[#EC5B13] hover:shadow-orange-600/10">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-gradient-to-r from-[#EC5B13] to-amber-500 text-white text-[11px] font-black uppercase tracking-wider shadow-md whitespace-nowrap">
                Kustom Mandiri 🛠️
              </div>

              <div>
                {/* Plan Header */}
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-black text-white">Build Your Own</h3>
                    <div className="text-xs text-orange-200/80 mt-1">Rancang kapasitas sesuai kebutuhan</div>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#EC5B13]/20 text-orange-300 border border-[#EC5B13]/40 shrink-0">
                    Self-Service
                  </span>
                </div>

                {/* Price Display */}
                <div className="mt-5 pt-5 border-t border-white/10">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-black text-gradient-coral">
                      Custom
                    </span>
                    <span className="text-xs text-stone-400 font-semibold">/ kapasitas</span>
                  </div>
                  <div className="mt-2 text-xs text-stone-400">
                    Harga dihitung live sesuai resource & fitur pilihan Anda.
                  </div>
                  <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
                    <Zap className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span>Kategori Event Bebas 100%</span>
                  </div>
                </div>

                {/* Summary Features List */}
                <div className="mt-5 pt-5 border-t border-white/10 space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    Resource yang dapat diatur:
                  </div>
                  <ul className="space-y-2 text-xs text-stone-300">
                    <li className="flex items-start gap-2">
                      <div className="w-3.5 h-3.5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span className="leading-tight text-[11px]">Jumlah Event (1 - 100)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <div className="w-3.5 h-3.5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span className="leading-tight text-[11px]">Tiket / Event (100 - 50.000)</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <div className="w-3.5 h-3.5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span className="leading-tight text-[11px]">Gate Staff, Scanner, & Venue</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <div className="w-3.5 h-3.5 rounded-full bg-orange-500/20 text-orange-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-2.5 h-2.5" />
                      </div>
                      <span className="leading-tight text-[11px]">Fitur Tambahan (Seat Map, Cashless, dll.)</span>
                    </li>
                  </ul>
                </div>
              </div>

              {/* Action Button */}
              <div className="mt-6 pt-5 border-t border-white/10">
                <button
                  type="button"
                  onClick={onOpenCustomBuilder}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] font-bold text-xs sm:text-sm text-white shadow-lg shadow-orange-600/35 hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sliders className="w-4 h-4" />
                  <span>Customize Package</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="text-center mt-2 text-[10px] text-stone-400">
                  Aktivasi instan via Midtrans Snap
                </div>
              </div>
            </div>
          )}

        </div>

        {/* BUILD YOUR OWN PLAN / CUSTOM PACKAGE CARD (Exclusive for Organizers) */}
        {accountType === 'organizer' && (
          <div className="mt-12 relative rounded-[32px] overflow-hidden p-6 sm:p-8 bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-transparent border-2 border-orange-400/80 dark:border-[#EC5B13]/60 backdrop-blur-xl">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="space-y-2 text-center lg:text-left max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EC5B13]/15 text-[#EC5B13] text-[11px] font-black uppercase tracking-wider">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>KAPASITAS KUSTOM FLEKSIBEL</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-black text-stone-950 dark:text-white tracking-tight">
                  Butuh Kapasitas Berbeda? Rancang Paket Anda Sendiri.
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300">
                  Tentukan jumlah event, kuota tiket per event, akun gate staff, scanner gate, hingga fitur spesifik (Seat Map, Waiting Room, Cashless, AI Chatbot). Kategori event tetap <strong>100% Bebas & Tidak Dibatasi</strong>.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onOpenCustomBuilder}
                  className="w-full sm:w-auto px-7 py-4 rounded-2xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] font-bold text-sm text-white shadow-xl shadow-orange-600/35 hover:brightness-110 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Sliders className="w-4 h-4" />
                  <span>Customize Package Sekarang →</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </section>
  );
}
