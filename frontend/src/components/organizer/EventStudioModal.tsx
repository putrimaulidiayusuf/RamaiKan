import React, { useState, useEffect } from 'react';
import {
  X,
  CheckCircle2,
  MapPin,
  Ticket,
  Clock,
  Shield,
  Store,
  ChevronRight,
  ChevronLeft,
  Info,
  Sparkles,
  FileCheck,
  Check,
  Save,
  Rocket,
  Plus,
  Trash2,
  ExternalLink,
  Lock,
} from 'lucide-react';
import {
  EVENT_SCALES,
  EVENT_CATEGORIES,
  COMPLIANCE_RULES,
  type ComplianceRequirement,
} from '../../constants/eventCompliance';
import type { EventScale, EventCategoryType, Venue } from '../../types/event';
import { ConfirmActionModal } from '../common/ConfirmActionModal';

export interface EventStudioData {
  id?: string;
  title: string;
  description: string;
  bannerUrl: string;
  scale: EventScale;
  category: EventCategoryType;
  complianceChecklist: Record<string, boolean>;
  venueId: string;
  startAt: string;
  endAt: string;
  status: 'DRAFT' | 'PUBLISHED' | 'COMPLETED' | 'CANCELLED';
  ticketCategories: Array<{
    name: string;
    section: string;
    posture: 'DUDUK' | 'BERDIRI';
    price: number;
    capacity: number;
    perks: string;
  }>;
  seatRows: number;
  seatCols: number;
  seatLayoutUrl: string;
  schedules: Array<{
    name: string;
    startTime: string;
    endTime: string;
  }>;
  gates: Array<{
    name: string;
    location: string;
    accessCode: string;
    staffName: string;
    staffPhone: string;
  }>;
  vendors: Array<{
    name: string;
    category: string;
    picName: string;
    picPhone: string;
  }>;
}

interface EventStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  venues: Venue[];
  initialData?: Partial<EventStudioData> | null;
  onSave: (data: EventStudioData, isPublish: boolean) => Promise<void>;
  onCreateVenue?: (venue: { name: string; address: string; city: string; capacity: number }) => Promise<string>;
}

const STEPS = [
  { id: 1, title: 'Skala & Regulasi', icon: Shield, desc: 'Izin legal & kepatuhan' },
  { id: 2, title: 'Detail & Venue', icon: MapPin, desc: 'Master lokasi & waktu' },
  { id: 3, title: 'Tiket & Kursi (3:4)', icon: Ticket, desc: 'Kategori tiket & layout' },
  { id: 4, title: 'Rundown Acara', icon: Clock, desc: 'Susunan sesi acara' },
  { id: 5, title: 'Pintu Gate Masuk', icon: Lock, desc: 'Access code & scanner' },
  { id: 6, title: 'Mitra Vendor', icon: Store, desc: 'Booth & kontak WhatsApp' },
  { id: 7, title: 'Review & Terbit', icon: Sparkles, desc: 'Ringkasan & publikasi' },
];

