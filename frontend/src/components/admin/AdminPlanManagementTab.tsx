import { useState, useEffect } from 'react';
import {
  Zap,
  RefreshCw,
  X,
  ShieldCheck,
  Info,
  DollarSign,
  Sliders,
  Plus,
  Trash2,
  Sparkles,
  Save,
  CheckCircle,
  Tag,
  Calendar,
  Ticket,
  Users,
  QrCode,
  Store,
  MapPin,
  BarChart3,
  CreditCard,
  Layers,
  Bot,
  Percent,
} from 'lucide-react';
import {
  adminPricingService,
  type CustomPricingConfigModel,
  type EventCategoryModel,
} from '../../api/adminPricingService';
import { formatCurrency } from '../../utils';

interface AdminPlanManagementTabProps {
  onPlansChange?: () => void;
}

export default function AdminPlanManagementTab({ onPlansChange }: AdminPlanManagementTabProps = {}) {
  const [activeSubTab, setActiveSubTab] = useState<'RATES' | 'ADDONS' | 'STEPS' | 'DISCOUNTS' | 'CATEGORIES'>('RATES');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Pricing Config state
  const [config, setConfig] = useState<CustomPricingConfigModel | null>(null);
  const [categories, setCategories] = useState<EventCategoryModel[]>([]);

  // Category Modal State
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatIcon, setNewCatIcon] = useState('🎪');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  // Simulator state for live preview
  const [simEvents, setSimEvents] = useState(5);
  const [simTickets, setSimTickets] = useState(1000);
  const [simStaff, setSimStaff] = useState(5);
  const [simGates, setSimGates] = useState(2);
  const [simVendors, setSimVendors] = useState(5);
  const [simVenues, setSimVenues] = useState(2);
  const [simDuration, setSimDuration] = useState<1 | 3 | 6 | 12>(1);
  const [simSeatMap, setSimSeatMap] = useState(true);
  const [simWaitingRoom, setSimWaitingRoom] = useState(false);
  const [simCashless, setSimCashless] = useState(true);
  const [simAnalytics, setSimAnalytics] = useState(false);
  const [simAIChatbot, setSimAIChatbot] = useState(false);

  const fetchPricingConfig = async () => {
    setLoading(true);
    try {
      const data = await adminPricingService.getPricingConfig();
      if (data && data.config) {
        setConfig(data.config);
        setCategories(data.categories || []);
      }
      onPlansChange?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat data konfigurasi pricing';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPricingConfig();
  }, []);

  const showSuccess = (msg: string) => {
    setFeedback({ type: 'success', message: msg });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleSaveConfig = async () => {
    if (!config) return;
    setSaving(true);
    try {
      const res = await adminPricingService.updatePricingConfig(config);
      setConfig(res.config);
      setCategories(res.categories || []);
      showSuccess('Tarif dan konfigurasi custom plan berhasil disimpan & langsung aktif di Landing Page!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) {
      setFeedback({ type: 'error', message: 'Nama kategori wajib diisi' });
      return;
    }
    setAddingCat(true);
    try {
      const res = await adminPricingService.addEventCategory({
        name: newCatName.trim(),
        icon: newCatIcon.trim() || '🎪',
        description: newCatDesc.trim() || 'Kategori event pilihan RamaiKan',
      });
      setCategories(res.categories || []);
      if (res.config) setConfig(res.config);
      showSuccess(`Kategori "${newCatName}" berhasil ditambahkan ke sistem!`);
      setNewCatName('');
      setNewCatIcon('🎪');
      setNewCatDesc('');
      setShowAddCategoryModal(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menambahkan kategori';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setAddingCat(false);
    }
  };

  const handleDeleteCategory = async (cat: EventCategoryModel) => {
    if (categories.length <= 1) {
      setFeedback({ type: 'error', message: 'Minimal harus tersisa 1 kategori event di sistem' });
      return;
    }
    if (!confirm(`Apakah Anda yakin ingin menghapus kategori "${cat.name}"?`)) return;

    try {
      const res = await adminPricingService.deleteEventCategory(cat.id);
      setCategories(res.categories || []);
      if (res.config) setConfig(res.config);
      showSuccess(`Kategori "${cat.name}" berhasil dihapus.`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus kategori';
      setFeedback({ type: 'error', message: msg });
    }
  };

  // Calculation for live simulation
  const calcSim = () => {
    if (!config) return { monthly: 0, total: 0, discount: 0 };
    const base = Number(config.baseMonthlyPrice) || 0;
    const events = simEvents * (Number(config.ratePerEvent) || 0);
    const batchSize = Number(config.ticketBatchSize) || 100;
    const ticketBatches = Math.ceil(simTickets / batchSize);
    const tickets = ticketBatches * (Number(config.ratePerTicketBatch) || 0);
    const staff = simStaff * (Number(config.ratePerStaff) || 0);
    const gates = simGates * (Number(config.ratePerGate) || 0);
    const vendors = simVendors * (Number(config.ratePerVendor) || 0);
    const venues = simVenues * (Number(config.ratePerVenue) || 0);

    let addons = 0;
    if (simSeatMap) addons += Number(config.rateSeatMap) || 0;
    if (simWaitingRoom) addons += Number(config.rateWaitingRoom) || 0;
    if (simCashless) addons += Number(config.rateCashless) || 0;
    if (simAnalytics) addons += Number(config.rateAnalytics) || 0;
    if (simAIChatbot) addons += Number(config.rateAIChatbot) || 0;

    const monthly = base + events + tickets + staff + gates + vendors + venues + addons;

    let discountRate = 0;
    if (simDuration === 3) discountRate = Number(config.discount3Months) || 0;
    else if (simDuration === 6) discountRate = Number(config.discount6Months) || 0;
    else if (simDuration === 12) discountRate = Number(config.discount12Months) || 0;

    const normalTotal = monthly * simDuration;
    const discount = Math.round(normalTotal * discountRate);
    const total = normalTotal - discount;

    return { monthly, total, discount, discountRate };
  };

  const simResult = calcSim();

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#EC5B13] via-[#F97316] to-[#DC2626] p-6 sm:p-7 text-white shadow-xl shadow-orange-600/15">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse" />
              <Zap className="w-3.5 h-3.5" /> Super Admin Pricing Control
            </div>
            <h1 className="text-2xl sm:text-3xl font-black mt-2 tracking-tight">
              Manajemen Tarif & Aturan Custom Plan
            </h1>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl mt-1 leading-relaxed">
              Atur tarif dasar, tarif per unit resource (Event, Tiket, Staff, Gate, Vendor, Venue), biaya add-on, kelipatan stepper, diskon durasi, dan kelola kategori event global secara dinamis.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={fetchPricingConfig}
              className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 backdrop-blur-md text-white transition-all cursor-pointer"
              title="Muat Ulang Konfigurasi"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleSaveConfig}
              disabled={saving || loading || !config}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-stone-900 hover:bg-stone-100 active:scale-95 text-xs font-black shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <Save className={`w-4 h-4 text-[#EC5B13] ${saving ? 'animate-spin' : ''}`} />
              <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Rules Notice */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent border border-amber-500/20 text-xs text-stone-700 dark:text-slate-300 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-stone-900 dark:text-white">
            Prinsip Desain Pricing RamaiKan:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-stone-600 dark:text-slate-400">
            <li><strong>Landing Page RamaiKan:</strong> 100% menggunakan <strong>Custom Package Builder</strong> interaktif (penyelenggara merancang kapasitas sesuai kebutuhan dan bayar langsung via Midtrans).</li>
            <li><strong>Kategori Event Global:</strong> Bebas & tidak dibatasi. Penambahan kategori di tab &quot;Kategori Event&quot; akan otomatis tersedia sebagai opsi di seluruh sistem tanpa membatasi kuota organizer.</li>
          </ul>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between transition-all ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
              : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400'
          }`}
        >
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Sub Tab Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <div className="inline-flex p-1.5 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10">
          <button
            onClick={() => setActiveSubTab('RATES')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'RATES'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Tarif Dasar & Unit</span>
          </button>

          <button
            onClick={() => setActiveSubTab('ADDONS')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'ADDONS'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tarif Add-on Fitur</span>
          </button>

          <button
            onClick={() => setActiveSubTab('STEPS')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'STEPS'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Kelipatan & Batas Stepper</span>
          </button>

          <button
            onClick={() => setActiveSubTab('DISCOUNTS')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'DISCOUNTS'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Percent className="w-3.5 h-3.5" />
            <span>Diskon Durasi</span>
          </button>

          <button
            onClick={() => setActiveSubTab('CATEGORIES')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              activeSubTab === 'CATEGORIES'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            <span>Kategori Event ({categories.length})</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading || !config ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-44 rounded-3xl bg-stone-100 dark:bg-white/5" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left / Center 2 Columns: Settings Editor */}
          <div className="lg:col-span-2 space-y-6">
            {/* SUB-TAB 1: RATES */}
            {activeSubTab === 'RATES' && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-black text-stone-900 dark:text-white flex items-center gap-2">
                      <DollarSign className="w-4 h-4 text-[#EC5B13]" />
                      Tarif Dasar & Per-Unit Resource
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                      Nilai harga per bulan (IDR) untuk setiap unit kapasitas yang dipilih oleh penyelenggara.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Base Fee */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span>Tarif Dasar Platform (Base Monthly)</span>
                      <span className="text-[10px] text-stone-500">/ bulan</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={config.baseMonthlyPrice}
                        onChange={(e) => setConfig({ ...config, baseMonthlyPrice: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Rate per Event */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-orange-500" /> Tarif per Kuota Event</span>
                      <span className="text-[10px] text-stone-500">/ event / bln</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={config.ratePerEvent}
                        onChange={(e) => setConfig({ ...config, ratePerEvent: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Rate per Ticket Batch */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1"><Ticket className="w-3.5 h-3.5 text-amber-500" /> Tarif per Kelipatan Tiket</span>
                      <span className="text-[10px] text-stone-500">per {config.ticketBatchSize || 100} pax</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={config.ratePerTicketBatch}
                        onChange={(e) => setConfig({ ...config, ratePerTicketBatch: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Rate per Staff */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5 text-blue-500" /> Tarif per Akun Gate Staff</span>
                      <span className="text-[10px] text-stone-500">/ staff / bln</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={config.ratePerStaff}
                        onChange={(e) => setConfig({ ...config, ratePerStaff: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Rate per Gate */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1"><QrCode className="w-3.5 h-3.5 text-emerald-500" /> Tarif per Gate Scanner</span>
                      <span className="text-[10px] text-stone-500">/ gate / bln</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={config.ratePerGate}
                        onChange={(e) => setConfig({ ...config, ratePerGate: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Rate per Vendor */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1"><Store className="w-3.5 h-3.5 text-purple-500" /> Tarif per Slot Vendor (Tenant)</span>
                      <span className="text-[10px] text-stone-500">/ vendor / bln</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={config.ratePerVendor}
                        onChange={(e) => setConfig({ ...config, ratePerVendor: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Rate per Venue */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-rose-500" /> Tarif per Slot Venue (Lokasi)</span>
                      <span className="text-[10px] text-stone-500">/ venue / bln</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={config.ratePerVenue}
                        onChange={(e) => setConfig({ ...config, ratePerVenue: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 2: ADDONS */}
            {activeSubTab === 'ADDONS' && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-6">
                <div>
                  <h2 className="text-base font-black text-stone-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#EC5B13]" />
                    Tarif Add-on Fitur Eksklusif
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                    Biaya berlangganan per bulan untuk fitur tambahan yang dapat diaktifkan penyelenggara.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Seat Map */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><Layers className="w-3.5 h-3.5 text-orange-500" /> Interactive Seat Map Designer</span>
                      <span className="text-[10px] text-stone-500">/ bulan</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={config.rateSeatMap}
                        onChange={(e) => setConfig({ ...config, rateSeatMap: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Waiting Room */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><Zap className="w-3.5 h-3.5 text-amber-500" /> Virtual Queue Ticket War</span>
                      <span className="text-[10px] text-stone-500">/ bulan</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={config.rateWaitingRoom}
                        onChange={(e) => setConfig({ ...config, rateWaitingRoom: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Cashless */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5 text-emerald-500" /> Cashless POS & Top-up Wristband</span>
                      <span className="text-[10px] text-stone-500">/ bulan</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={config.rateCashless}
                        onChange={(e) => setConfig({ ...config, rateCashless: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Analytics */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5 text-blue-500" /> Advanced Analytics & Export</span>
                      <span className="text-[10px] text-stone-500">/ bulan</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={config.rateAnalytics}
                        onChange={(e) => setConfig({ ...config, rateAnalytics: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>

                  {/* AI Chatbot */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-1.5">
                    <label className="text-[11px] font-bold text-stone-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><Bot className="w-3.5 h-3.5 text-purple-500" /> AI Customer Service & Broadcast</span>
                      <span className="text-[10px] text-stone-500">/ bulan</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">Rp</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={config.rateAIChatbot}
                        onChange={(e) => setConfig({ ...config, rateAIChatbot: Number(e.target.value) })}
                        className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs font-bold text-stone-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 3: STEPS & BOUNDS */}
            {activeSubTab === 'STEPS' && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-6">
                <div>
                  <h2 className="text-base font-black text-stone-900 dark:text-white flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#EC5B13]" />
                    Kelipatan (Step) & Batas Min/Maks Stepper
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                    Tentukan angka kelipatan penambahan serta batas minimal dan maksimal untuk slider/stepper di Landing Page.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Event Steps & Bounds */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-3">
                    <div className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-orange-500" /> Pengaturan Kuota Event
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-stone-500">Min</label>
                        <input
                          type="number"
                          value={config.minEvents}
                          onChange={(e) => setConfig({ ...config, minEvents: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Maks</label>
                        <input
                          type="number"
                          value={config.maxEvents}
                          onChange={(e) => setConfig({ ...config, maxEvents: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500 font-bold text-orange-500">Kelipatan</label>
                        <input
                          type="number"
                          value={config.stepEvents}
                          onChange={(e) => setConfig({ ...config, stepEvents: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-orange-500/50 font-bold text-orange-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Ticket Steps & Bounds */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-3">
                    <div className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                      <Ticket className="w-3.5 h-3.5 text-amber-500" /> Pengaturan Kuota Tiket
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-stone-500">Min</label>
                        <input
                          type="number"
                          value={config.minTickets}
                          onChange={(e) => setConfig({ ...config, minTickets: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Maks</label>
                        <input
                          type="number"
                          value={config.maxTickets}
                          onChange={(e) => setConfig({ ...config, maxTickets: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500 font-bold text-amber-500">Kelipatan (Pax)</label>
                        <input
                          type="number"
                          value={config.stepTickets}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setConfig({ ...config, stepTickets: val, ticketBatchSize: val });
                          }}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-amber-500/50 font-bold text-amber-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Staff Steps & Bounds */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-3">
                    <div className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-blue-500" /> Gate Staff Akun
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-stone-500">Min</label>
                        <input
                          type="number"
                          value={config.minStaff}
                          onChange={(e) => setConfig({ ...config, minStaff: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Maks</label>
                        <input
                          type="number"
                          value={config.maxStaff}
                          onChange={(e) => setConfig({ ...config, maxStaff: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500 font-bold text-blue-500">Kelipatan</label>
                        <input
                          type="number"
                          value={config.stepStaff}
                          onChange={(e) => setConfig({ ...config, stepStaff: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-blue-500/50 font-bold text-blue-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Gates Steps & Bounds */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-3">
                    <div className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                      <QrCode className="w-3.5 h-3.5 text-emerald-500" /> Gate Scanner
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-stone-500">Min</label>
                        <input
                          type="number"
                          value={config.minGates}
                          onChange={(e) => setConfig({ ...config, minGates: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Maks</label>
                        <input
                          type="number"
                          value={config.maxGates}
                          onChange={(e) => setConfig({ ...config, maxGates: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500 font-bold text-emerald-500">Kelipatan</label>
                        <input
                          type="number"
                          value={config.stepGates}
                          onChange={(e) => setConfig({ ...config, stepGates: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-emerald-500/50 font-bold text-emerald-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Vendor Steps & Bounds */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-3">
                    <div className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                      <Store className="w-3.5 h-3.5 text-purple-500" /> Vendor Slot
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-stone-500">Min</label>
                        <input
                          type="number"
                          value={config.minVendors}
                          onChange={(e) => setConfig({ ...config, minVendors: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Maks</label>
                        <input
                          type="number"
                          value={config.maxVendors}
                          onChange={(e) => setConfig({ ...config, maxVendors: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500 font-bold text-purple-500">Kelipatan</label>
                        <input
                          type="number"
                          value={config.stepVendors}
                          onChange={(e) => setConfig({ ...config, stepVendors: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-purple-500/50 font-bold text-purple-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Venue Steps & Bounds */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-3">
                    <div className="text-xs font-black text-stone-900 dark:text-white flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" /> Venue (Lokasi) Slot
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <label className="text-[10px] text-stone-500">Min</label>
                        <input
                          type="number"
                          value={config.minVenues}
                          onChange={(e) => setConfig({ ...config, minVenues: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Maks</label>
                        <input
                          type="number"
                          value={config.maxVenues}
                          onChange={(e) => setConfig({ ...config, maxVenues: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 font-bold"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500 font-bold text-rose-500">Kelipatan</label>
                        <input
                          type="number"
                          value={config.stepVenues}
                          onChange={(e) => setConfig({ ...config, stepVenues: Number(e.target.value) })}
                          className="w-full p-1.5 rounded-lg bg-white dark:bg-stone-900 border border-rose-500/50 font-bold text-rose-600"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 4: DISCOUNTS */}
            {activeSubTab === 'DISCOUNTS' && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-6">
                <div>
                  <h2 className="text-base font-black text-stone-900 dark:text-white flex items-center gap-2">
                    <Percent className="w-4 h-4 text-[#EC5B13]" />
                    Diskon Durasi Berlangganan
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                    Atur persentase potongan harga otomatis untuk pembelian jangka panjang (3, 6, dan 12 bulan).
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* 3 Months */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                    <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                      Diskon 3 Bulan
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={Math.round((config.discount3Months || 0) * 100)}
                        onChange={(e) => setConfig({ ...config, discount3Months: Number(e.target.value) / 100 })}
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-sm font-black text-stone-900 dark:text-white"
                      />
                      <span className="text-sm font-black text-stone-500">%</span>
                    </div>
                  </div>

                  {/* 6 Months */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                    <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                      Diskon 6 Bulan
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={Math.round((config.discount6Months || 0) * 100)}
                        onChange={(e) => setConfig({ ...config, discount6Months: Number(e.target.value) / 100 })}
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-sm font-black text-stone-900 dark:text-white"
                      />
                      <span className="text-sm font-black text-stone-500">%</span>
                    </div>
                  </div>

                  {/* 12 Months */}
                  <div className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2">
                    <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                      Diskon 12 Bulan (1 Tahun)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="1"
                        value={Math.round((config.discount12Months || 0) * 100)}
                        onChange={(e) => setConfig({ ...config, discount12Months: Number(e.target.value) / 100 })}
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-sm font-black text-stone-900 dark:text-white"
                      />
                      <span className="text-sm font-black text-stone-500">%</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* SUB-TAB 5: CATEGORIES */}
            {activeSubTab === 'CATEGORIES' && (
              <div className="p-6 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-black text-stone-900 dark:text-white flex items-center gap-2">
                      <Tag className="w-4 h-4 text-[#EC5B13]" />
                      Kategori Event Global (Unlimited & Bebas)
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                      Daftar kategori event yang dapat dipilih oleh seluruh organizer tanpa batasan kuota.
                    </p>
                  </div>

                  <button
                    onClick={() => setShowAddCategoryModal(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-black shadow-md hover:opacity-95 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Kategori</span>
                  </button>
                </div>

                {/* Categories Cards List */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {categories.map((cat) => (
                    <div
                      key={cat.id}
                      className="p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 flex items-start justify-between gap-3 group hover:border-[#EC5B13]/40 transition-all"
                    >
                      <div className="flex items-start gap-3">
                        <div className="text-2xl p-2 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-white/10 shadow-sm">
                          {cat.icon || '🎪'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-black text-stone-900 dark:text-white">
                              {cat.name}
                            </h3>
                            <span className="font-mono text-[9px] text-stone-500 uppercase px-1.5 py-0.5 rounded bg-stone-200 dark:bg-white/10">
                              {cat.id}
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 line-clamp-2">
                            {cat.description || 'Kategori resmi acara RamaiKan'}
                          </p>
                        </div>
                      </div>

                      <button
                        onClick={() => handleDeleteCategory(cat)}
                        className="p-2 rounded-xl text-stone-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                        title="Hapus Kategori"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Live Simulator Preview */}
          <div className="space-y-6">
            <div className="p-6 rounded-3xl bg-gradient-to-b from-stone-900 via-stone-900 to-black text-white border border-stone-800 shadow-xl space-y-5">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-gradient-to-tr from-[#EC5B13] to-amber-500 text-white shadow-md">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black tracking-tight">Simulasi Kalkulator</h3>
                    <p className="text-[10px] text-stone-400">Pratinjau perhitungan Landing Page</p>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">
                  LIVE
                </span>
              </div>

              {/* Capacity Steppers in Simulator */}
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-stone-300 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-orange-400" /> Event
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSimEvents(Math.max(config.minEvents || 1, simEvents - (config.stepEvents || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold w-6 text-center">{simEvents}</span>
                    <button
                      onClick={() => setSimEvents(Math.min(config.maxEvents || 100, simEvents + (config.stepEvents || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-stone-300 flex items-center gap-1.5">
                    <Ticket className="w-3.5 h-3.5 text-amber-400" /> Tiket/Event
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSimTickets(Math.max(config.minTickets || 100, simTickets - (config.stepTickets || 100)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold w-12 text-center">{simTickets.toLocaleString()}</span>
                    <button
                      onClick={() => setSimTickets(Math.min(config.maxTickets || 50000, simTickets + (config.stepTickets || 100)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-stone-300 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-400" /> Gate Staff
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSimStaff(Math.max(config.minStaff || 1, simStaff - (config.stepStaff || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold w-6 text-center">{simStaff}</span>
                    <button
                      onClick={() => setSimStaff(Math.min(config.maxStaff || 100, simStaff + (config.stepStaff || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-stone-300 flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-emerald-400" /> Gate Scanner
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSimGates(Math.max(config.minGates || 1, simGates - (config.stepGates || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold w-6 text-center">{simGates}</span>
                    <button
                      onClick={() => setSimGates(Math.min(config.maxGates || 50, simGates + (config.stepGates || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-stone-300 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-purple-400" /> Vendor Slot
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSimVendors(Math.max(config.minVendors || 0, simVendors - (config.stepVendors || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold w-6 text-center">{simVendors}</span>
                    <button
                      onClick={() => setSimVendors(Math.min(config.maxVendors || 100, simVendors + (config.stepVendors || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-stone-300 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-400" /> Venue Slot
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSimVenues(Math.max(config.minVenues || 1, simVenues - (config.stepVenues || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="font-mono font-bold w-6 text-center">{simVenues}</span>
                    <button
                      onClick={() => setSimVenues(Math.min(config.maxVenues || 50, simVenues + (config.stepVenues || 1)))}
                      className="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Addons toggles in Simulator */}
              <div className="pt-3 border-t border-white/10 space-y-1.5 text-[11px]">
                <div className="text-[10px] uppercase font-black text-stone-400">Add-on Aktif:</div>
                <div className="grid grid-cols-2 gap-1.5">
                  <label className="flex items-center gap-1.5 cursor-pointer text-stone-300">
                    <input
                      type="checkbox"
                      checked={simSeatMap}
                      onChange={(e) => setSimSeatMap(e.target.checked)}
                      className="rounded border-stone-600 accent-[#EC5B13]"
                    />
                    <span>Seat Map</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-stone-300">
                    <input
                      type="checkbox"
                      checked={simWaitingRoom}
                      onChange={(e) => setSimWaitingRoom(e.target.checked)}
                      className="rounded border-stone-600 accent-[#EC5B13]"
                    />
                    <span>Waiting Room</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-stone-300">
                    <input
                      type="checkbox"
                      checked={simCashless}
                      onChange={(e) => setSimCashless(e.target.checked)}
                      className="rounded border-stone-600 accent-[#EC5B13]"
                    />
                    <span>Cashless POS</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-stone-300">
                    <input
                      type="checkbox"
                      checked={simAnalytics}
                      onChange={(e) => setSimAnalytics(e.target.checked)}
                      className="rounded border-stone-600 accent-[#EC5B13]"
                    />
                    <span>Analytics</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer text-stone-300 col-span-2">
                    <input
                      type="checkbox"
                      checked={simAIChatbot}
                      onChange={(e) => setSimAIChatbot(e.target.checked)}
                      className="rounded border-stone-600 accent-[#EC5B13]"
                    />
                    <span>AI Chatbot Customer Service</span>
                  </label>
                </div>
              </div>

              {/* Duration selector in Simulator */}
              <div className="pt-3 border-t border-white/10 space-y-1.5">
                <div className="text-[10px] uppercase font-black text-stone-400">Pilihan Durasi:</div>
                <div className="grid grid-cols-4 gap-1">
                  {[1, 3, 6, 12].map((dur) => (
                    <button
                      key={dur}
                      onClick={() => setSimDuration(dur as 1 | 3 | 6 | 12)}
                      className={`py-1.5 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                        simDuration === dur
                          ? 'bg-[#EC5B13] text-white'
                          : 'bg-white/10 text-stone-300 hover:bg-white/15'
                      }`}
                    >
                      {dur} Bln
                    </button>
                  ))}
                </div>
              </div>

              {/* Total Calculation Output */}
              <div className="pt-4 border-t border-white/15 space-y-2">
                <div className="flex justify-between items-center text-xs text-stone-400">
                  <span>Estimasi / Bulan:</span>
                  <span className="font-bold text-white">{formatCurrency(simResult.monthly)}</span>
                </div>
                {simResult.discount > 0 && (
                  <div className="flex justify-between items-center text-xs text-emerald-400">
                    <span>Diskon ({Math.round((simResult.discountRate || 0) * 100)}%):</span>
                    <span className="font-bold">- {formatCurrency(simResult.discount)}</span>
                  </div>
                )}
                <div className="p-3 rounded-2xl bg-white/10 border border-white/15 flex justify-between items-center">
                  <div>
                    <div className="text-[10px] text-stone-400 uppercase font-black">Total Tagihan:</div>
                    <div className="text-xl font-black text-white">{formatCurrency(simResult.total)}</div>
                  </div>
                  <div className="text-right">
                    <span className="px-2 py-1 rounded-full text-[10px] font-black bg-orange-500/20 text-orange-300 border border-orange-500/30">
                      {simDuration} Bulan
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Business info box */}
            <div className="p-5 rounded-3xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-xs text-stone-600 dark:text-slate-400 space-y-2">
              <div className="flex items-center gap-2 font-bold text-stone-900 dark:text-white">
                <ShieldCheck className="w-4 h-4 text-emerald-500" />
                <span>Status Integrasi Midtrans</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Setiap kali organizer menekan &quot;Langganan Sekarang&quot; di Landing Page, sistem akan otomatis membuat Snap Token Midtrans berdasarkan kalkulasi tarif aktif di atas.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Add Category Modal */}
      {showAddCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/15 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-stone-200 dark:border-white/10">
              <h3 className="text-base font-black text-stone-900 dark:text-white flex items-center gap-2">
                <Tag className="w-4 h-4 text-[#EC5B13]" />
                Tambah Kategori Event Baru
              </h3>
              <button
                onClick={() => setShowAddCategoryModal(false)}
                className="p-1.5 rounded-xl hover:bg-stone-100 dark:hover:bg-white/10 text-stone-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddCategory} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                  Icon / Emoji
                </label>
                <input
                  type="text"
                  value={newCatIcon}
                  onChange={(e) => setNewCatIcon(e.target.value)}
                  placeholder="e.g. 🎵, 🍔, 🎭, 🎪"
                  className="w-full p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-sm font-bold text-stone-900 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                  Nama Kategori Event <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Festival Teater & Drama"
                  className="w-full p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-sm font-bold text-stone-900 dark:text-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700 dark:text-slate-300">
                  Deskripsi Singkat
                </label>
                <textarea
                  rows={3}
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="e.g. Pertunjukan teater, drama musikal, pentas seni sekolah & monolog"
                  className="w-full p-2.5 rounded-xl bg-stone-50 dark:bg-stone-900 border border-stone-300 dark:border-white/15 text-xs text-stone-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddCategoryModal(false)}
                  className="px-4 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 text-xs font-bold text-stone-600 dark:text-slate-400 hover:bg-stone-100 dark:hover:bg-white/5 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={addingCat || !newCatName.trim()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-black shadow-md hover:opacity-95 cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>{addingCat ? 'Menyimpan...' : 'Simpan Kategori'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
