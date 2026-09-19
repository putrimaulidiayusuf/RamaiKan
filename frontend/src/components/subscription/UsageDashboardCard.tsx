import { useState, useEffect } from 'react';
import { Sparkles, Zap, AlertTriangle, ArrowUpRight, CheckCircle2, ShieldCheck, RefreshCw } from 'lucide-react';
import { subscriptionService, type EntitlementUsageResponse } from '../../api/subscriptionService';
import { getWhatsAppUpgradeUrl } from '../../utils/whatsappUpgrade';

interface UsageDashboardCardProps {
  accountType: 'organizer' | 'vendor';
  accountName?: string;
  email?: string;
}

const RESOURCE_CONFIG: Record<string, { label: string; icon: string }> = {
  events: { label: 'Acara / Event Aktif', icon: '📅' },
  max_pax: { label: 'Kapasitas Tiket Max / Acara', icon: '🎟️' },
  gates: { label: 'Pintu Gate Masuk', icon: '🚪' },
  gate_staff: { label: 'Staf Scanner Gate', icon: '📱' },
  booths: { label: 'Stan / Booth Merchant', icon: '🎪' },
  cashiers: { label: 'Kasir POS Android', icon: '💳' },
  products: { label: 'Katalog Menu / Produk', icon: '📦' },
};

export default function UsageDashboardCard({
  accountType,
  accountName,
  email,
}: UsageDashboardCardProps) {
  const [usage, setUsage] = useState<EntitlementUsageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUsage = async () => {
    setLoading(true);
    setError(null);
    try {
      if (accountType === 'organizer') {
        const data = await subscriptionService.getOrganizerUsage();
        setUsage(data);
      } else {
        const data = await subscriptionService.getVendorUsage();
        setUsage(data);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal memuat status kuota paket';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();
  }, [accountType]);

  if (loading) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-[#140608] border border-stone-200 dark:border-white/10 shadow-sm animate-pulse">
        <div className="h-6 w-1/3 bg-stone-200 dark:bg-white/10 rounded-lg mb-4" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-20 bg-stone-100 dark:bg-white/5 rounded-2xl" />
          <div className="h-20 bg-stone-100 dark:bg-white/5 rounded-2xl" />
          <div className="h-20 bg-stone-100 dark:bg-white/5 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !usage) {
    return (
      <div className="p-5 rounded-3xl bg-stone-50 dark:bg-white/5 border border-stone-200 dark:border-white/10 flex items-center justify-between text-xs">
        <span className="text-stone-500">Kuota paket belum dapat dimuat ({error})</span>
        <button
          onClick={fetchUsage}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-500/10 text-orange-600 font-bold hover:bg-orange-500/20"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Muat Ulang
        </button>
      </div>
    );
  }

  const planId = usage.planId || usage.subscription?.plan || usage.planConfig?.tier || (accountType === 'vendor' ? 'VENDOR_BASIC' : 'ORGANIZER_BASIC');
  const planName = usage.planName || usage.planConfig?.name || (accountType === 'vendor' ? 'Vendor Starter' : 'Organizer Basic');
  const planStatus = usage.status || usage.subscription?.status || 'ACTIVE';
  const isExpired = usage.isExpired ?? (usage.subscription?.status === 'EXPIRED');
  const limits = usage.limits || {};

  const upgradeUrl = getWhatsAppUpgradeUrl({
    accountType,
    accountName,
    email,
    currentPlan: planId,
    targetPlan: accountType === 'organizer' ? 'ORGANIZER_PRO' : 'VENDOR_PRO',
  });

  const isProOrEnterprise = String(planId).toLowerCase().includes('pro') || String(planId).toLowerCase().includes('enterprise');

  return (
    <div className="relative rounded-3xl bg-gradient-to-br from-white via-orange-50/30 to-amber-50/20 dark:from-[#18080C] dark:via-[#140608] dark:to-[#0C0204] border border-stone-200/90 dark:border-white/15 p-6 sm:p-7 shadow-lg shadow-orange-950/5 text-stone-900 dark:text-white transition-all">
      {/* Top Bar: Plan Status & Expiry */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-stone-200/80 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#EC5B13] to-[#DC2626] flex items-center justify-center text-white shadow-md shadow-orange-600/30 flex-shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black tracking-tight">{planName}</h3>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                isExpired
                  ? 'bg-red-500/15 text-red-500 border border-red-500/30'
                  : isProOrEnterprise
                  ? 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white shadow-sm'
                  : 'bg-stone-200 dark:bg-white/10 text-stone-700 dark:text-slate-300'
              }`}>
                {isExpired ? 'Kedaluwarsa' : planStatus}
              </span>
            </div>
            <div className="text-xs text-stone-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>
                {usage.endDate ? `Masa Aktif s/d ${usage.endDate.split('T')[0]}` : 'Paket Standar Aktif'}
              </span>
            </div>
          </div>
        </div>

        {/* Upgrade / WhatsApp CTA Button */}
        <a
          href={upgradeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-bold shadow-md shadow-orange-600/25 hover:brightness-110 active:scale-95 transition-all self-start sm:self-auto"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isProOrEnterprise ? 'Perpanjang / Hubungi Admin' : 'Upgrade Kapasitas'}</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Quota Limit Progress Bars */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Object.entries(limits).map(([resourceKey, limitInfo]) => {
          const cfg = RESOURCE_CONFIG[resourceKey] || { label: resourceKey, icon: '📊' };
          const isFull = !limitInfo.unlimited && limitInfo.current >= limitInfo.limit;
          const isNear = !limitInfo.unlimited && limitInfo.percentage >= 80;

          return (
            <div
              key={resourceKey}
              className={`p-3.5 rounded-2xl border transition-all ${
                isFull
                  ? 'bg-red-500/5 border-red-500/30'
                  : isNear
                  ? 'bg-amber-500/5 border-amber-500/30'
                  : 'bg-stone-50/70 dark:bg-white/5 border-stone-200/80 dark:border-white/10'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-stone-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
                  <span>{cfg.icon}</span>
                  <span className="truncate">{cfg.label}</span>
                </span>
                {isFull && <AlertTriangle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />}
              </div>

              {/* Counts & Progress Bar */}
              <div className="mt-2.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-sm font-black text-stone-900 dark:text-white">
                    {limitInfo.current}
                  </span>
                  <span className="text-[11px] text-stone-500 dark:text-slate-400 font-semibold">
                    {limitInfo.unlimited ? 'Kapasitas Bebas (∞)' : `/ ${limitInfo.limit}`}
                  </span>
                </div>

                {!limitInfo.unlimited ? (
                  <div className="w-full bg-stone-200 dark:bg-white/10 h-1.5 rounded-full overflow-hidden mt-1.5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isFull
                          ? 'bg-red-500'
                          : isNear
                          ? 'bg-amber-500'
                          : 'bg-gradient-to-r from-[#EC5B13] to-[#DC2626]'
                      }`}
                      style={{ width: `${Math.min(limitInfo.percentage, 100)}%` }}
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Tanpa Kuota Batas</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