export const EventStudioModal: React.FC<EventStudioModalProps> = ({
  isOpen,
  onClose,
  venues,
  initialData,
  onSave,
  onCreateVenue,
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [scale, setScale] = useState<EventScale>('LARGE');
  const [category, setCategory] = useState<EventCategoryType>('CONCERT');
  const [complianceChecklist, setComplianceChecklist] = useState<Record<string, boolean>>({});
  const [venueId, setVenueId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('18:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('23:00');

  // Quick Venue Creator
  const [showQuickVenue, setShowQuickVenue] = useState(false);
  const [newVenueName, setNewVenueName] = useState('');
  const [newVenueAddress, setNewVenueAddress] = useState('');
  const [newVenueCity, setNewVenueCity] = useState('Jakarta');
  const [newVenueCapacity, setNewVenueCapacity] = useState(5000);
  const [isCreatingVenue, setIsCreatingVenue] = useState(false);

  // Ticket Categories & Seating
  const [ticketCategories, setTicketCategories] = useState<
    Array<{
      name: string;
      section: string;
      posture: 'DUDUK' | 'BERDIRI';
      price: number;
      capacity: number;
      perks: string;
    }>
  >([
    {
      name: 'VIP Diamond',
      section: 'Tribun VIP Tengah',
      posture: 'DUDUK',
      price: 1500000,
      capacity: 250,
      perks: 'Free Merchandise, Snack Box & Fast Track Gate',
    },
    {
      name: 'Festival Standing',
      section: 'Front Stage Area',
      posture: 'BERDIRI',
      price: 650000,
      capacity: 1000,
      perks: 'Akses dekat panggung utama',
    },
  ]);
  const [seatRows, setSeatRows] = useState(10);
  const [seatCols, setSeatCols] = useState(20);
  const [seatLayoutUrl, setSeatLayoutUrl] = useState('/layouts/seating_blueprint_3_4.jpg');

  // Rundown Schedules
  const [schedules, setSchedules] = useState<
    Array<{
      name: string;
      startTime: string;
      endTime: string;
    }>
  >([
    { name: 'Sesi 1: Open Gate & Warm-Up DJ Set', startTime: '17:00', endTime: '18:30' },
    { name: 'Sesi 2: Main Performance & Headline Band', startTime: '19:00', endTime: '21:30' },
    { name: 'Sesi 3: Special Encore & Firework Celebration', startTime: '21:45', endTime: '22:30' },
  ]);

  // Gates
  const [gates, setGates] = useState<
    Array<{
      name: string;
      location: string;
      accessCode: string;
      staffName: string;
      staffPhone: string;
    }>
  >([
    {
      name: 'Gate 1 - VIP & Media Access',
      location: 'Lobby Barat Ground Floor (Dekat Drop-off VIP)',
      accessCode: 'GATE-VIP-01',
      staffName: 'Budi Santoso',
      staffPhone: '081234567890',
    },
    {
      name: 'Gate 2 - Festival Standing Timur',
      location: 'Pintu Masuk Sayap Timur Plaza',
      accessCode: 'GATE-FEST-02',
      staffName: 'Rian Pratama',
      staffPhone: '081987654321',
    },
  ]);

  // Vendors
  const [vendors, setVendors] = useState<
    Array<{
      name: string;
      category: string;
      picName: string;
      picPhone: string;
    }>
  >([
    {
      name: 'Kopi Kenangan & Artisan Tea',
      category: 'F&B Kuliner',
      picName: 'Andi Saputra',
      picPhone: '6281234567891',
    },
    {
      name: 'RamaiMerch Official Merchandise',
      category: 'Merchandise & Apparel',
      picName: 'Siti Rahma',
      picPhone: '6285712345678',
    },
  ]);

  // Initialize or reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setTitle(initialData.title || '');
        setDescription(initialData.description || '');
        setBannerUrl(initialData.bannerUrl || '');
        setScale(initialData.scale || 'LARGE');
        setCategory(initialData.category || 'CONCERT');
        setComplianceChecklist(initialData.complianceChecklist || {});
        setVenueId(initialData.venueId || (venues[0]?.id || ''));
        if (initialData.startAt) {
          const start = new Date(initialData.startAt);
          setStartDate(start.toISOString().split('T')[0]);
          setStartTime(start.toTimeString().slice(0, 5));
        } else {
          setStartDate(new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]);
        }
        if (initialData.endAt) {
          const end = new Date(initialData.endAt);
          setEndDate(end.toISOString().split('T')[0]);
          setEndTime(end.toTimeString().slice(0, 5));
        } else {
          setEndDate(new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]);
        }
        if (initialData.ticketCategories && initialData.ticketCategories.length > 0) {
          setTicketCategories(initialData.ticketCategories);
        }
        if (initialData.schedules && initialData.schedules.length > 0) {
          setSchedules(initialData.schedules);
        }
        if (initialData.gates && initialData.gates.length > 0) {
          setGates(initialData.gates);
        }
        if (initialData.vendors && initialData.vendors.length > 0) {
          setVendors(initialData.vendors);
        }
      } else {
        // Default values for new event
        setTitle('');
        setDescription('');
        setBannerUrl('');
        setScale('LARGE');
        setCategory('CONCERT');
        setComplianceChecklist({});
        setVenueId(venues[0]?.id || '');
        const nextWeek = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
        setStartDate(nextWeek);
        setEndDate(nextWeek);
        setStartTime('18:00');
        setEndTime('23:00');
      }
      setCurrentStep(1);
    }
  }, [isOpen, initialData, venues]);

  // Sync compliance requirements when scale or category changes
  const activeRequirements: ComplianceRequirement[] =
    COMPLIANCE_RULES[category]?.[scale] || [];

  const handleToggleCompliance = (reqId: string) => {
    setComplianceChecklist((prev) => ({
      ...prev,
      [reqId]: !prev[reqId],
    }));
  };

  const handleCreateVenue = async () => {
    if (!newVenueName || !newVenueAddress || !onCreateVenue) return;
    try {
      setIsCreatingVenue(true);
      const createdId = await onCreateVenue({
        name: newVenueName,
        address: newVenueAddress,
        city: newVenueCity,
        capacity: Number(newVenueCapacity),
      });
      setVenueId(createdId);
      setShowQuickVenue(false);
      setNewVenueName('');
      setNewVenueAddress('');
    } catch (err: any) {
      alert(err.message || 'Gagal membuat venue baru');
    } finally {
      setIsCreatingVenue(false);
    }
  };

  const handleSaveAction = async (isPublish: boolean) => {
    if (!title.trim()) {
      alert('Judul event wajib diisi!');
      setCurrentStep(2);
      return;
    }
    if (!venueId) {
      alert('Pilih venue untuk event ini!');
      setCurrentStep(2);
      return;
    }

    const fullStartAt = `${startDate}T${startTime}:00Z`;
    const fullEndAt = `${endDate}T${endTime}:00Z`;

    const payload: EventStudioData = {
      id: initialData?.id,
      title,
      description,
      bannerUrl,
      scale,
      category,
      complianceChecklist,
      venueId,
      startAt: fullStartAt,
      endAt: fullEndAt,
      status: isPublish ? 'PUBLISHED' : 'DRAFT',
      ticketCategories,
      seatRows,
      seatCols,
      seatLayoutUrl,
      schedules,
      gates,
      vendors,
    };

    try {
      setIsSubmitting(true);
      await onSave(payload, isPublish);
      onClose();
    } catch (err: any) {
      alert(err.message || 'Gagal menyimpan event');
    } finally {
      setIsSubmitting(false);
      setShowPublishConfirm(false);
    }
  };

  if (!isOpen) return null;

  const currentReqCheckedCount = activeRequirements.filter((r) => complianceChecklist[r.id]).length;
  const isAllComplianceMet = currentReqCheckedCount === activeRequirements.length;
  const selectedVenue = venues.find((v) => v.id === venueId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-md animate-fadeIn">
      <div className="relative flex flex-col w-full max-w-6xl h-[92vh] bg-[#fcf9f5] dark:bg-[#140a0c] rounded-3xl border border-[#e8d5c4] dark:border-[#381015] shadow-2xl overflow-hidden">
        {/* Studio Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#ebdcc4] dark:border-[#2a0e13] bg-white/80 dark:bg-[#1a0a0d]/80 backdrop-blur-md">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-red-600 to-amber-600 text-white shadow-md shadow-red-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  {initialData?.id ? 'Studio Pengaturan Event (Mode Draft / Edit)' : 'Event Creation Studio'}
                </h2>
                <span className="rounded-full bg-amber-500/20 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-900 dark:text-amber-300">
                  {scale === 'LARGE' ? '🏟️ Skala Besar' : '☕ Skala Kecil'}
                </span>
                <span className="rounded-full bg-red-500/15 border border-red-500/25 px-2.5 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-400">
                  {EVENT_CATEGORIES.find((c) => c.id === category)?.name}
                </span>
              </div>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Penyusunan menyeluruh: Regulasi & Legalitas, Venue, Tiket & Kursi 3:4, Rundown, Gate, dan Vendor.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-[#7a5c48] hover:bg-neutral-200 dark:hover:bg-neutral-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Wizard Bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-[#ebdcc4]/60 dark:border-[#2a0e13] bg-[#fffbf7] dark:bg-[#180b0e] overflow-x-auto gap-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStep(step.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl transition shrink-0 text-left ${
                  isActive
                    ? 'bg-gradient-to-r from-red-600/15 to-amber-500/15 border border-red-500/30 text-red-700 dark:text-red-400 font-black shadow-xs'
                    : isCompleted
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold'
                    : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900/50'
                }`}
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-xl text-xs font-black ${
                    isActive
                      ? 'bg-red-600 text-white shadow-xs'
                      : isCompleted
                      ? 'bg-emerald-600 text-white'
                      : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : step.id}
                </div>
                <div className="hidden md:block">
                  <p className="text-xs leading-none font-bold flex items-center gap-1">
                    <Icon className="h-3 w-3" />
                    <span>{step.title}</span>
                  </p>
                  <p className="text-[10px] opacity-75 mt-0.5">{step.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Studio Content Area (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* STEP 1: SKALA & REGULASI LEGALITAS */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-3">
                <Info className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">Standarisasi & Kepatuhan Hukum Penyelenggaraan Event</h4>
                  <p className="mt-1 leading-relaxed">
                    Pilih skala acara dan kategori yang sesuai dengan ketentuan pemerintah daerah, kepolisian, dan dinas pariwisata. Pastikan semua checklist kepatuhan terpenuhi agar event Anda aman dan terhindar dari sanksi penutupan paksa.
                  </p>
                </div>
              </div>

              {/* Skala Event Selection */}
              <div>
                <label className="block text-xs font-black text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider mb-2">
                  1. Pilih Skala Penyelenggaraan Event
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {EVENT_SCALES.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setScale(s.id)}
                      className={`relative flex items-start gap-4 p-5 rounded-2xl border-2 transition cursor-pointer ${
                        scale === s.id
                          ? 'border-red-600 bg-red-500/10 dark:bg-red-950/40 shadow-md ring-2 ring-red-500/20'
                          : 'border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1c0c0f] hover:border-red-300'
                      }`}
                    >
                      <div className="text-3xl">{s.icon}</div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                            {s.title}
                          </h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                            {s.badge}
                          </span>
                        </div>
                        <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-1">
                          {s.description}
                        </p>
                      </div>
                      {scale === s.id && (
                        <CheckCircle2 className="h-5 w-5 text-red-600 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Kategori Event Selection */}
              <div>
                <label className="block text-xs font-black text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider mb-2">
                  2. Pilih Kategori Industri Event
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {EVENT_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategory(c.id)}
                      className={`flex flex-col items-center p-4 rounded-2xl border-2 text-center transition ${
                        category === c.id
                          ? 'border-red-600 bg-red-500/10 dark:bg-red-950/40 shadow-md'
                          : 'border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1c0c0f] hover:border-red-300'
                      }`}
                    >
                      <span className="text-3xl mb-1.5">{c.icon}</span>
                      <span className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb] line-clamp-1">
                        {c.name}
                      </span>
                      <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] mt-1 line-clamp-2">
                        {c.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Checklist Legalitas & Regulasi */}
              <div className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#ebdcc4]/50 dark:border-[#381015] pb-3">
                  <div>
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                      <FileCheck className="h-4 w-4 text-red-600" />
                      Checklist Regulasi & Dokumen Wajib ({EVENT_CATEGORIES.find((c) => c.id === category)?.name} - {scale === 'LARGE' ? 'Skala Besar' : 'Skala Kecil'})
                    </h4>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      Centang dokumen yang telah diurus atau dipenuhi panitia penyelenggara.
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                      {currentReqCheckedCount} / {activeRequirements.length} Terverifikasi
                    </span>
                  </div>
                </div>

                <div className="grid gap-3">
                  {activeRequirements.map((req) => {
                    const isChecked = !!complianceChecklist[req.id];
                    return (
                      <div
                        key={req.id}
                        onClick={() => handleToggleCompliance(req.id)}
                        className={`flex items-start gap-3.5 p-4 rounded-xl border transition cursor-pointer ${
                          isChecked
                            ? 'border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/20'
                            : 'border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/30 hover:border-amber-400'
                        }`}
                      >
                        <div
                          className={`flex h-5 w-5 items-center justify-center rounded-md border mt-0.5 transition ${
                            isChecked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-neutral-400 dark:border-neutral-600 bg-white dark:bg-neutral-800'
                          }`}
                        >
                          {isChecked && <Check className="h-3.5 w-3.5" />}
                        </div>
                        <div className="flex-1 text-left">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb]">
                              {req.label}
                            </span>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300">
                              Wajib Regulasi
                            </span>
                          </div>
                          <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                            {req.description}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: DETAIL ACARA & MASTER VENUE */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Form Acara */}
                <div className="space-y-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5">
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    Informasi Utama Acara
                  </h4>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Judul Event *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Contoh: Symphony of Nusantara Festival 2026"
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Deskripsi Acara
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Rincian lengkap konsep panggung, guest star, dan pengalaman pengunjung..."
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Banner / Poster Event URL
                    </label>
                    <input
                      type="text"
                      value={bannerUrl}
                      onChange={(e) => setBannerUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/... atau URL banner resmi"
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                    {bannerUrl && (
                      <div className="mt-2 h-28 w-full rounded-xl overflow-hidden border border-[#ebdcc4] dark:border-[#381015]">
                        <img src={bannerUrl} alt="Preview Banner" className="h-full w-full object-cover" />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Tanggal & Jam Mulai
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Tanggal & Jam Selesai
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Pemilihan Venue & Tambah Venue Baru */}
                <div className="space-y-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-red-600" />
                      Lokasi & Master Venue Acara
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowQuickVenue(!showQuickVenue)}
                      className="text-xs font-bold text-red-600 hover:text-red-700 underline"
                    >
                      {showQuickVenue ? 'Pilih Venue yang Ada' : '+ Buat Venue Baru'}
                    </button>
                  </div>

                  {!showQuickVenue ? (
                    <div className="space-y-3">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Pilih dari Master Venue Terdaftar
                      </label>
                      <div className="grid gap-2.5 max-h-72 overflow-y-auto pr-1">
                        {venues.map((v) => {
                          const isSelected = venueId === v.id;
                          return (
                            <div
                              key={v.id}
                              onClick={() => setVenueId(v.id)}
                              className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                                isSelected
                                  ? 'border-red-600 bg-red-500/10 dark:bg-red-950/40 shadow-xs ring-1 ring-red-500/30'
                                  : 'border-[#ebdcc4] dark:border-[#381015] hover:border-amber-400 bg-[#fffdfa] dark:bg-[#1c0c0f]'
                              }`}
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <h5 className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb]">
                                    {v.name}
                                  </h5>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                                    Kapasitas: {v.capacity.toLocaleString('id-ID')} pax
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                                  {v.address}, {v.city || 'Indonesia'}
                                </p>
                              </div>
                              {isSelected && <CheckCircle2 className="h-4 w-4 text-red-600 shrink-0" />}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* Inline Quick Venue Form */
                    <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-xs">
                      <h5 className="font-bold text-red-700 dark:text-red-400">
                        Tambah Master Venue Baru
                      </h5>
                      <div className="space-y-1">
                        <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Gedung / Venue</label>
                        <input
                          type="text"
                          value={newVenueName}
                          onChange={(e) => setNewVenueName(e.target.value)}
                          placeholder="Contoh: Gelora Bung Karno Stadium"
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Alamat Lengkap</label>
                        <input
                          type="text"
                          value={newVenueAddress}
                          onChange={(e) => setNewVenueAddress(e.target.value)}
                          placeholder="Jl. Pintu Satu Senayan, Gelora, Jakarta Pusat"
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Kota</label>
                          <input
                            type="text"
                            value={newVenueCity}
                            onChange={(e) => setNewVenueCity(e.target.value)}
                            className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Kapasitas (Orang)</label>
                          <input
                            type="number"
                            value={newVenueCapacity}
                            onChange={(e) => setNewVenueCapacity(Number(e.target.value))}
                            className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowQuickVenue(false)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 text-neutral-600 dark:text-neutral-400 font-bold"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleCreateVenue}
                          disabled={isCreatingVenue || !newVenueName || !newVenueAddress}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-50"
                        >
                          {isCreatingVenue ? 'Menyimpan...' : 'Simpan & Pilih Venue'}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedVenue && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                      <p className="font-bold text-amber-900 dark:text-amber-300">
                        Venue Aktif: {selectedVenue.name}
                      </p>
                      <p className="text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                        {selectedVenue.address} · Total Kapasitas: {selectedVenue.capacity.toLocaleString('id-ID')} penonton
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: TIKET & KURSI (RASIO 3:4) */}
          {currentStep === 3 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-gradient-to-r from-red-600/10 to-amber-600/10 border border-red-500/20 p-4 text-xs flex items-center justify-between">
                <div>
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    Hubungan Kategori Tiket & Layout Denah Kursi (Rasio 3:4)
                  </h4>
                  <p className="text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                    Setiap kategori tiket dihubungkan ke section tribun / standing area dan denah template layout panggung.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setTicketCategories([
                      ...ticketCategories,
                      {
                        name: `Kategori Baru ${ticketCategories.length + 1}`,
                        section: 'Tribun Reguler',
                        posture: 'DUDUK',
                        price: 350000,
                        capacity: 300,
                        perks: 'Akses masuk reguler',
                      },
                    ])
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600 text-white font-bold hover:bg-red-700 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Kategori Tiket</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* List of Ticket Categories */}
                <div className="lg:col-span-7 space-y-3">
                  <h4 className="font-bold text-xs text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider">
                    Daftar Kategori Tiket ({ticketCategories.length})
                  </h4>
                  <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                    {ticketCategories.map((tc, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-4 space-y-3 shadow-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-2 font-black text-xs text-[#2c1710] dark:text-[#fff8eb]">
                            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-red-600 text-white text-[11px]">
                              {idx + 1}
                            </span>
                            {tc.name}
                          </span>
                          {ticketCategories.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setTicketCategories(ticketCategories.filter((_, i) => i !== idx))}
                              className="text-red-500 hover:text-red-700 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Hapus Kategori"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                          <div>
                            <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              Nama Kategori
                            </label>
                            <input
                              type="text"
                              value={tc.name}
                              onChange={(e) => {
                                const next = [...ticketCategories];
                                next[idx].name = e.target.value;
                                setTicketCategories(next);
                              }}
                              className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              Section / Zona
                            </label>
                            <input
                              type="text"
                              value={tc.section}
                              onChange={(e) => {
                                const next = [...ticketCategories];
                                next[idx].section = e.target.value;
                                setTicketCategories(next);
                              }}
                              className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              Postur Penonton
                            </label>
                            <select
                              value={tc.posture}
                              onChange={(e) => {
                                const next = [...ticketCategories];
                                next[idx].posture = e.target.value as 'DUDUK' | 'BERDIRI';
                                setTicketCategories(next);
                              }}
                              className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                            >
                              <option value="DUDUK">Kursi Duduk (Numbered Seat)</option>
                              <option value="BERDIRI">Festival Berdiri (Free Standing)</option>
                            </select>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              Harga (Rp)
                            </label>
                            <input
                              type="number"
                              value={tc.price}
                              onChange={(e) => {
                                const next = [...ticketCategories];
                                next[idx].price = Number(e.target.value);
                                setTicketCategories(next);
                              }}
                              className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              Kuota Tiket
                            </label>
                            <input
                              type="number"
                              value={tc.capacity}
                              onChange={(e) => {
                                const next = [...ticketCategories];
                                next[idx].capacity = Number(e.target.value);
                                setTicketCategories(next);
                              }}
                              className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                              Perks / Keuntungan
                            </label>
                            <input
                              type="text"
                              value={tc.perks}
                              onChange={(e) => {
                                const next = [...ticketCategories];
                                next[idx].perks = e.target.value;
                                setTicketCategories(next);
                              }}
                              placeholder="Snack, Wristband, Fast-track"
                              className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Seating Layout Blueprint (3:4 Aspect Ratio) */}
                <div className="lg:col-span-5 space-y-3">
                  <h4 className="font-bold text-xs text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider flex items-center justify-between">
                    <span>Blueprint Denah Kursi (Rasio 3:4)</span>
                    <span className="text-[10px] font-bold text-red-600 bg-red-100 dark:bg-red-950/60 px-2 py-0.5 rounded-full">
                      Aspect Ratio 3:4
                    </span>
                  </h4>

                  <div className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                          Baris Kursi
                        </label>
                        <input
                          type="number"
                          value={seatRows}
                          onChange={(e) => setSeatRows(Math.max(1, Number(e.target.value)))}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                          Kolom Kursi
                        </label>
                        <input
                          type="number"
                          value={seatCols}
                          onChange={(e) => setSeatCols(Math.max(1, Number(e.target.value)))}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1 text-xs">
                      <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                        Gambar Blueprint Denah (Ukuran 3:4)
                      </label>
                      <input
                        type="text"
                        value={seatLayoutUrl}
                        onChange={(e) => setSeatLayoutUrl(e.target.value)}
                        placeholder="/layouts/seating_blueprint_3_4.jpg"
                        className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    </div>

                    {/* Visualizer 3:4 Container */}
                    <div className="relative w-full aspect-[3/4] max-h-[380px] mx-auto rounded-xl overflow-hidden border-2 border-dashed border-amber-500/40 bg-neutral-900 flex flex-col items-center justify-between p-3 text-white">
                      {seatLayoutUrl ? (
                        <img
                          src={seatLayoutUrl}
                          alt="Seating Blueprint 3:4"
                          className="absolute inset-0 w-full h-full object-cover opacity-80"
                        />
                      ) : null}
                      <div className="relative z-10 w-full py-1.5 px-3 rounded-lg bg-black/70 backdrop-blur-sm text-center border border-white/20">
                        <span className="font-black text-xs text-amber-400 tracking-widest uppercase">
                          STAGE / MAIN SCREEN
                        </span>
                      </div>

                      {/* Mock Seat Grid Representation */}
                      <div className="relative z-10 w-full flex-1 flex flex-col items-center justify-center p-2">
                        <div className="grid grid-cols-8 gap-1 w-full max-w-[220px]">
                          {Array.from({ length: 32 }).map((_, i) => (
                            <div
                              key={i}
                              className="h-3 w-3 rounded-xs bg-red-500/70 border border-white/30 text-[7px] flex items-center justify-center font-bold"
                              title={`Kursi #${i + 1}`}
                            />
                          ))}
                        </div>
                        <p className="text-[10px] text-neutral-300 font-mono mt-2 bg-black/60 px-2 py-0.5 rounded">
                          Template: {seatRows} baris × {seatCols} kolom ({seatRows * seatCols} kursi bernomor)
                        </p>
                      </div>

                      <div className="relative z-10 w-full py-1 px-2 rounded bg-black/70 backdrop-blur-sm text-center text-[10px] text-neutral-300 border border-white/10">
                        Rasio Resmi 3:4 (Stadium/Hall Blueprint)
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: RUNDOWN ACARA & SESI */}
          {currentStep === 4 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-blue-500/10 border border-blue-500/25 p-4 text-xs flex items-center justify-between">
                <div>
                  <h4 className="font-black text-sm text-blue-900 dark:text-blue-300">
                    Susunan Rundown Acara & Sesi Penonton
                  </h4>
                  <p className="text-neutral-600 dark:text-neutral-300 mt-0.5">
                    Pastikan setiap sesi waktu acara tercatat dengan jelas agar alur penonton dan verifikasi tiket gate sinkron.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSchedules([
                      ...schedules,
                      {
                        name: `Sesi Baru ${schedules.length + 1}`,
                        startTime: '20:00',
                        endTime: '21:00',
                      },
                    ])
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Sesi Rundown</span>
                </button>
              </div>

              <div className="grid gap-3">
                {schedules.map((sc, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] shadow-xs"
                  >
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-700 dark:text-blue-300 font-black text-xs">
                        #{idx + 1}
                      </div>
                      <div className="flex-1">
                        <label className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400">
                          Nama Agenda / Sesi
                        </label>
                        <input
                          type="text"
                          value={sc.name}
                          onChange={(e) => {
                            const next = [...schedules];
                            next[idx].name = e.target.value;
                            setSchedules(next);
                          }}
                          className="w-full font-bold text-xs text-[#2c1710] dark:text-[#fff8eb] bg-transparent border-b border-neutral-300 dark:border-neutral-700 pb-1 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                      <div className="flex items-center gap-2 text-xs">
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500">Mulai</label>
                          <input
                            type="time"
                            value={sc.startTime}
                            onChange={(e) => {
                              const next = [...schedules];
                              next[idx].startTime = e.target.value;
                              setSchedules(next);
                            }}
                            className="rounded-lg border border-[#ebdcc4] p-1.5 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                        <span className="text-neutral-400 mt-4">s/d</span>
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500">Selesai</label>
                          <input
                            type="time"
                            value={sc.endTime}
                            onChange={(e) => {
                              const next = [...schedules];
                              next[idx].endTime = e.target.value;
                              setSchedules(next);
                            }}
                            className="rounded-lg border border-[#ebdcc4] p-1.5 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                      </div>

                      {schedules.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSchedules(schedules.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Hapus Sesi"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 5: PINTU GATE & AKSES SCANNER */}
          {currentStep === 5 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs flex items-center justify-between">
                <div>
                  <h4 className="font-black text-sm text-amber-900 dark:text-amber-300">
                    Sistem Kontrol Pintu Gate Masuk (Strict Access & Scanner Barcode)
                  </h4>
                  <p className="text-neutral-600 dark:text-neutral-300 mt-0.5">
                    Setiap pintu gate dilengkapi kode akses unik, identitas staff jaga, dan login barcode otomatis untuk audit scan pengunjung.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setGates([
                      ...gates,
                      {
                        name: `Gate ${gates.length + 1} - Akses Tambahan`,
                        location: 'Pintu Masuk Sayap Selatan',
                        accessCode: `GATE-AC-0${gates.length + 1}`,
                        staffName: 'Petugas Scanner',
                        staffPhone: '08123400000',
                      },
                    ])
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 text-white font-bold hover:bg-amber-700 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Pintu Gate</span>
                </button>
              </div>

              <div className="grid gap-4">
                {gates.map((gt, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5 space-y-4 shadow-xs"
                  >
                    <div className="flex items-center justify-between border-b border-[#ebdcc4]/50 dark:border-[#381015] pb-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-900 text-amber-400 font-mono font-bold text-xs shadow-xs">
                          🚪 #{idx + 1}
                        </div>
                        <div>
                          <h5 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                            {gt.name}
                          </h5>
                          <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                            Kode Akses Scanner: <span className="font-mono font-bold text-amber-600">{gt.accessCode}</span>
                          </p>
                        </div>
                      </div>

                      {gates.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setGates(gates.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Hapus Gate"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Nama Pintu Gate</label>
                        <input
                          type="text"
                          value={gt.name}
                          onChange={(e) => {
                            const next = [...gates];
                            next[idx].name = e.target.value;
                            setGates(next);
                          }}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Lokasi Penempatan Spesifik</label>
                        <input
                          type="text"
                          value={gt.location}
                          onChange={(e) => {
                            const next = [...gates];
                            next[idx].location = e.target.value;
                            setGates(next);
                          }}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Staff PIC Jaga Gate</label>
                        <input
                          type="text"
                          value={gt.staffName}
                          onChange={(e) => {
                            const next = [...gates];
                            next[idx].staffName = e.target.value;
                            setGates(next);
                          }}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Nomor WhatsApp Staff</label>
                        <input
                          type="text"
                          value={gt.staffPhone}
                          onChange={(e) => {
                            const next = [...gates];
                            next[idx].staffPhone = e.target.value;
                            setGates(next);
                          }}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 6: MITRA VENDOR & BOOTH */}
          {currentStep === 6 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-4 text-xs flex items-center justify-between">
                <div>
                  <h4 className="font-black text-sm text-emerald-900 dark:text-emerald-300">
                    Kolaborasi Mitra Vendor & Alokasi Booth (Direct WhatsApp)
                  </h4>
                  <p className="text-neutral-600 dark:text-neutral-300 mt-0.5">
                    Hubungan dua arah antara Organizer dan Vendor. Setelah terkonfirmasi, kontak PIC langsung terhubung ke WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setVendors([
                      ...vendors,
                      {
                        name: `Tenant Vendor ${vendors.length + 1}`,
                        category: 'F&B Kuliner',
                        picName: 'PIC Vendor',
                        picPhone: '628123456789',
                      },
                    ])
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Alokasi Vendor</span>
                </button>
              </div>

              <div className="grid gap-4">
                {vendors.map((vn, idx) => (
                  <div
                    key={idx}
                    className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5 space-y-3 shadow-xs"
                  >
                    <div className="flex items-center justify-between border-b border-[#ebdcc4]/50 dark:border-[#381015] pb-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-base">
                          🏪
                        </div>
                        <div>
                          <h5 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                            {vn.name}
                          </h5>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                            {vn.category}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        {vn.picPhone && (
                          <a
                            href={`https://wa.me/${vn.picPhone.replace(/\D/g, '')}?text=Halo%20${encodeURIComponent(vn.picName)}%2C%20kami%20dari%20tim%20penyelenggara%20event%20${encodeURIComponent(title || 'RamaiKan')}%20mengonfirmasi%20kehadiran%20booth%20Anda.`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-xs"
                          >
                            <span>Hubungi WhatsApp</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        {vendors.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setVendors(vendors.filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Hapus Vendor"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Nama Usaha Vendor</label>
                        <input
                          type="text"
                          value={vn.name}
                          onChange={(e) => {
                            const next = [...vendors];
                            next[idx].name = e.target.value;
                            setVendors(next);
                          }}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Kategori Booth</label>
                        <input
                          type="text"
                          value={vn.category}
                          onChange={(e) => {
                            const next = [...vendors];
                            next[idx].category = e.target.value;
                            setVendors(next);
                          }}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Nama PIC Vendor</label>
                        <input
                          type="text"
                          value={vn.picName}
                          onChange={(e) => {
                            const next = [...vendors];
                            next[idx].picName = e.target.value;
                            setVendors(next);
                          }}
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-neutral-500">Nomor WhatsApp PIC</label>
                        <input
                          type="text"
                          value={vn.picPhone}
                          onChange={(e) => {
                            const next = [...vendors];
                            next[idx].picPhone = e.target.value;
                            setVendors(next);
                          }}
                          placeholder="628123456789"
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 7: REVIEW & TERBITKAN */}
          {currentStep === 7 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-xs text-emerald-950 dark:text-emerald-200 space-y-1">
                <h4 className="font-black text-sm flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  Semua Komponen Event Terintegrasi & Siap Dipublikasikan
                </h4>
                <p className="leading-relaxed">
                  Periksa ringkasan seluruh aspek acara di bawah ini. Anda dapat menyimpannya terlebih dahulu sebagai <strong>DRAFT</strong> agar tetap bisa diedit sewaktu-waktu, atau langsung klik <strong>Publikasikan Event</strong> dengan konfirmasi keamanan ketat.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Skala & Kategori</p>
                  <p className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {scale === 'LARGE' ? '🏟️ Skala Besar' : '☕ Skala Kecil'}
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {EVENT_CATEGORIES.find((c) => c.id === category)?.name}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Master Venue</p>
                  <p className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {selectedVenue?.name || 'Venue Belum Dipilih'}
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {selectedVenue ? `${selectedVenue.city} (${selectedVenue.capacity.toLocaleString()} pax)` : '-'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Kepatuhan Regulasi</p>
                  <p className="font-black text-sm text-emerald-600">
                    {currentReqCheckedCount} / {activeRequirements.length} Syarat Terpenuhi
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {isAllComplianceMet ? 'Lengkap & Sesuai Izin' : 'Ada syarat belum tercentang'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Integrasi Pintu & Vendor</p>
                  <p className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {gates.length} Gate · {vendors.length} Booth
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {ticketCategories.length} Kategori Tiket ({seatRows * seatCols} Kursi)
                  </p>
                </div>
              </div>

              {/* Event Preview Card */}
              <div className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5 space-y-3">
                <h4 className="font-bold text-xs text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider">
                  Review Kartu Event Pengunjung
                </h4>
                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  <img
                    src={bannerUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80'}
                    alt="Preview"
                    className="h-24 w-36 rounded-xl object-cover shrink-0 border border-[#ebdcc4] dark:border-[#381015]"
                  />
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">
                        {title || 'Nama Event Belum Diisi'}
                      </h3>
                      <span className="rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-black px-2 py-0.5 uppercase">
                        DRAFT
                      </span>
                    </div>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      Waktu: {startDate || '-'} ({startTime} WIB) s/d {endDate || '-'} ({endTime} WIB)
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2">
                      {description || 'Tidak ada deskripsi.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Studio Bottom Bar Actions (Strictly Separated Draft vs Publish) */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#ebdcc4] dark:border-[#2a0e13] bg-white dark:bg-[#1a0a0d] shadow-lg">
          {/* Sisi Kiri: Simpan Sebagai DRAFT & Navigasi Mundur */}
          <div className="flex items-center gap-3">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => setCurrentStep((prev) => prev - 1)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Kembali</span>
              </button>
            )}

            {/* Tombol Simpan DRAFT (KIRI - DIBUAT BERJAUHAN DENGAN PUBLIKASIKAN) */}
            <button
              type="button"
              onClick={() => handleSaveAction(false)}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-amber-600/40 bg-amber-500/10 text-amber-900 dark:text-amber-300 text-xs font-black hover:bg-amber-500/20 transition shadow-xs"
            >
              <Save className="h-4 w-4 text-amber-600" />
              <span>{isSubmitting ? 'Menyimpan...' : '💾 Simpan sebagai DRAFT'}</span>
            </button>
          </div>

          {/* Sisi Kanan: Lanjut Langkah ATAU Publikasikan Event */}
          <div className="flex items-center gap-3">
            {currentStep < 7 ? (
              <button
                type="button"
                onClick={() => setCurrentStep((prev) => prev + 1)}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 text-xs font-black hover:opacity-90 transition shadow-sm"
              >
                <span>Lanjut: {STEPS.find((s) => s.id === currentStep + 1)?.title}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              /* Tombol Publikasikan Event (KANAN - DIBUAT BERJAUHAN DENGAN DRAFT) */
              <button
                type="button"
                onClick={() => setShowPublishConfirm(true)}
                disabled={isSubmitting || !title}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-white text-xs font-black hover:from-red-700 hover:to-rose-700 transition shadow-lg shadow-red-500/30"
              >
                <Rocket className="h-4 w-4" />
                <span>🚀 Publikasikan Event Sekarang</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* GitHub-style Type to Confirm Modal for Publishing Event */}
      <ConfirmActionModal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        onConfirm={() => handleSaveAction(true)}
        title="Konfirmasi Publikasi Event"
        description={`Anda akan mempublikasikan event "${title || 'Event Ini'}". Setelah dipublikasikan, tiket akan aktif dijual kepada publik di platform RamaiKan.`}
        expectedPhrase={`saya yakin mempublikasikan event "${title}"`}
        confirmButtonLabel="Publikasikan Event"
        variant="primary"
        isLoading={isSubmitting}
      />
    </div>
  );
};
