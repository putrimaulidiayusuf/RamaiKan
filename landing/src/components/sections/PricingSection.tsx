'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { openMidtransSnap } from '@/utils/midtrans';
import { formatRupiah } from '@/config/durationOptions';
import {
  Sparkles,
  ShieldCheck,
  Building2,
  User,
  Mail,
  Phone,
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
  Layers,
  BarChart3,
  Bot,
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface EventCategoryItem {
  id: string;
  name: string;
  icon: string;
  description: string;
}

interface DynamicPricingConfig {
  baseMonthlyPrice: number;
  ratePerEvent: number;
  ratePerTicketBatch: number;
  ticketBatchSize: number;
  ratePerStaff: number;
  ratePerGate: number;
  ratePerVendor: number;
  ratePerVenue: number;
  rateSeatMap: number;
  rateWaitingRoom: number;
  rateCashless: number;
  rateAnalytics: number;
  rateAIChatbot: number;
  minEvents: number;
  maxEvents: number;
  stepEvents: number;
  minTickets: number;
  maxTickets: number;
  stepTickets: number;
  minStaff: number;
  maxStaff: number;
  stepStaff: number;
  minGates: number;
  maxGates: number;
  stepGates: number;
  minVendors: number;
  maxVendors: number;
  stepVendors: number;
  minVenues: number;
  maxVenues: number;
  stepVenues: number;
  discount3Months: number;
  discount6Months: number;
  discount12Months: number;
}

const DEFAULT_CONFIG: DynamicPricingConfig = {
  baseMonthlyPrice: 50000,
  ratePerEvent: 25000,
  ratePerTicketBatch: 15000,
  ticketBatchSize: 100,
  ratePerStaff: 10000,
  ratePerGate: 15000,
  ratePerVendor: 10000,
  ratePerVenue: 15000,
  rateSeatMap: 50000,
  rateWaitingRoom: 100000,
  rateCashless: 50000,
  rateAnalytics: 75000,
  rateAIChatbot: 75000,
  minEvents: 1,
  maxEvents: 100,
  stepEvents: 1,
  minTickets: 100,
  maxTickets: 50000,
  stepTickets: 100,
  minStaff: 1,
  maxStaff: 100,
  stepStaff: 1,
  minGates: 1,
  maxGates: 50,
  stepGates: 1,
  minVendors: 0,
  maxVendors: 100,
  stepVendors: 1,
  minVenues: 1,
  maxVenues: 50,
  stepVenues: 1,
  discount3Months: 0.05,
  discount6Months: 0.15,
  discount12Months: 0.30,
};

const DEFAULT_CATEGORIES: EventCategoryItem[] = [
  { id: 'CONCERT', name: 'Konser & Musik', icon: '🎵', description: 'Live performance, festival musik & showcase' },
  { id: 'CULINARY', name: 'Kuliner & F&B (Bazaar)', icon: '🍔', description: 'Food festival, bazaar kuliner & pasar malam' },
  { id: 'WORKSHOP', name: 'Workshop & Seminar', icon: '🎓', description: 'Pelatihan praktis & sharing session' },
  { id: 'EXHIBITION', name: 'Pameran & Ekspo', icon: '🏛️', description: 'Art expo & pameran kriya/otomotif' },
  { id: 'SPORTS', name: 'Olahraga & Turnamen', icon: '🏆', description: 'Kompetisi atletik, e-sports & marathon' },
  { id: 'FESTIVAL', name: 'Festival & Karnaval', icon: '🎪', description: 'Parade budaya & perayaan tahunan' },
];

export default function PricingSection() {
  const [config, setConfig] = useState<DynamicPricingConfig>(DEFAULT_CONFIG);
  const [categories, setCategories] = useState<EventCategoryItem[]>(DEFAULT_CATEGORIES);

  // Capacity Steppers
  const [events, setEvents] = useState(7);
  const [ticketsPerEvent, setTicketsPerEvent] = useState(1500);
  const [gateStaff, setGateStaff] = useState(8);
  const [gates, setGates] = useState(4);
  const [vendors, setVendors] = useState(10);
  const [venues, setVenues] = useState(3);

  // Add-on Features
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([
    'dynamic_barcode',
    'seat_map',
    'cashless',
  ]);

  // Duration: 1, 3, 6, 12 months
  const [durationMonths, setDurationMonths] = useState<1 | 3 | 6 | 12>(6);

  // Checkout Form
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    organization: '',
  });
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'SETTLED' | 'PENDING' | null>(null);
  const [orderInfo, setOrderInfo] = useState<{
    orderId: string;
    grossAmount: number;
    planName: string;
    durationMonths: number;
    redirectUrl?: string;
  } | null>(null);

  const getApiUrl = useCallback(
    () =>
      process.env.NEXT_PUBLIC_API_BASE_URL ||
      process.env.NEXT_PUBLIC_API_URL ||
      'http://localhost:8080/api/v1',
    []
  );

  const syncSubscriptionOrder = useCallback(
    async (orderId: string) => {
      try {
        const apiUrl = getApiUrl();
        const res = await fetch(`${apiUrl}/subscription/checkout/${encodeURIComponent(orderId)}/sync`, {
          method: 'POST',
        });
        if (!res.ok) return null;
        const json = await res.json();
        return json?.data || null;
      } catch {
        return null;
      }
    },
    [getApiUrl]
  );

  // Auto-sync if redirected back from Midtrans Snap redirect flow
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const orderIdParam = params.get('subscription_order_id') || params.get('order_id');
    if (orderIdParam && orderIdParam.startsWith('SUB-')) {
      syncSubscriptionOrder(orderIdParam).then((data) => {
        const payment = data?.payment;
        if (!payment) return;
        setOrderInfo({
          orderId: payment.orderId || orderIdParam,
          grossAmount: payment.amount || 0,
          planName: payment.planName || 'Custom Package',
          durationMonths: payment.durationMonths || 1,
          redirectUrl: payment.redirectUrl,
        });
        if (payment.status === 'SETTLED') {
          setPaymentStatus('SETTLED');
          setIsSuccess(true);
          try {
            confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
          } catch {}
        } else if (payment.status === 'PENDING') {
          setPaymentStatus('PENDING');
          setIsSuccess(true);
        }
      });
    }
  }, [syncSubscriptionOrder]);

  // Fetch dynamic rates & categories from backend
  useEffect(() => {
    const fetchPricingConfig = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
        const res = await fetch(`${apiUrl}/subscription/pricing-config`);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.data?.config) {
          setConfig((prev) => ({ ...prev, ...data.data.config }));
        }
        if (Array.isArray(data?.data?.categories) && data.data.categories.length > 0) {
          setCategories(data.data.categories);
        }
      } catch {
        // Fallback to initial defaults seamlessly
      }
    };
    fetchPricingConfig();
  }, []);

  // Features list derived from dynamic rates
  const featureList = useMemo(() => [
    {
      id: 'dynamic_barcode',
      name: 'Dynamic Barcode 30s',
      description: 'Anti-screenshot & anti-scalper QR code berganti tiap 30 detik',
      price: 0,
      icon: Zap,
    },
    {
      id: 'seat_map',
      name: 'Seat Map Studio',
      description: 'Desain denah kursi interaktif & penomoran tempat duduk otomatis',
      price: config.rateSeatMap,
      icon: Layers,
    },
    {
      id: 'waiting_room',
      name: 'Waiting Room Queue',
      description: 'Ruang tunggu antrean virtual saat ticket war volume tinggi',
      price: config.rateWaitingRoom,
      icon: Sparkles,
    },
    {
      id: 'cashless',
      name: 'Sistem Cashless RamaiKan',
      description: 'Integrasi dompet digital QR & transaksi cashless di arena event',
      price: config.rateCashless,
      icon: CreditCard,
    },
    {
      id: 'analytics',
      name: 'Live Traffic & Sales Analytics',
      description: 'Analitik penjualan real-time, sebaran demografi, & rasio konversi',
      price: config.rateAnalytics,
      icon: BarChart3,
    },
    {
      id: 'ai_chatbot',
      name: 'AI Chatbot Assistant',
      description: 'Asisten AI 24/7 menjawab pertanyaan pengunjung & informasi tiket',
      price: config.rateAIChatbot,
      icon: Bot,
    },
  ], [config]);

  // Pricing Breakdown Calculation
  const breakdown = useMemo(() => {
    const basePrice = config.baseMonthlyPrice;
    const eventsCost = events * config.ratePerEvent;
    const batchSize = config.ticketBatchSize || 100;
    const ticketBatches = Math.ceil(ticketsPerEvent / batchSize);
    const ticketsCost = ticketBatches * config.ratePerTicketBatch;
    const staffsCost = gateStaff * config.ratePerStaff;
    const gatesCost = gates * config.ratePerGate;
    const vendorsCost = vendors * config.ratePerVendor;
    const venuesCost = venues * config.ratePerVenue;

    let featuresCost = 0;
    selectedFeatures.forEach((featId) => {
      const feat = featureList.find((f) => f.id === featId);
      if (feat) featuresCost += feat.price;
    });

    const monthlyTotal = basePrice + eventsCost + ticketsCost + staffsCost + gatesCost + vendorsCost + venuesCost + featuresCost;

    let discountRate = 0;
    if (durationMonths === 3) discountRate = config.discount3Months;
    else if (durationMonths === 6) discountRate = config.discount6Months;
    else if (durationMonths === 12) discountRate = config.discount12Months;

    const normalTotal = monthlyTotal * durationMonths;
    const discountAmount = Math.round(normalTotal * discountRate);
    const finalTotal = normalTotal - discountAmount;

    return {
      basePrice,
      eventsCost,
      ticketsCost,
      staffsCost,
      gatesCost,
      vendorsCost,
      venuesCost,
      featuresCost,
      monthlyTotal,
      durationMonths,
      discountRate,
      discountAmount,
      finalTotal,
    };
  }, [events, ticketsPerEvent, gateStaff, gates, vendors, venues, selectedFeatures, durationMonths, config, featureList]);

  const toggleFeature = (id: string) => {
    if (id === 'dynamic_barcode') return; // Always included free
    setSelectedFeatures((prev) =>
      prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]
    );
  };

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};
    if (!formData.name.trim()) newErrors.name = 'Nama lengkap wajib diisi';
    if (!formData.email.trim()) {
      newErrors.email = 'Email wajib diisi';
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Format email tidak valid';
    }
    if (!formData.phone.trim()) {
      newErrors.phone = 'Nomor WhatsApp wajib diisi';
    } else if (formData.phone.length < 9) {
      newErrors.phone = 'Nomor WhatsApp minimal 9 digit';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsProcessing(true);
    setErrors({});
    try {
      const apiUrl = getApiUrl();

      const payload = {
        type: 'custom',
        package_id: 'ORGANIZER_CUSTOM',
        duration: durationMonths,
        custom_config: {
          event_limit: events,
          ticket_limit_per_event: ticketsPerEvent,
          gate_staff_limit: gateStaff,
          gate_limit: gates,
          vendor_limit: vendors,
          venue_limit: venues,
          features: selectedFeatures,
        },
        name: formData.name.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        organization: formData.organization.trim() || 'Organizer RamaiKan',
      };

      const res = await fetch(`${apiUrl}/subscription/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || 'Gagal memproses transaksi paket custom');
      }

      const checkoutData = json.data || {};
      const snapToken = checkoutData.snapToken || checkoutData.snap_token;
      const orderId = checkoutData.orderId || checkoutData.order_id;
      const grossAmount = checkoutData.grossAmount ?? checkoutData.gross_amount ?? breakdown.finalTotal;
      const redirectUrl = checkoutData.redirectUrl || checkoutData.redirect_url;

      if (!snapToken || !orderId) {
        throw new Error('Token pembayaran Midtrans Snap tidak ditemukan.');
      }

      setOrderInfo({
        orderId,
        grossAmount,
        planName: `Custom Plan (${events} Event, ${ticketsPerEvent.toLocaleString()} Tiket)`,
        durationMonths,
        redirectUrl,
      });

      const snapOpened = await openMidtransSnap(snapToken, {
        onSuccess: async () => {
          await syncSubscriptionOrder(orderId);
          setPaymentStatus('SETTLED');
          setIsSuccess(true);
          try {
            confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
          } catch {}
        },
        onPending: async () => {
          const synced = await syncSubscriptionOrder(orderId);
          const status = synced?.payment?.status === 'SETTLED' ? 'SETTLED' : 'PENDING';
          setPaymentStatus(status);
          setIsSuccess(true);
          if (status === 'SETTLED') {
            try {
              confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
            } catch {}
          }
        },
        onError: () => {
          setErrors({
            global: 'Pembayaran gagal atau dibatalkan di Midtrans. Silakan coba kembali.',
          });
        },
        onClose: () => {
          // Check if payment actually went through before user closed popup
          syncSubscriptionOrder(orderId).then((synced) => {
            if (synced?.payment?.status === 'SETTLED') {
              setPaymentStatus('SETTLED');
              setIsSuccess(true);
            }
          });
        },
      });

      if (!snapOpened && redirectUrl) {
        window.location.assign(redirectUrl);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan sistem';
      setErrors({ global: `Gagal Checkout Midtrans: ${msg}` });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <section id="harga" className="relative py-24 sm:py-32 overflow-hidden border-t border-stone-200/80 dark:border-white/5 bg-stone-50/70 dark:bg-[#080305]">
      {/* Background Glow */}
      <div className="ambient-glow top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[900px] h-[500px] bg-gradient-to-r from-[#EC5B13]/15 via-[#DC2626]/10 to-transparent rounded-full filter blur-[140px] pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-4 mb-14">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 text-orange-600 dark:text-orange-400 text-xs font-bold uppercase tracking-wider shadow-sm">
            <Sparkles className="w-3.5 h-3.5 text-[#EC5B13]" />
            <span>Self-Service Custom Pricing RamaiKan</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-black text-stone-950 dark:text-white tracking-tight leading-tight">
            Rancang Paket Sendiri.{' '}
            <span className="text-gradient-coral">
              Bayar Sesuai Kebutuhan.
            </span>
          </h2>

          <p className="text-base sm:text-lg text-stone-600 dark:text-slate-300">
            Sesuaikan kuota event, tiket, gate staff, gate scanner, vendor, dan venue sesuai skala event Anda. Transparan, fleksibel, dan langsung aktif dengan Midtrans.
          </p>
        </div>

        {/* Categories Showcase Banner - Unlimited & Free */}
        <div className="mb-12 p-6 rounded-3xl bg-gradient-to-r from-orange-500/10 via-amber-500/10 to-transparent border border-orange-500/20 backdrop-blur-md">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-[#EC5B13] text-white shadow-md">
                <Tag className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-black text-stone-900 dark:text-white">
                  Kategori Event (100% Bebas &amp; Tidak Dibatasi)
                </h3>
                <p className="text-xs text-stone-500 dark:text-slate-400">
                  Anda bebas menyelenggarakan berbagai kategori event tanpa biaya tambahan per kategori.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
              <ShieldCheck className="w-3.5 h-3.5" /> Unlimited Categories
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="px-3.5 py-2 rounded-2xl bg-white/80 dark:bg-stone-900/80 border border-stone-200/80 dark:border-white/10 shadow-sm flex items-center gap-2"
              >
                <span className="text-base">{cat.icon || '🎪'}</span>
                <span className="text-xs font-bold text-stone-900 dark:text-white">{cat.name}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Success / Pending State Notification */}
        {isSuccess && (
          <div
            className={`mb-10 p-6 rounded-3xl border-2 space-y-3 ${
              paymentStatus === 'PENDING'
                ? 'bg-amber-500/10 border-amber-500/40 text-amber-900 dark:text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 font-black text-base">
                <CheckCircle2 className={`w-5 h-5 ${paymentStatus === 'PENDING' ? 'text-amber-500' : 'text-emerald-500'}`} />
                <span>
                  {paymentStatus === 'PENDING'
                    ? 'Menunggu Pembayaran Midtrans Diselesaikan'
                    : 'Pembayaran Berhasil! Paket Custom Anda Telah Aktif.'}
                </span>
              </div>
              {paymentStatus === 'PENDING' && orderInfo?.orderId && (
                <button
                  type="button"
                  onClick={async () => {
                    const synced = await syncSubscriptionOrder(orderInfo.orderId);
                    if (synced?.payment?.status === 'SETTLED') {
                      setPaymentStatus('SETTLED');
                      try {
                        confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
                      } catch {}
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold cursor-pointer transition-colors"
                >
                  Cek Status Midtrans
                </button>
              )}
            </div>
            <p className="text-xs">
              Order ID: <span className="font-mono font-bold">{orderInfo?.orderId}</span> • Total:{' '}
              <strong>{formatRupiah(orderInfo?.grossAmount || 0)}</strong>.{' '}
              {paymentStatus === 'PENDING'
                ? 'Selesaikan pembayaran di Midtrans Snap lalu klik "Cek Status Midtrans" untuk aktivasi instan.'
                : 'Subscription custom Anda sudah aktif dan siap digunakan di dashboard Organizer.'}
            </p>
          </div>
        )}

        {/* Main Grid: Left Builder & Right Summary/Checkout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Interactive Steppers & Add-ons (8 Cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* 1. Capacity Resource Sliders/Steppers */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-white/5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-orange-500/10 text-[#EC5B13]">
                    <Sliders className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-stone-900 dark:text-white">
                      1. Kapasitas Resource Operasional
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      Gunakan tombol (+) dan (-) untuk mengatur kuota sesuai skala event.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Event Limit */}
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-orange-500" /> Jumlah Event
                    </span>
                    <span className="text-[10px] text-stone-500">+{formatRupiah(config.ratePerEvent)}/ev</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setEvents(Math.max(config.minEvents || 1, events - (config.stepEvents || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-black text-stone-900 dark:text-white">
                      {events} <span className="text-xs font-semibold text-stone-500">Event</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setEvents(Math.min(config.maxEvents || 100, events + (config.stepEvents || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Tickets per Event */}
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5 text-amber-500" /> Tiket / Event
                    </span>
                    <span className="text-[10px] text-stone-500">+{formatRupiah(config.ratePerTicketBatch)}/{config.ticketBatchSize || 100}pax</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setTicketsPerEvent(Math.max(config.minTickets || 100, ticketsPerEvent - (config.stepTickets || 100)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-black text-stone-900 dark:text-white">
                      {ticketsPerEvent.toLocaleString()} <span className="text-xs font-semibold text-stone-500">Tiket</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setTicketsPerEvent(Math.min(config.maxTickets || 50000, ticketsPerEvent + (config.stepTickets || 100)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Gate Staff */}
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-blue-500" /> Gate Staff
                    </span>
                    <span className="text-[10px] text-stone-500">+{formatRupiah(config.ratePerStaff)}/staff</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setGateStaff(Math.max(config.minStaff || 1, gateStaff - (config.stepStaff || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-black text-stone-900 dark:text-white">
                      {gateStaff} <span className="text-xs font-semibold text-stone-500">Akun</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setGateStaff(Math.min(config.maxStaff || 100, gateStaff + (config.stepStaff || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Gate Scanner */}
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700 dark:text-slate-300 flex items-center gap-1.5">
                      <DoorOpen className="w-3.5 h-3.5 text-emerald-500" /> Gate Scanner
                    </span>
                    <span className="text-[10px] text-stone-500">+{formatRupiah(config.ratePerGate)}/gate</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setGates(Math.max(config.minGates || 1, gates - (config.stepGates || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-black text-stone-900 dark:text-white">
                      {gates} <span className="text-xs font-semibold text-stone-500">Pintu</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setGates(Math.min(config.maxGates || 50, gates + (config.stepGates || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Vendors */}
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-purple-500" /> Slot Vendor
                    </span>
                    <span className="text-[10px] text-stone-500">+{formatRupiah(config.ratePerVendor)}/slot</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setVendors(Math.max(config.minVendors || 0, vendors - (config.stepVendors || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-black text-stone-900 dark:text-white">
                      {vendors} <span className="text-xs font-semibold text-stone-500">Tenant</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setVendors(Math.min(config.maxVendors || 100, vendors + (config.stepVendors || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Venues */}
                <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-700 dark:text-slate-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" /> Slot Venue
                    </span>
                    <span className="text-[10px] text-stone-500">+{formatRupiah(config.ratePerVenue)}/slot</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setVenues(Math.max(config.minVenues || 1, venues - (config.stepVenues || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-base font-black text-stone-900 dark:text-white">
                      {venues} <span className="text-xs font-semibold text-stone-500">Lokasi</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setVenues(Math.min(config.maxVenues || 50, venues + (config.stepVenues || 1)))}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-stone-800 border border-stone-300 dark:border-white/15 flex items-center justify-center font-black hover:bg-stone-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Feature Add-ons Checkboxes */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-5">
              <div className="flex items-center justify-between pb-4 border-b border-stone-100 dark:border-white/5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-stone-900 dark:text-white">
                      2. Add-on Fitur Eksklusif
                    </h3>
                    <p className="text-xs text-stone-500 dark:text-slate-400">
                      Pilih modul teknologi yang ingin diaktifkan pada sistem Anda.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {featureList.map((feat) => {
                  const isChecked = selectedFeatures.includes(feat.id);
                  const isFree = feat.price === 0;
                  const Icon = feat.icon;

                  return (
                    <div
                      key={feat.id}
                      onClick={() => toggleFeature(feat.id)}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start gap-3 select-none ${
                        isChecked
                          ? 'bg-orange-50/70 dark:bg-orange-950/20 border-[#EC5B13] shadow-sm'
                          : 'bg-stone-50 dark:bg-white/5 border-stone-200/80 dark:border-white/10 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                          isChecked
                            ? 'bg-[#EC5B13] text-white'
                            : 'bg-stone-200 dark:bg-white/10 text-transparent'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5">
                          <Icon className="w-4 h-4 text-[#EC5B13]" />
                          <span className="text-xs font-black text-stone-900 dark:text-white">
                            {feat.name}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-slate-400 line-clamp-2">
                          {feat.description}
                        </p>
                        <div className="text-[11px] font-bold">
                          {isFree ? (
                            <span className="text-emerald-600 dark:text-emerald-400">Gratis / Termasuk</span>
                          ) : (
                            <span className="text-orange-600 dark:text-orange-400">+{formatRupiah(feat.price)}/bln</span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3. Duration Selector */}
            <div className="p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-black text-stone-900 dark:text-white">
                    3. Durasi Berlangganan
                  </h3>
                  <p className="text-xs text-stone-500 dark:text-slate-400">
                    Pilih jangka waktu langganan untuk menikmati diskon otomatis.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { m: 1, disc: 0, label: '1 Bulan' },
                  { m: 3, disc: config.discount3Months, label: '3 Bulan' },
                  { m: 6, disc: config.discount6Months, label: '6 Bulan', pop: 'Hemat 15% 🔥' },
                  { m: 12, disc: config.discount12Months, label: '12 Bulan', pop: 'Hemat 30% ⭐' },
                ].map((dur) => (
                  <button
                    key={dur.m}
                    type="button"
                    onClick={() => setDurationMonths(dur.m as 1 | 3 | 6 | 12)}
                    className={`p-3.5 rounded-2xl border text-center transition-all cursor-pointer relative ${
                      durationMonths === dur.m
                        ? 'bg-gradient-to-b from-[#EC5B13] to-[#DC2626] text-white border-transparent shadow-lg shadow-orange-600/20'
                        : 'bg-stone-50 dark:bg-white/5 border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/10'
                    }`}
                  >
                    {dur.pop && (
                      <span className={`absolute -top-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider whitespace-nowrap shadow-sm ${
                        durationMonths === dur.m
                          ? 'bg-white text-[#EC5B13]'
                          : 'bg-orange-500 text-white'
                      }`}>
                        {dur.pop}
                      </span>
                    )}
                    <div className="text-sm font-black">{dur.label}</div>
                    <div className={`text-[10px] mt-0.5 ${durationMonths === dur.m ? 'text-white/80' : 'text-stone-500'}`}>
                      {dur.disc > 0 ? `Diskon ${Math.round(dur.disc * 100)}%` : 'Harga Normal'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* Right Column: Transparent Summary & Checkout Form (5 Cols) */}
          <div className="lg:col-span-5 space-y-6 sticky top-24">
            
            {/* Price Breakdown Card */}
            <div className="p-6 sm:p-7 rounded-3xl bg-white/95 dark:bg-gradient-to-b dark:from-[#200B10] dark:via-[#160609] dark:to-[#0E0305] text-stone-900 dark:text-white border border-stone-200/90 dark:border-white/15 shadow-2xl space-y-5 transition-colors duration-300">
              <div className="flex items-center justify-between pb-3 border-b border-stone-200/80 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-[#EC5B13] text-white shadow-md">
                    <CreditCard className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black tracking-tight text-stone-900 dark:text-white">Kalkulasi Harga Transparan</h3>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400">Rincian otomatis per resource</p>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold">
                  SELF-SERVICE
                </span>
              </div>

              {/* Items Breakdown */}
              <div className="space-y-2 text-xs text-stone-600 dark:text-stone-300">
                <div className="flex justify-between">
                  <span>Biaya Dasar Platform:</span>
                  <span className="font-bold text-stone-900 dark:text-white">{formatRupiah(breakdown.basePrice)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{events} Kuota Event:</span>
                  <span className="font-bold text-stone-900 dark:text-white">{formatRupiah(breakdown.eventsCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{ticketsPerEvent.toLocaleString()} Tiket / Event:</span>
                  <span className="font-bold text-stone-900 dark:text-white">{formatRupiah(breakdown.ticketsCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{gateStaff} Staff &amp; {gates} Gate:</span>
                  <span className="font-bold text-stone-900 dark:text-white">{formatRupiah(breakdown.staffsCost + breakdown.gatesCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{vendors} Vendor &amp; {venues} Venue:</span>
                  <span className="font-bold text-stone-900 dark:text-white">{formatRupiah(breakdown.vendorsCost + breakdown.venuesCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{selectedFeatures.length} Add-on Fitur:</span>
                  <span className="font-bold text-stone-900 dark:text-white">{formatRupiah(breakdown.featuresCost)}</span>
                </div>

                <div className="pt-2 border-t border-stone-200 dark:border-white/10 flex justify-between font-bold text-stone-800 dark:text-stone-200">
                  <span>Total / Bulan:</span>
                  <span>{formatRupiah(breakdown.monthlyTotal)}</span>
                </div>

                {breakdown.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                    <span>Diskon Durasi ({Math.round(breakdown.discountRate * 100)}%):</span>
                    <span>- {formatRupiah(breakdown.discountAmount)}</span>
                  </div>
                )}
              </div>

              {/* Final Amount Total Box */}
              <div className="p-4 rounded-2xl bg-orange-500/10 dark:bg-white/10 border border-orange-500/20 dark:border-white/15 flex justify-between items-center transition-colors duration-300">
                <div>
                  <div className="text-[10px] text-stone-600 dark:text-stone-400 uppercase font-black">Total Pembayaran ({durationMonths} Bulan):</div>
                  <div className="text-2xl font-black text-stone-900 dark:text-white tracking-tight">{formatRupiah(breakdown.finalTotal)}</div>
                </div>
                <div className="text-right">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-black bg-orange-500/20 text-orange-700 dark:text-orange-300 border border-orange-500/30">
                    {durationMonths} Bulan
                  </span>
                </div>
              </div>

              {/* In-Card Self-Service Checkout Form */}
              <form onSubmit={handleCheckout} className="pt-3 border-t border-stone-200 dark:border-white/10 space-y-3">
                <div className="text-xs font-black text-stone-800 dark:text-stone-200">
                  Data Penyelenggara (Organizer):
                </div>

                <div>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 dark:text-stone-500" />
                    <input
                      type="text"
                      placeholder="Nama Lengkap Penanggung Jawab *"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className={`w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-white/5 border text-xs text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-[#EC5B13] transition-colors duration-200 ${
                        errors.name ? 'border-red-500' : 'border-stone-300 dark:border-white/15'
                      }`}
                    />
                  </div>
                  {errors.name && <p className="text-[10px] text-red-500 dark:text-red-400 mt-0.5">{errors.name}</p>}
                </div>

                <div>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 dark:text-stone-500" />
                    <input
                      type="email"
                      placeholder="Alamat Email (Akses Dashboard & Invoice) *"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className={`w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-white/5 border text-xs text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-[#EC5B13] transition-colors duration-200 ${
                        errors.email ? 'border-red-500' : 'border-stone-300 dark:border-white/15'
                      }`}
                    />
                  </div>
                  {errors.email && <p className="text-[10px] text-red-500 dark:text-red-400 mt-0.5">{errors.email}</p>}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="relative">
                      <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 dark:text-stone-500" />
                      <input
                        type="tel"
                        placeholder="No. WhatsApp *"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        className={`w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-white/5 border text-xs text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-[#EC5B13] transition-colors duration-200 ${
                          errors.phone ? 'border-red-500' : 'border-stone-300 dark:border-white/15'
                        }`}
                      />
                    </div>
                    {errors.phone && <p className="text-[10px] text-red-500 dark:text-red-400 mt-0.5">{errors.phone}</p>}
                  </div>

                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 dark:text-stone-500" />
                    <input
                      type="text"
                      placeholder="Organisasi / EO"
                      value={formData.organization}
                      onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-stone-50 dark:bg-white/5 border border-stone-300 dark:border-white/15 text-xs text-stone-900 dark:text-white placeholder-stone-400 dark:placeholder-stone-500 focus:outline-none focus:ring-2 focus:ring-[#EC5B13] transition-colors duration-200"
                    />
                  </div>
                </div>

                {errors.global && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-300">
                    {errors.global}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isProcessing}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#EC5B13] via-orange-500 to-[#DC2626] hover:opacity-95 active:scale-98 text-white font-black text-xs shadow-xl shadow-orange-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isProcessing ? 'Menyiapkan Midtrans...' : 'Bayar Sekarang via Midtrans ⚡'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-[10px] text-stone-500 dark:text-stone-400 text-center leading-relaxed">
                  🔒 Pembayaran terverifikasi otomatis dengan Midtrans Snap (QRIS, GoPay, BCA/Mandiri/BRI Virtual Account, Kartu Kredit).
                </p>
              </form>
            </div>

            {/* Guarantees Box */}
            <div className="p-5 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 text-xs text-stone-600 dark:text-slate-400 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-stone-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-[#EC5B13]" />
                <span>Jaminan Transparansi &amp; Keamanan</span>
              </div>
              <ul className="space-y-1 text-[11px]">
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Langsung aktif otomatis setelah pembayaran sukses.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Akses bebas seluruh kategori event tanpa batas.</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Dukungan teknis &amp; integrasi Gate Scanner offline.</span>
                </li>
              </ul>
            </div>

          </div>

        </div>

      </div>
    </section>
  );
}
