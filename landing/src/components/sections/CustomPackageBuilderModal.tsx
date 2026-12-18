'use client';

import React, { useState, useMemo } from 'react';
import { DURATION_OPTIONS, DurationOption, formatRupiah } from '@/config/durationOptions';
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
  Sliders,
  Calendar,
  Ticket,
  Users,
  DoorOpen,
  Store,
  MapPin,
  Check,
  Zap,
  Tag,
  Plus,
  Minus,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface CustomPackageBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDuration?: DurationOption;
}

// Unit Rates per month (matching backend source of truth)
const BASE_CUSTOM_MONTHLY = 50000;
const RATE_PER_EVENT = 25000;
const RATE_PER_100_TICKETS = 15000;
const RATE_PER_STAFF = 10000;
const RATE_PER_GATE = 15000;
const RATE_PER_VENDOR = 10000;
const RATE_PER_VENUE = 15000;

interface FeatureItem {
  id: string;
  name: string;
  description: string;
  monthlyPrice: number;
}

const AVAILABLE_FEATURES: FeatureItem[] = [
  {
    id: 'dynamic_barcode',
    name: 'Dynamic Barcode 30s',
    description: 'Anti-screenshot & anti-scalper QR code berganti tiap 30 detik',
    monthlyPrice: 0,
  },
  {
    id: 'seat_map',
    name: 'Seat Map Studio',
    description: 'Desain denah kursi interaktif & penomoran tempat duduk otomatis',
    monthlyPrice: 50000,
  },
  {
    id: 'waiting_room',
    name: 'Waiting Room Queue',
    description: 'Ruang tunggu antrean virtual saat ticket war volume tinggi',
    monthlyPrice: 100000,
  },
  {
    id: 'cashless',
    name: 'Sistem Cashless RamaiKan',
    description: 'Integrasi dompet digital QR & transaksi cashless di arena event',
    monthlyPrice: 50000,
  },
  {
    id: 'analytics',
    name: 'Live Traffic & Sales Analytics',
    description: 'Analitik penjualan real-time, sebaran demografi, & rasio konversi',
    monthlyPrice: 75000,
  },
  {
    id: 'ai_chatbot',
    name: 'AI Chatbot Assistant',
    description: 'Asisten AI 24/7 menjawab pertanyaan pengunjung & informasi tiket',
    monthlyPrice: 75000,
  },
];

