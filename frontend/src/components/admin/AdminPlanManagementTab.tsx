import { useState, useEffect } from 'react';
import {
  Calendar,
  Store,
  Zap,
  RefreshCw,
  X,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { adminPlanService, type AdminPlanModel } from '../../api/adminPlanService';
import { formatCurrency } from '../../utils';

interface AdminPlanManagementTabProps {
  onPlansChange?: () => void;
}

export default function AdminPlanManagementTab({ onPlansChange }: AdminPlanManagementTabProps = {}) {
  const [plans, setPlans] = useState<AdminPlanModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<'ORGANIZER' | 'VENDOR'>('ORGANIZER');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const data = await adminPlanService.listPlans();
      setPlans(data || []);
      onPlansChange?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat daftar paket sistem';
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
      const msg = err instanceof Error ? err.message : 'Gagal mengubah status paket';
      setFeedback({ type: 'error', message: msg });
    }
  };

  const filteredPlans = plans.filter((p) => p.accountType === selectedType);

  return (
    <div className="space-y-6">
      {/* Header Banner - Read-only System Catalog notice */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-orange-600 via-amber-600 to-red-600 p-6 sm:p-7 text-white shadow-xl shadow-orange-600/15">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/20 backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-emerald-300 animate-pulse" />
              <Zap className="w-3.5 h-3.5" /> Konfigurasi Sistem RamaiKan (Self-Service)
            </div>
            <h1 className="text-2xl sm:text-3xl font-black mt-2 tracking-tight">
              Katalog & Spesifikasi Paket Sistem
            </h1>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl mt-1 leading-relaxed">
              Referensi resmi paket langganan RamaiKan. Harga, kapasitas limit, dan fitur dikonfigurasi pada level sistem. Pembelian dilakukan secara mandiri oleh penyelenggara (Self-Service Midtrans) via Landing Page.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="px-4 py-2.5 rounded-2xl bg-white/15 border border-white/20 backdrop-blur-md text-xs font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>Sistem Self-Service Aktif</span>
            </div>
          </div>
        </div>
      </div>

      {/* System Rule Callout */}
      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-transparent border border-amber-500/20 text-xs text-stone-700 dark:text-slate-300 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold text-stone-900 dark:text-white">
            Aturan Bisnis & Entitlement RamaiKan:
          </p>
          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-stone-600 dark:text-slate-400">
            <li><strong>Kategori Event</strong> (Konser, Kuliner, Workshop, Pameran, Olahraga, dll.) <strong>TIDAK DIBATASI</strong> pada semua paket dan tidak masuk dalam kalkulasi pricing.</li>
            <li><strong>Paket membatasi kapasitas platform:</strong> Event, Tiket/Event, Gate Staff, Gate Scanner, Vendor, dan Venue.</li>
            <li>Penyelenggara membeli paket secara mandiri dengan verifikasi otomatis Midtrans.</li>
          </ul>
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
          <button onClick={() => setFeedback(null)} className="p-1 hover:opacity-75 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Account Type Tabs */}
      <div className="flex items-center justify-between">
        <div className="inline-flex p-1.5 rounded-2xl bg-stone-100 dark:bg-white/5 border border-stone-200 dark:border-white/10">
          <button
            onClick={() => setSelectedType('ORGANIZER')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              selectedType === 'ORGANIZER'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Paket Penyelenggara (Organizer)</span>
            <span className={`inline-flex min-w-[20px] h-5 items-center justify-center rounded-full px-1.5 text-[10px] font-black leading-none ${
              selectedType === 'ORGANIZER' ? 'bg-white/25 text-white' : 'bg-stone-200 dark:bg-white/10 text-stone-700 dark:text-slate-300'
            }`}>
              {plans.filter(p => p.accountType === 'ORGANIZER').length}
            </span>
          </button>
          <button
            onClick={() => setSelectedType('VENDOR')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
              selectedType === 'VENDOR'
                ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-md'
                : 'text-stone-600 dark:text-slate-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Paket Tenant & Merchant (Vendor)</span>
            <span className={`inline-flex min-w-[20px] h-5 items-center justify-center rounded-full px-1.5 text-[10px] font-black leading-none ${
              selectedType === 'VENDOR' ? 'bg-white/25 text-white' : 'bg-stone-200 dark:bg-white/10 text-stone-700 dark:text-slate-300'
            }`}>
              {plans.filter(p => p.accountType === 'VENDOR').length}
            </span>
          </button>
        </div>

        <button
          onClick={fetchPlans}
          className="p-2.5 rounded-xl border border-stone-200 dark:border-white/10 hover:bg-stone-50 dark:hover:bg-white/5 text-stone-600 dark:text-slate-400 transition-colors cursor-pointer"
          title="Muat Ulang Data"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Plans Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-96 rounded-3xl bg-stone-100 dark:bg-white/5" />
          ))}
        </div>
      ) : filteredPlans.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 text-stone-500">
          Belum ada paket terdaftar untuk tipe akun ini.
        </div>
      ) : (
        <div className={`grid grid-cols-1 ${filteredPlans.length >= 4 ? 'md:grid-cols-2 lg:grid-cols-4' : 'lg:grid-cols-3'} gap-6`}>
          {filteredPlans.map((plan) => {
            const isPro = plan.code?.includes('PRO');

            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-6 flex flex-col justify-between border transition-all ${
                  isPro
                    ? 'bg-gradient-to-b from-orange-50/90 via-white to-white dark:from-[#200B10] dark:to-[#140608] border-2 border-[#EC5B13] shadow-lg shadow-orange-950/10'
                    : 'bg-white dark:bg-[#140608] border-stone-200 dark:border-white/15 shadow-sm'
                }`}
              >
                {/* Badge & Status */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-mono text-[10px] font-black text-[#EC5B13] bg-orange-500/10 px-2 py-0.5 rounded-full">
                        {plan.code}
                      </span>
                      {plan.badge && (
                        <span className="text-[9px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                          {plan.badge}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => handleToggleStatus(plan)}
                      className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                        plan.status === 'ACTIVE'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                          : 'bg-stone-200 dark:bg-white/10 text-stone-600 dark:text-slate-400 border border-stone-300 dark:border-white/10 hover:bg-stone-300'
                      }`}
                      title="Klik untuk ubah status publikasi paket"
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${plan.status === 'ACTIVE' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                      <span>{plan.status}</span>
                    </button>
                  </div>

                  <div className="mt-4">
                    <h3 className="text-lg font-black text-stone-900 dark:text-white">{plan.name}</h3>
                    <p className="text-xs text-stone-500 dark:text-slate-400 mt-1 line-clamp-2">{plan.tagline}</p>
                  </div>

                  {/* Price Display */}
                  <div className="mt-4 pt-4 border-t border-stone-200/80 dark:border-white/10 flex items-baseline gap-1.5">
                    <span className="text-2xl font-black text-stone-900 dark:text-white">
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
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-orange-500 shrink-0" />
                            <span>Maksimal Event:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxEvents <= 0 ? 'Unlimited' : `${plan.maxEvents} Event`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
                            <span>Tiket / Event:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxPaxPerEvent <= 0 ? 'Unlimited' : `${plan.maxPaxPerEvent.toLocaleString()} Tiket`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
                            <span>Gate Staff:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxStaff <= 0 ? 'Unlimited' : `${plan.maxStaff} Staf`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 shrink-0" />
                            <span>Gate Pintu Masuk:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxGates <= 0 ? 'Unlimited' : `${plan.maxGates} Gate`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
                            <span>Mitra Vendor:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxVendors <= 0 ? 'Unlimited' : `${plan.maxVendors} Vendor`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                            <span>Master Venue:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxVenues <= 0 ? 'Unlimited' : `${plan.maxVenues} Venue`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold pt-1 border-t border-stone-200/60 dark:border-white/5">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-purple-500 shrink-0" />
                            <span>Barcode Tiket:</span>
                          </span>
                          <span className="font-black px-2 py-0.5 rounded-full text-[10px] bg-purple-100 text-purple-700 dark:bg-purple-950/50 dark:text-purple-300">
                            🔄 Dinamis 30s
                          </span>
                        </div>
                        <div className="flex justify-between items-center font-semibold pt-1 border-t border-stone-200/60 dark:border-white/5">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                            <span>Kategori Event:</span>
                          </span>
                          <span className="font-bold text-emerald-600 dark:text-emerald-400 text-[10px]">
                            Bebas / Tanpa Batas
                          </span>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-orange-500 shrink-0" />
                            <span>Maksimal Booth:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxBooths <= 0 ? 'Unlimited' : `${plan.maxBooths} Booth`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
                            <span>Akun Kasir POS:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxStaff <= 0 ? 'Unlimited' : `${plan.maxStaff} Kasir`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 shrink-0" />
                            <span>Katalog Produk:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxProducts <= 0 ? 'Unlimited' : `${plan.maxProducts} Item`}</span>
                        </div>
                        <div className="flex justify-between items-center font-semibold">
                          <span className="text-stone-600 dark:text-slate-400 flex items-center gap-1.5">
                            <span className="h-1.5 w-1.5 rounded-full bg-purple-500 shrink-0" />
                            <span>Gate Tenant:</span>
                          </span>
                          <span className="font-bold text-stone-900 dark:text-white">{plan.maxGates <= 0 ? 'Unlimited' : `${plan.maxGates} Gate`}</span>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Features Summary */}
                  {plan.features && (
                    <div className="mt-3 pt-3 border-t border-stone-200/60 dark:border-white/5">
                      <div className="text-[10px] font-bold text-stone-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                        Fitur Termasuk:
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {(typeof plan.features === 'string' ? plan.features.split(',') : plan.features).map((feat, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-[10px] font-medium text-stone-700 dark:text-slate-300"
                          >
                            {feat.trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Notice */}
                <div className="mt-6 pt-4 border-t border-stone-200/80 dark:border-white/10 text-center text-[10px] text-stone-400 dark:text-slate-500">
                  Konfigurasi baku sistem RamaiKan
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
