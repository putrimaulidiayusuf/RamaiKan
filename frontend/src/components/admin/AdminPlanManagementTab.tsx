import { useState, useEffect } from 'react';
import {
  Plus, Edit3, Trash2, CheckCircle2, XCircle,
  Calendar, Store, Zap,
  RefreshCw, X, AlertCircle
} from 'lucide-react';
import { adminPlanService, type AdminPlanModel } from '../../api/adminPlanService';
import { formatCurrency } from '../../utils';

export default function AdminPlanManagementTab() {
  const [plans, setPlans] = useState<AdminPlanModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<'ORGANIZER' | 'VENDOR'>('ORGANIZER');
  const [editingPlan, setEditingPlan] = useState<AdminPlanModel | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const data = await adminPlanService.listPlans();
      setPlans(data || []);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat daftar paket';
      setFeedback({ type: 'error', message: msg });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const showSuccess = (msg: string) => {
    setFeedback({ type: 'success', message: msg });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleToggleStatus = async (plan: AdminPlanModel) => {
    const nextStatus = plan.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await adminPlanService.updatePlanStatus(plan.id, nextStatus);
      showSuccess(`Status paket ${plan.name} berhasil diubah menjadi ${nextStatus}`);
      fetchPlans();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengubah status';
      setFeedback({ type: 'error', message: msg });
    }
  };

  const handleDeletePlan = async (plan: AdminPlanModel) => {
    if (!window.confirm(`Yakin ingin menghapus paket "${plan.name}"?`)) return;
    try {
      await adminPlanService.deletePlan(plan.id);
      showSuccess(`Paket ${plan.name} berhasil dihapus`);
      fetchPlans();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menghapus paket';
      setFeedback({ type: 'error', message: msg });
    }
  };

  const filteredPlans = plans.filter((p) => p.accountType === selectedType);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-orange-600 via-amber-600 to-red-600 p-6 sm:p-7 text-white shadow-xl shadow-orange-600/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 backdrop-blur-md">
              <Zap className="w-3.5 h-3.5" /> Entitlement & Dynamic Limit Engine
            </div>
            <h1 className="text-2xl sm:text-3xl font-black mt-2 tracking-tight">
              Manajemen Paket & Limit Platform
            </h1>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl mt-1 leading-relaxed">
              Konfigurasi harga, kuota limit (Event, Staff, Peserta, Gate, Booth, Produk), dan fitur untuk akun Penyelenggara & Vendor secara real-time.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreateOpen(true)}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-white text-orange-700 text-xs font-black shadow-lg hover:bg-orange-50 active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Buat Paket Baru</span>
            </button>
          </div>
        </div>
      </div>

      {/* Feedback Toast */}
      {feedback && (
        <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center justify-between transition-all ${
          feedback.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
            : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400'
        }`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Account Type Tabs */}
      <div className="flex items-center justify-between">
        <div className="inline-flex p-1.5 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10">
          <button
            onClick={() => setSelectedType('ORGANIZER')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
              selectedType === 'ORGANIZER'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Paket Penyelenggara (Organizer)</span>
          </button>
          <button
            onClick={() => setSelectedType('VENDOR')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
              selectedType === 'VENDOR'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Paket Tenant & Merchant (Vendor)</span>
          </button>
        </div>

        <button
          onClick={fetchPlans}
          className="p-2.5 rounded-xl border border-stone-200 dark:border-white/10 hover:bg-stone-50 dark:hover:bg-white/5 text-stone-600 dark:text-slate-400 transition-colors"
          title="Muat Ulang Data"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Plans Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-96 rounded-3xl bg-stone-100 dark:bg-white/5" />
          ))}
        </div>
      ) : filteredPlans.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-stone-500">
          Belum ada paket terdaftar untuk kategori ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {filteredPlans.map((plan) => (
            <div
              key={plan.id}
              className={`relative rounded-3xl p-6 flex flex-col justify-between border transition-all ${
                plan.status === 'ACTIVE'
                  ? 'bg-white dark:bg-[#140608] border-stone-200 dark:border-white/15 shadow-lg shadow-orange-950/5'
                  : 'bg-stone-50 dark:bg-black/30 border-stone-200 dark:border-white/5 opacity-70'
              }`}
            >
              {/* Badge & Status */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-black text-[#EC5B13] bg-orange-500/10 px-2.5 py-0.5 rounded-full">
                      {plan.code}
                    </span>
                    {plan.badge && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => handleToggleStatus(plan)}
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all ${
                      plan.status === 'ACTIVE'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                        : 'bg-stone-200 dark:bg-white/10 text-stone-600 dark:text-slate-400'
                    }`}
                  >
                    {plan.status === 'ACTIVE' ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    <span>{plan.status}</span>
                  </button>
                </div>

                <div className="mt-4">
                  <h3 className="text-xl font-black text-stone-900 dark:text-white">{plan.name}</h3>
                  <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 line-clamp-2">{plan.tagline}</p>
                </div>

                {/* Price Display */}
                <div className="mt-4 pt-4 border-t border-stone-200/80 dark:border-white/10 flex items-baseline gap-1.5">
                  <span className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white">
                    {formatCurrency(plan.priceMonthly)}
                  </span>
                  <span className="text-xs text-stone-500 dark:text-slate-400 font-semibold">/ bulan</span>
                </div>

                {/* Limits Matrix */}
                <div className="mt-4 p-4 rounded-2xl bg-stone-50 dark:bg-white/5 border border-stone-200/80 dark:border-white/10 space-y-2 text-xs">
                  <div className="text-[10px] font-black uppercase tracking-wider text-stone-500 dark:text-slate-400">
                    Batas Kuota Operasional:
                  </div>

                  {plan.accountType === 'ORGANIZER' ? (
                    <>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">📅 Maksimal Event:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxEvents <= 0 ? 'Unlimited (∞)' : `${plan.maxEvents} Event`}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">🎟️ Kapasitas Peserta/Event:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxPaxPerEvent <= 0 ? 'Unlimited (∞)' : `${plan.maxPaxPerEvent.toLocaleString()} Pax`}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">📱 Akun Staf Gate:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxStaff <= 0 ? 'Unlimited (∞)' : `${plan.maxStaff} Staf`}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">🚪 Pintu Gate Masuk:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxGates <= 0 ? 'Unlimited (∞)' : `${plan.maxGates} Pintu`}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">🎪 Mitra Tenant/Vendor:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxVendors <= 0 ? 'Unlimited (∞)' : `${plan.maxVendors} Vendor`}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">🎪 Maksimal Booth/Stan:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxBooths <= 0 ? 'Unlimited (∞)' : `${plan.maxBooths} Booth`}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">💳 Akun Kasir POS:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxStaff <= 0 ? 'Unlimited (∞)' : `${plan.maxStaff} Kasir`}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">📦 Katalog Menu/Produk:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxProducts <= 0 ? 'Unlimited (∞)' : `${plan.maxProducts} Item`}</span>
                      </div>
                      <div className="flex justify-between font-semibold">
                        <span className="text-stone-600 dark:text-slate-400">🚪 Staf Gate Tenant:</span>
                        <span className="font-bold text-stone-900 dark:text-white">{plan.maxGates <= 0 ? 'Unlimited (∞)' : `${plan.maxGates} Gate`}</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 pt-4 border-t border-stone-200/80 dark:border-white/10 flex items-center gap-2">
                <button
                  onClick={() => setEditingPlan(plan)}
                  className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-orange-600/20 hover:brightness-110 active:scale-95 transition-all"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Limit & Harga</span>
                </button>
                <button
                  onClick={() => handleDeletePlan(plan)}
                  className="p-2.5 rounded-xl border border-red-200 dark:border-red-900/40 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                  title="Hapus Paket"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Plan Modal */}
      {editingPlan && (
        <PlanFormModal
          isOpen={true}
          onClose={() => setEditingPlan(null)}
          plan={editingPlan}
          onSaved={() => {
            setEditingPlan(null);
            showSuccess('Paket berhasil diperbarui!');
            fetchPlans();
          }}
        />
      )}

      {/* Create Plan Modal */}
      {isCreateOpen && (
        <PlanFormModal
          isOpen={true}
          onClose={() => setIsCreateOpen(false)}
          defaultType={selectedType}
          onSaved={() => {
            setIsCreateOpen(false);
            showSuccess('Paket baru berhasil dibuat!');
            fetchPlans();
          }}
        />
      )}
    </div>
  );
}