export default function CustomPackageBuilderModal({
  isOpen,
  onClose,
  initialDuration = DURATION_OPTIONS[2], // Default 6m
}: CustomPackageBuilderModalProps) {
  // Capacity States
  const [events, setEvents] = useState(7);
  const [ticketsPerEvent, setTicketsPerEvent] = useState(1500);
  const [gateStaff, setGateStaff] = useState(8);
  const [gates, setGates] = useState(4);
  const [vendors, setVendors] = useState(10);
  const [venues, setVenues] = useState(3);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([
    'dynamic_barcode',
    'seat_map',
    'cashless',
  ]);

  // Duration State (resets when modal opens or initialDuration changes)
  const [selectedDuration, setSelectedDuration] = useState<DurationOption>(initialDuration);
  const [prevSyncKey, setPrevSyncKey] = useState(`${isOpen}-${initialDuration.id}`);
  const currentSyncKey = `${isOpen}-${initialDuration.id}`;
  if (currentSyncKey !== prevSyncKey) {
    setPrevSyncKey(currentSyncKey);
    setSelectedDuration(initialDuration);
  }

  // Form States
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

  // Live Pricing Calculation
  const priceBreakdown = useMemo(() => {
    const eventsCost = events * RATE_PER_EVENT;
    const ticketBatches = Math.ceil(ticketsPerEvent / 100);
    const ticketsCost = ticketBatches * RATE_PER_100_TICKETS;
    const staffsCost = gateStaff * RATE_PER_STAFF;
    const gatesCost = gates * RATE_PER_GATE;
    const vendorsCost = vendors * RATE_PER_VENDOR;
    const venuesCost = venues * RATE_PER_VENUE;

    let featuresCost = 0;
    selectedFeatures.forEach((featId) => {
      const feat = AVAILABLE_FEATURES.find((f) => f.id === featId);
      if (feat) {
        featuresCost += feat.monthlyPrice;
      }
    });

    const monthlyPrice =
      BASE_CUSTOM_MONTHLY +
      eventsCost +
      ticketsCost +
      staffsCost +
      gatesCost +
      vendorsCost +
      venuesCost +
      featuresCost;

    const normalTotal = monthlyPrice * selectedDuration.months;
    const discountAmount = Math.round(normalTotal * selectedDuration.discountRate);
    const finalTotal = normalTotal - discountAmount;

    return {
      basePrice: BASE_CUSTOM_MONTHLY,
      eventsCost,
      ticketsCost,
      staffsCost,
      gatesCost,
      vendorsCost,
      venuesCost,
      featuresCost,
      monthlyPrice,
      normalTotal,
      discountAmount,
      finalTotal,
    };
  }, [events, ticketsPerEvent, gateStaff, gates, vendors, venues, selectedFeatures, selectedDuration]);

  if (!isOpen) return null;

  const toggleFeature = (featureId: string) => {
    if (featureId === 'dynamic_barcode') return; // Always included
    setSelectedFeatures((prev) =>
      prev.includes(featureId) ? prev.filter((id) => id !== featureId) : [...prev, featureId]
    );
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

    const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

    try {
      const res = await fetch(`${apiUrl}/subscription/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          type: 'custom',
          package_id: 'ORGANIZER_CUSTOM',
          duration: selectedDuration.months,
          custom_config: {
            event_limit: events,
            ticket_limit_per_event: ticketsPerEvent,
            gate_staff_limit: gateStaff,
            gate_limit: gates,
            vendor_limit: vendors,
            venue_limit: venues,
            features: selectedFeatures,
          },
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
        grossAmount: checkoutData.grossAmount ?? checkoutData.gross_amount ?? priceBreakdown.finalTotal,
        planName: 'Custom Package (Build Your Own Plan)',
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
              particleCount: 100,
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
        onClose: () => {},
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity animate-in fade-in"
      />

      {/* Modal Container */}
      <div className="relative w-full max-w-4xl rounded-[32px] overflow-hidden bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/20 p-6 sm:p-8 shadow-[0_25px_80px_rgba(0,0,0,0.3)] dark:shadow-[0_25px_80px_rgba(0,0,0,0.9)] max-h-[94vh] overflow-y-auto transition-colors">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2.5 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-all cursor-pointer z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {!isSuccess ? (
          <>
            {/* Modal Header */}
            <div className="space-y-2 pr-10">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[10px] font-bold bg-[#EC5B13]/15 text-[#EC5B13] border border-[#EC5B13]/30">
                <Sliders className="w-3.5 h-3.5" />
                <span>BUILD YOUR OWN PLAN • CUSTOM PACKAGE BUILDER</span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-stone-950 dark:text-white tracking-tight">
                Rancang Paket Sesuai Kebutuhan Event Anda
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300">
                Tentukan sendiri kapasitas event, tiket, gate staff, dan fitur tambahan. Harga dihitung secara transparan dan diverifikasi langsung oleh sistem.
              </p>
            </div>

            {/* UNRESTRICTED CATEGORY BANNER (GUARANTEE RULE) */}
            <div className="mt-5 p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 border border-emerald-500/30 flex items-start sm:items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                <Tag className="w-4 h-4" />
              </div>
              <div className="text-xs">
                <div className="font-black text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <span>🎯 KATEGORI EVENT: BEBAS & TIDAK DIBATASI (100% FREE)</span>
                </div>
                <div className="text-emerald-700 dark:text-slate-300 text-[11px] mt-0.5">
                  Anda bebas memilih konser, kuliner, workshop, pameran, olahraga, festival, dan jenis event lainnya <strong>tanpa biaya tambahan</strong> dan <strong>tanpa batas jumlah kategori</strong>.
                </div>
              </div>
            </div>

            {/* Main Builder Grid */}
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Left Column: Resource Steppers & Features */}
              <div className="lg:col-span-7 space-y-6">
                
                {/* 1. Capacity Steppers Section */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black uppercase tracking-wider text-stone-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#EC5B13]" />
                      <span>1. Tentukan Kapasitas Resource</span>
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-slate-400">Dapat disesuaikan</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    
                    {/* Events Stepper */}
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-white">
                          <Calendar className="w-3.5 h-3.5 text-[#EC5B13]" />
                          <span>Jumlah Event</span>
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5">Rp 25.000 / event / bln</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEvents((v) => Math.max(1, v - 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-black text-sm text-stone-950 dark:text-white">{events}</span>
                        <button
                          type="button"
                          onClick={() => setEvents((v) => Math.min(100, v + 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Tickets Stepper */}
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-white">
                          <Ticket className="w-3.5 h-3.5 text-[#EC5B13]" />
                          <span>Tiket / Event</span>
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5">Rp 150 / tiket / bln</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setTicketsPerEvent((v) => Math.max(100, v - 250))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-14 text-center font-black text-xs text-stone-950 dark:text-white">
                          {ticketsPerEvent.toLocaleString()}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTicketsPerEvent((v) => Math.min(50000, v + 250))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Gate Staff Stepper */}
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-white">
                          <Users className="w-3.5 h-3.5 text-[#EC5B13]" />
                          <span>Gate Staff</span>
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5">Rp 10.000 / akun / bln</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setGateStaff((v) => Math.max(1, v - 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-black text-sm text-stone-950 dark:text-white">{gateStaff}</span>
                        <button
                          type="button"
                          onClick={() => setGateStaff((v) => Math.min(100, v + 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Gate Stepper */}
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-white">
                          <DoorOpen className="w-3.5 h-3.5 text-[#EC5B13]" />
                          <span>Gate Masuk</span>
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5">Rp 15.000 / gate / bln</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setGates((v) => Math.max(1, v - 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-black text-sm text-stone-950 dark:text-white">{gates}</span>
                        <button
                          type="button"
                          onClick={() => setGates((v) => Math.min(50, v + 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Vendor Stepper */}
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-white">
                          <Store className="w-3.5 h-3.5 text-[#EC5B13]" />
                          <span>Vendor Slot</span>
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5">Rp 10.000 / vendor / bln</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setVendors((v) => Math.max(0, v - 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-black text-sm text-stone-950 dark:text-white">{vendors}</span>
                        <button
                          type="button"
                          onClick={() => setVendors((v) => Math.min(100, v + 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Venue Stepper */}
                    <div className="p-3.5 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900 dark:text-white">
                          <MapPin className="w-3.5 h-3.5 text-[#EC5B13]" />
                          <span>Venue Slot</span>
                        </div>
                        <div className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5">Rp 15.000 / venue / bln</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setVenues((v) => Math.max(1, v - 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-8 text-center font-black text-sm text-stone-950 dark:text-white">{venues}</span>
                        <button
                          type="button"
                          onClick={() => setVenues((v) => Math.min(50, v + 1))}
                          className="w-7 h-7 rounded-lg bg-stone-200 dark:bg-white/10 hover:bg-stone-300 dark:hover:bg-white/20 flex items-center justify-center text-stone-800 dark:text-white font-bold cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                  </div>
                </div>

                {/* 2. Feature Checkboxes Section */}
                <div className="space-y-3 pt-4 border-t border-stone-200 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-black uppercase tracking-wider text-stone-900 dark:text-white flex items-center gap-2">
                      <Zap className="w-4 h-4 text-amber-500" />
                      <span>2. Fitur Tambahan (Opsional)</span>
                    </h4>
                    <span className="text-[11px] text-stone-500 dark:text-slate-400">Bebas pilih</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {AVAILABLE_FEATURES.map((feat) => {
                      const isSelected = selectedFeatures.includes(feat.id);
                      const isDynamicBarcode = feat.id === 'dynamic_barcode';

                      return (
                        <div
                          key={feat.id}
                          onClick={() => toggleFeature(feat.id)}
                          className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-start gap-2.5 ${
                            isSelected
                              ? 'bg-orange-50/70 dark:bg-[#200B10] border-orange-400/80 dark:border-[#EC5B13]'
                              : 'bg-stone-50/50 dark:bg-white/5 border-stone-200 dark:border-white/10 hover:border-orange-300'
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-md flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                              isSelected
                                ? 'bg-[#EC5B13] text-white'
                                : 'border border-stone-300 dark:border-white/20 bg-white dark:bg-transparent'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-stone-950 dark:text-white leading-tight">
                                {feat.name}
                              </span>
                              <span
                                className={`text-[10px] font-bold shrink-0 ${
                                  isDynamicBarcode ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {isDynamicBarcode ? 'GRATIS' : `+${formatRupiah(feat.monthlyPrice)}/bln`}
                              </span>
                            </div>
                            <p className="text-[10px] text-stone-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                              {feat.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Duration Selector */}
                <div className="space-y-3 pt-4 border-t border-stone-200 dark:border-white/10">
                  <h4 className="text-sm font-black uppercase tracking-wider text-stone-900 dark:text-white flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#EC5B13]" />
                    <span>3. Pilih Durasi Berlangganan</span>
                  </h4>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DURATION_OPTIONS.map((dur) => {
                      const isSelected = dur.id === selectedDuration.id;

                      return (
                        <button
                          key={dur.id}
                          type="button"
                          onClick={() => setSelectedDuration(dur)}
                          className={`p-3 rounded-2xl text-left border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-gradient-to-br from-[#EC5B13] to-[#DC2626] text-white border-transparent shadow-lg shadow-orange-600/30'
                              : 'bg-stone-50 dark:bg-white/5 border-stone-200 dark:border-white/10 hover:bg-stone-100 dark:hover:bg-white/10 text-stone-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="text-xs font-black">{dur.label}</div>
                          <div className={`text-[10px] mt-0.5 font-bold ${isSelected ? 'text-white/90' : 'text-emerald-600 dark:text-emerald-400'}`}>
                            {dur.discountRate > 0 ? `Hemat ${Math.round(dur.discountRate * 100)}%` : 'Harga Normal'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* Right Column: Live Price Summary & Checkout Form */}
              <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                
                {/* Live Estimated Price Summary Card */}
                <div className="p-5 rounded-3xl bg-gradient-to-b from-stone-50 to-white dark:from-[#200B10] dark:to-[#140608] border-2 border-orange-400/80 dark:border-[#EC5B13] shadow-lg shadow-orange-950/10">
                  <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-white/10">
                    <span className="text-xs font-black text-stone-900 dark:text-white uppercase tracking-wider">
                      Ringkasan Konfigurasi
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#EC5B13] text-white">
                      Custom Plan
                    </span>
                  </div>

                  {/* Quota Specs List */}
                  <div className="py-3 text-xs space-y-1.5 border-b border-stone-200 dark:border-white/10 text-stone-700 dark:text-slate-300">
                    <div className="flex justify-between">
                      <span>Event:</span>
                      <span className="font-bold text-stone-950 dark:text-white">{events} Event</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Kapasitas Tiket:</span>
                      <span className="font-bold text-stone-950 dark:text-white">{ticketsPerEvent.toLocaleString()} Tiket / Event</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Gate Staff & Gate:</span>
                      <span className="font-bold text-stone-950 dark:text-white">{gateStaff} Staff • {gates} Gate</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Vendor & Venue:</span>
                      <span className="font-bold text-stone-950 dark:text-white">{vendors} Vendor • {venues} Venue</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Kategori Event:</span>
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">Tidak Dibatasi (Free)</span>
                    </div>
                  </div>

                  {/* Price Calculation Breakdown */}
                  <div className="pt-3 text-xs space-y-1.5 text-stone-600 dark:text-slate-400">
                    <div className="flex justify-between">
                      <span>Harga Bulanan:</span>
                      <span className="font-bold text-stone-900 dark:text-white">{formatRupiah(priceBreakdown.monthlyPrice)} / bln</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Durasi:</span>
                      <span className="font-bold text-stone-900 dark:text-white">{selectedDuration.label}</span>
                    </div>
                    {priceBreakdown.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                        <span>Diskon ({Math.round(selectedDuration.discountRate * 100)}%):</span>
                        <span>- {formatRupiah(priceBreakdown.discountAmount)}</span>
                      </div>
                    )}
                    <div className="pt-2 mt-2 border-t border-stone-200 dark:border-white/10 flex justify-between items-baseline">
                      <span className="text-sm font-black text-stone-950 dark:text-white">Total Pembayaran:</span>
                      <span className="text-2xl font-black text-amber-600 dark:text-amber-400">
                        {formatRupiah(priceBreakdown.finalTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Global Error Notice */}
                {errors.global && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 flex-shrink-0" />
                    <span>{errors.global}</span>
                  </div>
                )}

                {/* Account Form */}
                <form onSubmit={handleCheckout} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#EC5B13]" /> Nama Penanggung Jawab *
                    </label>
                    <input
                      type="text"
                      placeholder="Nama Lengkap"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                        errors.name ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                      }`}
                    />
                    {errors.name && <p className="text-[10px] text-red-500 dark:text-red-400 mt-1">{errors.name}</p>}
                  </div>

                  <div>
                    <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1 flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-[#EC5B13]" /> Nama Organisasi / Perusahaan *
                    </label>
                    <input
                      type="text"
                      placeholder="Contoh: PT Event Nusantara"
                      value={formData.organization}
                      onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                      className={`w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                        errors.organization ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                      }`}
                    />
                    {errors.organization && <p className="text-[10px] text-red-500 dark:text-red-400 mt-1">{errors.organization}</p>}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-[#EC5B13]" /> Email Akun *
                      </label>
                      <input
                        type="email"
                        placeholder="nama@email.com"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        className={`w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                          errors.email ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                        }`}
                      />
                      {errors.email && <p className="text-[10px] text-red-500 dark:text-red-400 mt-1">{errors.email}</p>}
                    </div>

                    <div>
                      <label className="block text-stone-700 dark:text-slate-300 font-bold mb-1 flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-[#EC5B13]" /> Nomor Telepon *
                      </label>
                      <input
                        type="tel"
                        placeholder="08123456789"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className={`w-full px-3.5 py-2.5 rounded-xl bg-stone-50 dark:bg-black/40 border text-stone-900 dark:text-slate-100 placeholder:text-stone-400 dark:placeholder:text-slate-600 focus:outline-none transition-all ${
                          errors.phone ? 'border-red-500 ring-1 ring-red-500' : 'border-stone-300 dark:border-white/10 focus:border-[#EC5B13]'
                        }`}
                      />
                      {errors.phone && <p className="text-[10px] text-red-500 dark:text-red-400 mt-1">{errors.phone}</p>}
                    </div>
                  </div>

                  {/* Payment Guarantee Notice */}
                  <div className="p-3 rounded-xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-[10px] text-stone-600 dark:text-slate-300">
                      Pembayaran resmi via Midtrans Snap. Subscription langsung aktif otomatis tanpa manual approval.
                    </span>
                  </div>

                  {/* Submit Button */}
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
                        <span>Bayar {formatRupiah(priceBreakdown.finalTotal)} Sekarang →</span>
                      </>
                    )}
                  </button>
                </form>

              </div>

            </div>
          </>
        ) : (
          /* Payment Success View */
          <div className="py-8 text-center space-y-6 max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto border-2 border-emerald-500/30">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <span className="px-3.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                PEMBAYARAN DIVERIFIKASI • CUSTOM PLAN ACTIVE
              </span>
              <h3 className="text-2xl sm:text-3xl font-black text-stone-950 dark:text-white tracking-tight">
                Paket Custom Anda Telah Aktif 🎉
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 dark:text-slate-300">
                Kapasitas {events} Event, {ticketsPerEvent.toLocaleString()} Tiket/Event, dan seluruh fitur kustom telah siap digunakan.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-left text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Order ID:</span>
                <span className="font-mono font-bold text-stone-900 dark:text-white">{orderInfo?.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Tipe Paket:</span>
                <span className="font-bold text-stone-900 dark:text-white">Custom Package ({orderInfo?.durationMonths || selectedDuration.months} Bulan)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Total Terbayar:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">{formatRupiah(orderInfo?.grossAmount || priceBreakdown.finalTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500 dark:text-slate-400">Kategori Event:</span>
                <span className="font-bold text-[#EC5B13]">Bebas / Tanpa Batas (100% Free)</span>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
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