interface PlanFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan?: AdminPlanModel;
  defaultType?: 'ORGANIZER' | 'VENDOR';
  onSaved: () => void;
}

function PlanFormModal({ isOpen, onClose, plan, defaultType, onSaved }: PlanFormModalProps) {
  const [formData, setFormData] = useState({
    accountType: plan?.accountType || defaultType || 'ORGANIZER',
    code: plan?.code || '',
    name: plan?.name || '',
    tagline: plan?.tagline || '',
    priceMonthly: plan?.priceMonthly || 0,
    durationMonths: plan?.durationMonths || 1,
    discountPercent: plan?.discountPercent || 0,
    maxEvents: plan?.maxEvents ?? 3,
    maxPaxPerEvent: plan?.maxPaxPerEvent ?? 500,
    maxStaff: plan?.maxStaff ?? 3,
    maxVenues: plan?.maxVenues ?? 1,
    maxGates: plan?.maxGates ?? 2,
    maxVendors: plan?.maxVendors ?? 5,
    maxBooths: plan?.maxBooths ?? 1,
    maxProducts: plan?.maxProducts ?? 30,
    storageGb: plan?.storageGb ?? 5,
    features: plan?.features ? plan.features.split(',') : [],
    badge: plan?.badge || '',
    isPopular: plan?.isPopular || false,
    displayOrder: plan?.displayOrder || 1,
    status: plan?.status || 'ACTIVE',
  });

  const [featureInput, setFeatureInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (plan) {
        // Update existing plan
        await adminPlanService.updatePlan(plan.id, {
          name: formData.name,
          tagline: formData.tagline,
          priceMonthly: Number(formData.priceMonthly),
          maxEvents: Number(formData.maxEvents),
          maxPaxPerEvent: Number(formData.maxPaxPerEvent),
          maxStaff: Number(formData.maxStaff),
          maxVenues: Number(formData.maxVenues),
          maxGates: Number(formData.maxGates),
          maxVendors: Number(formData.maxVendors),
          maxBooths: Number(formData.maxBooths),
          maxProducts: Number(formData.maxProducts),
          storageGb: Number(formData.storageGb),
          features: formData.features.join(','),
          badge: formData.badge,
          isPopular: formData.isPopular,
          displayOrder: Number(formData.displayOrder),
          status: formData.status as 'ACTIVE' | 'INACTIVE',
        });
      } else {
        // Create new plan
        await adminPlanService.createPlan({
          ...formData,
          priceMonthly: Number(formData.priceMonthly),
          maxEvents: Number(formData.maxEvents),
          maxPaxPerEvent: Number(formData.maxPaxPerEvent),
          maxStaff: Number(formData.maxStaff),
          maxVenues: Number(formData.maxVenues),
          maxGates: Number(formData.maxGates),
          maxVendors: Number(formData.maxVendors),
          maxBooths: Number(formData.maxBooths),
          maxProducts: Number(formData.maxProducts),
          storageGb: Number(formData.storageGb),
        });
      }
      onSaved();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan paket';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const addFeature = () => {
    if (!featureInput.trim()) return;
    setFormData({
      ...formData,
      features: [...formData.features, featureInput.trim()],
    });
    setFeatureInput('');
  };

  const removeFeature = (idx: number) => {
    setFormData({
      ...formData,
      features: formData.features.filter((_, i) => i !== idx),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/15 p-6 sm:p-8 shadow-2xl max-h-[92vh] overflow-y-auto text-stone-900 dark:text-white">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-stone-100 hover:bg-stone-200 dark:bg-white/10 dark:hover:bg-white/20 text-stone-500 hover:text-stone-900 dark:text-slate-400 dark:hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-xl font-black">
          {plan ? `Edit Paket: ${plan.name}` : 'Buat Paket Langganan Baru'}
        </h3>
        <p className="text-xs text-stone-500 dark:text-slate-400 mt-1">
          Perubahan pada kuota dan harga paket akan otomatis tersinkronisasi ke seluruh aplikasi secara instan.
        </p>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-bold mb-1">Tipe Akun</label>
              <select
                disabled={!!plan}
                value={formData.accountType}
                onChange={(e) => setFormData({ ...formData, accountType: e.target.value as 'ORGANIZER' | 'VENDOR' })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 bg-stone-50 dark:bg-black/40 text-stone-900 dark:text-white"
              >
                <option value="ORGANIZER">ORGANIZER (Penyelenggara)</option>
                <option value="VENDOR">VENDOR (Tenant / Merchant)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold mb-1">Kode Unik Paket (Uppercase)</label>
              <input
                type="text"
                disabled={!!plan}
                placeholder="Contoh: ORGANIZER_CUSTOM"
                value={formData.code}
                onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 bg-stone-50 dark:bg-black/40 text-stone-900 dark:text-white font-mono"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">Nama Tampilan Paket</label>
              <input
                type="text"
                placeholder="Contoh: Pro Festival Scale"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 bg-stone-50 dark:bg-black/40 text-stone-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block font-bold mb-1">Harga Bulanan (IDR)</label>
              <input
                type="number"
                placeholder="Contoh: 799000"
                value={formData.priceMonthly}
                onChange={(e) => setFormData({ ...formData, priceMonthly: Number(e.target.value) })}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 bg-stone-50 dark:bg-black/40 text-stone-900 dark:text-white font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold mb-1">Tagline / Deskripsi Singkat</label>
            <input
              type="text"
              placeholder="Contoh: Solusi lengkap festival multi-booth..."
              value={formData.tagline}
              onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 bg-stone-50 dark:bg-black/40 text-stone-900 dark:text-white"
            />
          </div>

          {/* Quota Limit Fields */}
          <div className="p-4 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10 space-y-3">
            <div className="font-black text-stone-900 dark:text-white">Batas Kuota (-1 untuk Unlimited):</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {formData.accountType === 'ORGANIZER' ? (
                <>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Event</label>
                    <input
                      type="number"
                      value={formData.maxEvents}
                      onChange={(e) => setFormData({ ...formData, maxEvents: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Pax / Event</label>
                    <input
                      type="number"
                      value={formData.maxPaxPerEvent}
                      onChange={(e) => setFormData({ ...formData, maxPaxPerEvent: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Staf Gate</label>
                    <input
                      type="number"
                      value={formData.maxStaff}
                      onChange={(e) => setFormData({ ...formData, maxStaff: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Pintu Gate</label>
                    <input
                      type="number"
                      value={formData.maxGates}
                      onChange={(e) => setFormData({ ...formData, maxGates: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Vendor Tenant</label>
                    <input
                      type="number"
                      value={formData.maxVendors}
                      onChange={(e) => setFormData({ ...formData, maxVendors: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Booth</label>
                    <input
                      type="number"
                      value={formData.maxBooths}
                      onChange={(e) => setFormData({ ...formData, maxBooths: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Kasir POS</label>
                    <input
                      type="number"
                      value={formData.maxStaff}
                      onChange={(e) => setFormData({ ...formData, maxStaff: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1 text-stone-600 dark:text-slate-300">Max Produk / Menu</label>
                    <input
                      type="number"
                      value={formData.maxProducts}
                      onChange={(e) => setFormData({ ...formData, maxProducts: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 dark:border-white/10 bg-white dark:bg-black/40 text-stone-900 dark:text-white"
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Features Builder */}
          <div>
            <label className="block font-bold mb-1">Daftar Fitur Unggulan</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                placeholder="Tambah poin fitur (contoh: Dukungan Prioritas 24/7)..."
                value={featureInput}
                onChange={(e) => setFeatureInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addFeature();
                  }
                }}
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 bg-stone-50 dark:bg-black/40 text-stone-900 dark:text-white"
              />
              <button
                type="button"
                onClick={addFeature}
                className="px-4 py-2.5 rounded-xl bg-orange-600 text-white font-bold hover:bg-orange-700"
              >
                Tambah
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {formData.features.map((feat, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-slate-300 text-xs"
                >
                  <span>{feat}</span>
                  <button type="button" onClick={() => removeFeature(idx)} className="hover:text-red-500">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="pt-4 flex justify-end gap-3 border-t border-stone-200 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl border border-stone-300 dark:border-white/10 text-xs font-bold text-stone-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-bold shadow-lg shadow-orange-600/30 hover:brightness-110 active:scale-95 disabled:opacity-50"
            >
              {loading ? 'Menyimpan...' : 'Simpan Konfigurasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
