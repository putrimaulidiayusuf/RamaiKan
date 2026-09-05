import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import useThemeStore from '../../stores/useThemeStore';
import { useBoothSales, useProcessBoothPayment, useRefundBoothTransaction } from '../../hooks/useCashless';
import {
  useVendorOverview,
  useVendorProfile,
  useVendorBooths,
  useAvailableEvents,
  useApplyToEvent,
  useVendorApplications,
  useVendorInvitations,
  useRespondToInvitation,
} from '../../hooks/useVendor';
import { formatCurrency } from '../../utils';
import {
  Store, QrCode, RefreshCw, CheckCircle2,
  AlertCircle, X, Loader2, RotateCcw, ChevronLeft, ChevronRight,
  DollarSign, Calendar, MapPin, Inbox, Send, Receipt,
  Check, XCircle, ShieldCheck, LayoutDashboard, Menu,
  Sparkles, Sun, Moon, LogOut
} from 'lucide-react';
import type { BoothTransaction } from '../../types';

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

// Tabs ordered from most important operational priorities:
// 1. Kasir POS -> 2. Penjualan & Refund -> 3. Ringkasan -> 4. Booth Saya -> 5. Partisipasi Event -> 6. Undangan -> 7. Profil
type VendorTab = 'pos' | 'sales' | 'overview' | 'booths' | 'events' | 'invitations' | 'profile';

export const VendorDashboardPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as VendorTab | null;
  const activeTab: VendorTab = (rawTab && [
    'pos', 'sales', 'overview', 'booths', 'events', 'invitations', 'profile'
  ].includes(rawTab)) ? rawTab : 'pos';

  const setActiveTab = (tab: VendorTab) => {
    if (tab === 'pos') {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('tab');
      setSearchParams(nextParams);
    } else {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('tab', tab);
      setSearchParams(nextParams);
    }
  };

  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [eventsSubTab, setEventsSubTab] = useState<'available' | 'applications'>('available');

  // Queries
  const { data: overviewData, isLoading: isOverviewLoading, refetch: refetchOverview } = useVendorOverview();
  const { data: profileData } = useVendorProfile();
  const { data: boothsData, isLoading: isBoothsLoading } = useVendorBooths();
  const { data: availableEventsData, isLoading: isEventsLoading } = useAvailableEvents();
  const { data: applicationsData, isLoading: isAppsLoading } = useVendorApplications();
  const { data: invitationsData, isLoading: isInvitesLoading, refetch: refetchInvites } = useVendorInvitations();

  // POS State
  const [selectedBoothId, setSelectedBoothId] = useState<string>('');
  const [qrToken, setQrToken] = useState('');
  const [amount, setAmount] = useState<number>(25000);
  const [lastTx, setLastTx] = useState<BoothTransaction | null>(null);

  // Sales & Refund State
  const [salesPage, setSalesPage] = useState(1);
  const { data: salesData, isLoading: isSalesLoading, refetch: refetchSales } = useBoothSales(salesPage, 10);
  const [selectedRefundTx, setSelectedRefundTx] = useState<BoothTransaction | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Application Modal State
  const [applyModalEvent, setApplyModalEvent] = useState<{ id: string; title: string } | null>(null);
  const [applyNotes, setApplyNotes] = useState('');

  // Mutations
  const processPaymentMutation = useProcessBoothPayment();
  const refundBoothMutation = useRefundBoothTransaction();
  const applyMutation = useApplyToEvent();
  const respondInviteMutation = useRespondToInvitation();

  // Auto-select first active booth if available
  useEffect(() => {
    if (boothsData && boothsData.length > 0 && !selectedBoothId) {
      setSelectedBoothId(boothsData[0].id);
    }
  }, [boothsData, selectedBoothId]);

  const transactions = salesData?.data ?? [];
  const pagination = salesData?.pagination;

  // Handle POS Payment Submission
  const handleProcessPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrToken.trim() || !selectedBoothId.trim() || amount < 100) return;

    const idempotencyKey = `boothpay_${selectedBoothId}_${Date.now()}`;
    processPaymentMutation.mutate(
      {
        payload: {
          boothId: selectedBoothId.trim(),
          qrToken: qrToken.trim(),
          amount: Number(amount),
        },
        idempotencyKey,
      },
      {
        onSuccess: (tx) => {
          setLastTx(tx);
          setQrToken('');
          refetchSales();
          refetchOverview();
        },
      }
    );
  };

  // Handle Refund Submission
  const handleRefundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRefundTx || !refundReason.trim()) return;

    refundBoothMutation.mutate(
      {
        transactionId: selectedRefundTx.id,
        reason: refundReason.trim(),
      },
      {
        onSuccess: () => {
          setSelectedRefundTx(null);
          setRefundReason('');
          refetchSales();
          refetchOverview();
        },
      }
    );
  };

  // Handle Event Application Submission
  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyModalEvent) return;

    applyMutation.mutate(
      {
        eventId: applyModalEvent.id,
        notes: applyNotes.trim(),
      },
      {
        onSuccess: () => {
          setApplyModalEvent(null);
          setApplyNotes('');
        },
      }
    );
  };

  const activeBooths = boothsData || [];
  const pendingInvitesCount = (invitationsData || []).filter((inv) => inv.status === 'PENDING').length;

  // Ordered strictly from most critical operational priorities:
  const vendorNavItems = [
    { id: 'pos', label: 'Kasir POS', icon: QrCode, badge: activeBooths.length > 0 ? undefined : 'Perlu Booth' },
    { id: 'sales', label: 'Penjualan & Refund', icon: Receipt, count: overviewData?.total_transactions },
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'booths', label: 'Booth Saya', icon: MapPin, count: activeBooths.length },
    { id: 'events', label: 'Partisipasi Event', icon: Calendar, count: (applicationsData || []).length },
    { id: 'invitations', label: 'Undangan Masuk', icon: Inbox, count: pendingInvitesCount },
    { id: 'profile', label: 'Profil Toko', icon: Store },
  ];

  return (
    <div className="flex min-h-screen w-full relative bg-[#faf6ee] text-[#2c1710] dark:bg-[#140709] dark:text-[#fff8eb]">
      {/* ========================================================================= */}
      {/* Left Full-Height Sidebar (Organizer-matched design)                       */}
      {/* ========================================================================= */}
      <aside
        className={`fixed inset-y-0 left-0 h-screen z-30 shrink-0 border-r border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa]/95 dark:bg-[#1a0a0d]/95 backdrop-blur-xl transition-all duration-300 flex flex-col justify-between shadow-xs ${
          isSidebarExpanded ? 'w-64 sm:w-72' : 'w-16 sm:w-20'
        }`}
      >
        {/* Top Branding Section */}
        <div className="h-16 shrink-0 border-b border-[#ebdcc4]/80 dark:border-[#381015] flex items-center justify-between px-3 sm:px-4">
          {isSidebarExpanded ? (
            <>
              <Link to="/" className="group flex items-center space-x-2.5 truncate">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform group-hover:scale-105">
                  <Sparkles className="h-5 w-5 animate-pulse text-[#fffdf0]" />
                </div>
                <div className="truncate">
                  <span className="text-xl font-black tracking-tight text-[#2c1710] dark:text-[#fff8eb] block leading-none">
                    Ramai<span className="rainbow-text">Kan</span>
                  </span>
                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block mt-1">
                    Merchant Portal
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setIsSidebarExpanded(false)}
                title="Ciutkan Menu"
                aria-label="Ciutkan Menu"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-[#7a5c48] dark:text-[#decbaa] transition active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(true)}
              title="Perluas Menu"
              aria-label="Perluas Menu"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Store className="h-5 w-5 text-white" />
            </button>
          )}
        </div>

        {/* Middle Navigation List */}
        <div className="flex-1 overflow-y-auto p-2 sm:p-2.5 space-y-1.5 no-scrollbar">
          {isSidebarExpanded && (
            <div className="px-2 py-1 mb-1 flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                Operasional Kasir
              </span>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9px] font-black text-amber-700 dark:text-amber-300">
                {activeBooths.length} Booth Aktif
              </span>
            </div>
          )}

          <nav className="space-y-1" aria-label="Vendor Sidebar">
            {vendorNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as VendorTab)}
                  title={item.label}
                  className={`group relative flex w-full items-center ${
                    isSidebarExpanded ? 'justify-between px-3.5 py-2.5' : 'justify-center p-2.5 sm:p-3'
                  } rounded-2xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25 scale-[1.02]'
                      : 'text-[#5a3825] hover:bg-amber-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3 truncate">
                    <Icon className={`h-4.5 w-4.5 shrink-0 transition-transform ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                    {isSidebarExpanded && (
                      <span className="truncate font-bold text-xs">{item.label}</span>
                    )}
                  </div>

                  {/* Badge count */}
                  {item.count !== undefined && item.count > 0 && (
                    isSidebarExpanded ? (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                      }`}>
                        {item.count}
                      </span>
                    ) : (
                      <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-[9px] font-black text-white shadow-xs">
                        {item.count > 99 ? '99+' : item.count}
                      </span>
                    )
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Quick Launch Button at Bottom */}
        <div className="p-2 sm:p-2.5 border-t border-[#ebdcc4]/80 dark:border-[#381015] space-y-1.5 shrink-0 bg-[#fffdfa]/60 dark:bg-[#1a0a0d]/60">
          <button
            type="button"
            onClick={() => setActiveTab('pos')}
            title="Buka Kasir POS"
            className={`flex w-full items-center ${
              isSidebarExpanded ? 'justify-center space-x-1.5 px-3.5 py-2.5' : 'justify-center p-2.5'
            } rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-xs font-black text-white shadow-xs transition hover:brightness-105 active:scale-95 cursor-pointer`}
          >
            <QrCode className="h-4 w-4 shrink-0" />
            {isSidebarExpanded && <span>Buka Kasir POS</span>}
          </button>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* Mobile Backdrop Overlay                                                  */}
      {/* ========================================================================= */}
      {isSidebarExpanded && (
        <div
          onClick={() => setIsSidebarExpanded(false)}
          className="fixed inset-0 z-40 bg-[#140709]/35 dark:bg-black/55 backdrop-blur-md transition-all duration-300 animate-fadeIn cursor-pointer lg:hidden"
          aria-label="Tutup Menu"
        />
      )}

      {/* ========================================================================= */}
      {/* Mobile Slide-Out Glass Drawer                                            */}
      {/* ========================================================================= */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 p-5 glass-card bg-[#fffdfa]/98 dark:bg-[#1a0a0d]/98 backdrop-blur-2xl shadow-2xl border-r border-[#ebdcc4] dark:border-[#381015] overflow-y-auto flex flex-col justify-between transition-transform duration-300 ease-in-out lg:hidden ${
          isSidebarExpanded ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#ebdcc4]/80 dark:border-[#381015] pb-3">
            <Link to="/" className="flex items-center space-x-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/25">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fff8eb]">
                  Portal Vendor
                </h3>
                <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  {profileData?.name || 'Kasir Cashless'}
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(false)}
              title="Tutup Menu"
              aria-label="Tutup Menu"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-[#7a5c48] dark:text-[#decbaa] transition active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Vendor Mobile Drawer Navigation">
            {vendorNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id as VendorTab);
                    setIsSidebarExpanded(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25 scale-[1.02]'
                      : 'text-[#5a3825] hover:bg-amber-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'scale-110' : ''}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && item.count > 0 && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                    }`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#ebdcc4]/80 dark:border-[#381015]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('pos');
              setIsSidebarExpanded(false);
            }}
            className="flex w-full items-center justify-center space-x-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-xs font-black text-white shadow-xs transition hover:brightness-105 active:scale-95 cursor-pointer"
          >
            <QrCode className="h-4 w-4" />
            <span>Mulai Pembayaran Kasir</span>
          </button>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* Right Main Content Area (Offset by fixed sidebar width)                   */}
      {/* ========================================================================= */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-300 ${
          isSidebarExpanded ? 'lg:pl-64 sm:lg:pl-72' : 'lg:pl-20'
        } pl-16 sm:pl-20`}
      >
        {/* Top Header Bar (Sticky) */}
        <header className="sticky top-0 z-20 h-16 border-b border-[#ebdcc4]/80 bg-[#fffdfa]/85 dark:border-[#381015]/80 dark:bg-[#1a0a0d]/85 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-3 truncate">
            {/* Mobile Hamburger to trigger Drawer */}
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(true)}
              title="Buka Menu Operasional"
              aria-label="Buka Menu"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition active:scale-95 cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <div className="flex items-center space-x-2 truncate">
              <span className="hidden sm:inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-black text-amber-800 dark:text-amber-300">
                🏪 Portal Vendor
              </span>
              <span className="text-xs sm:text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate">
                {profileData?.name || 'Dashboard Merchant'}
              </span>
              {profileData?.type && (
                <span className="hidden md:inline-flex rounded-full bg-orange-100 px-2 py-0.2 text-[9px] font-black text-orange-800 dark:bg-orange-950 dark:text-orange-300">
                  {profileData.type}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Active Booth Pill Indicator */}
            <div className="hidden sm:flex items-center space-x-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-2.5 py-1 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>{activeBooths.length} Booth</span>
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Toggle Theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fef08a] transition cursor-pointer"
            >
              {theme === 'dark' ? <Moon className="h-4 w-4 text-amber-300" /> : <Sun className="h-4 w-4 text-amber-500" />}
            </button>

            {/* User Mini Profile */}
            {user && (
              <div className="hidden md:flex flex-col items-end text-right pl-1">
                <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] leading-tight">
                  {user.name}
                </span>
                <span className="rounded-full bg-orange-100 px-2 py-0.2 text-[8px] font-black uppercase text-orange-900 dark:bg-orange-950 dark:text-orange-300">
                  VENDOR
                </span>
              </div>
            )}

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              title="Keluar Akun"
              aria-label="Logout"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#7a5c48] shadow-xs hover:bg-red-50 hover:border-red-300 hover:text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-red-950/40 dark:hover:border-red-900 dark:hover:text-red-400 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Dashboard Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* =========================================================
              TAB 1: KASIR POS TERMINAL (PRIORITY 1)
             ========================================================= */}
          {activeTab === 'pos' && (
            <div className="space-y-6">
              {activeBooths.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-amber-300 bg-amber-50/50 p-8 text-center text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300 space-y-3">
                  <AlertCircle className="mx-auto h-8 w-8 text-amber-600" />
                  <h3 className="text-sm font-black">Belum Ada Booth Yang Ditugaskan</h3>
                  <p className="max-w-md mx-auto">
                    Anda belum memiliki booth aktif pada event yang disetujui. Silakan ajukan partisipasi ke event atau tunggu penugasan booth dari organizer event.
                  </p>
                  <button
                    onClick={() => setActiveTab('events')}
                    className="rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-700 transition cursor-pointer"
                  >
                    Lihat Event Tersedia →
                  </button>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-5">
                  {/* Terminal Form (3 cols) */}
                  <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] lg:col-span-3 space-y-5">
                    <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-4 dark:border-[#381015]/60">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        <QrCode className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="font-black text-[#2c1710] dark:text-[#fff8eb]">Terminal Kasir Booth Cashless</h3>
                        <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Scan QR pengunjung untuk debit saldo dompet</p>
                      </div>
                    </div>

                    <form onSubmit={handleProcessPayment} className="space-y-4">
                      {/* Booth Selector */}
                      <div>
                        <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                          Pilih Booth Kasir Operasional *
                        </label>
                        <select
                          value={selectedBoothId}
                          onChange={(e) => setSelectedBoothId(e.target.value)}
                          required
                          className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-[#fffdfa] p-3 text-xs font-bold text-[#2c1710] shadow-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        >
                          {activeBooths.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.boothName} {b.boothLocation ? `(${b.boothLocation})` : ''} — {b.event?.title || 'Event'}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Nominal Input */}
                      <div>
                        <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                          Nominal Belanja (Rp) *
                        </label>
                        <input
                          type="number"
                          min="100"
                          value={amount}
                          onChange={(e) => setAmount(Number(e.target.value))}
                          required
                          className="mt-1 w-full rounded-2xl border-2 border-emerald-300 bg-emerald-50/30 py-3.5 px-4 text-2xl font-black text-[#2c1710] focus:border-emerald-600 focus:outline-none dark:border-emerald-900/50 dark:bg-emerald-950/20 dark:text-white"
                        />
                        <div className="mt-2 grid grid-cols-4 gap-2">
                          {[10000, 25000, 50000, 100000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setAmount(preset)}
                              className="rounded-xl border border-[#ebdcc4] bg-[#ebdcc4]/20 py-1.5 text-xs font-bold text-[#5a3825] hover:bg-emerald-100 hover:text-emerald-800 transition dark:border-[#45141b] dark:bg-[#250d11] dark:text-[#decbaa] cursor-pointer"
                            >
                              +{formatCurrency(preset)}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* QR Token Input */}
                      <div>
                        <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                          QR Token Pengunjung / Dynamic Wallet Token *
                        </label>
                        <div className="relative mt-1">
                          <input
                            type="text"
                            placeholder="Scan QR token pengunjung atau masukkan token..."
                            value={qrToken}
                            onChange={(e) => setQrToken(e.target.value)}
                            required
                            className="w-full rounded-xl border border-[#ebdcc4] bg-[#fffdfa] p-3 pr-10 text-sm font-mono text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                          <QrCode className="absolute right-3 top-3 h-5 w-5 text-[#7a5c48]" />
                        </div>
                      </div>

                      {processPaymentMutation.isError && (
                        <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300 flex items-center space-x-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{processPaymentMutation.error?.message || 'Gagal memproses pembayaran booth'}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={processPaymentMutation.isPending}
                        className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-4 text-sm font-black text-white shadow-lg hover:from-emerald-700 hover:to-teal-700 transition disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
                      >
                        {processPaymentMutation.isPending ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            <span>Memproses Debit Saldo Dompet...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-5 w-5" />
                            <span>Konfirmasi Pembayaran ({formatCurrency(amount)})</span>
                          </>
                        )}
                      </button>
                    </form>
                  </div>

                  {/* Receipt / Last TX Preview (2 cols) */}
                  <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] lg:col-span-2 space-y-4">
                    <div className="flex items-center space-x-2 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
                      <Receipt className="h-4 w-4 text-emerald-600" />
                      <h4 className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">Struk Transaksi Terakhir</h4>
                    </div>

                    {lastTx ? (
                      <div className="space-y-4 rounded-2xl bg-emerald-50/50 p-4 border border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-900/40">
                        <div className="flex items-center space-x-2 text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="h-5 w-5" />
                          <span className="text-xs font-black">PEMBAYARAN BERHASIL</span>
                        </div>

                        <div className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                          {formatCurrency(lastTx.amount)}
                        </div>

                        <div className="space-y-1.5 text-xs text-[#5a3825] dark:text-[#decbaa]">
                          <div className="flex justify-between">
                            <span>ID Transaksi:</span>
                            <span className="font-mono text-[10px]">{lastTx.id.slice(0, 8)}...</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Booth ID:</span>
                            <span className="font-mono text-[10px]">{lastTx.boothId.slice(0, 8)}...</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Waktu:</span>
                            <span>{formatDate(lastTx.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-2">
                        <Receipt className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                        <p>Belum ada transaksi di sesi kasir ini.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 2: RIWAYAT PENJUALAN & REFUND (PRIORITY 2)
             ========================================================= */}
          {activeTab === 'sales' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Riwayat Penjualan Booth</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Audit transaksi kasir booth Anda. Transaksi berstatus SUKSES dapat direfund jika diperlukan.
                  </p>
                </div>
                <button
                  onClick={() => refetchSales()}
                  className="flex items-center space-x-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdfa] px-3 py-2 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              {isSalesLoading ? (
                <div className="h-48 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : transactions.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-12 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                  Belum ada data penjualan tercatat.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#ebdcc4] bg-amber-500/5 text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                      <tr>
                        <th className="p-4 font-black">ID Transaksi</th>
                        <th className="p-4 font-black">Booth</th>
                        <th className="p-4 font-black">Nominal</th>
                        <th className="p-4 font-black">Tipe</th>
                        <th className="p-4 font-black">Status</th>
                        <th className="p-4 font-black">Waktu</th>
                        <th className="p-4 font-black text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#381015]/40 text-[#2c1710] dark:text-[#fff8eb]">
                      {transactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10">
                          <td className="p-4 font-mono text-[11px]">{tx.id.slice(0, 10)}...</td>
                          <td className="p-4 font-mono text-[11px]">{tx.boothId.slice(0, 8)}...</td>
                          <td className="p-4 font-black">{formatCurrency(tx.amount)}</td>
                          <td className="p-4">{tx.type}</td>
                          <td className="p-4">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                tx.status === 'COMPLETED' || tx.status === 'SUCCESS'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : tx.status === 'CANCELLED' || tx.status === 'REFUNDED'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                  : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                              }`}
                            >
                              {tx.status}
                            </span>
                          </td>
                          <td className="p-4 text-[#7a5c48] dark:text-[#decbaa]">{formatDate(tx.createdAt)}</td>
                          <td className="p-4 text-right">
                            {(tx.status === 'COMPLETED' || tx.status === 'SUCCESS') && (tx.type === 'PURCHASE' || tx.type === 'PAYMENT') ? (
                              <button
                                onClick={() => setSelectedRefundTx(tx)}
                                className="rounded-xl border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700 hover:bg-red-100 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300 transition cursor-pointer"
                              >
                                Refund
                              </button>
                            ) : (
                              <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] italic">Tidak dapat di-refund</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Pagination */}
                  {pagination && pagination.totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-[#ebdcc4] p-4 dark:border-[#381015]">
                      <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Halaman {pagination.page} dari {pagination.totalPages}
                      </span>
                      <div className="flex space-x-2">
                        <button
                          disabled={salesPage <= 1}
                          onClick={() => setSalesPage((p) => Math.max(1, p - 1))}
                          className="rounded-lg border border-[#ebdcc4] p-1.5 text-[#5a3825] hover:bg-[#ebdcc4]/30 disabled:opacity-30 dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          disabled={salesPage >= pagination.totalPages}
                          onClick={() => setSalesPage((p) => p + 1)}
                          className="rounded-lg border border-[#ebdcc4] p-1.5 text-[#5a3825] hover:bg-[#ebdcc4]/30 disabled:opacity-30 dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 3: RINGKASAN / OVERVIEW (PRIORITY 3)
             ========================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {isOverviewLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-28 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Card 1: Today Sales */}
                  <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold">Penjualan Hari Ini</span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                        <DollarSign className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {formatCurrency(overviewData?.today_sales ?? 0)}
                    </div>
                    <p className="text-[11px] text-emerald-600 font-bold">Terima saldo dompet pengunjung</p>
                  </div>

                  {/* Card 2: Total Transactions */}
                  <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold">Total Transaksi</span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                        <Receipt className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {overviewData?.total_transactions ?? 0}
                    </div>
                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">Semua aktivitas kasir booth</p>
                  </div>

                  {/* Card 3: Successful */}
                  <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold">Transaksi Berhasil</span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {overviewData?.successful_transactions ?? 0}
                    </div>
                    <p className="text-[11px] text-blue-600 font-bold">Sukses didebit dari wallet</p>
                  </div>

                  {/* Card 4: Refunded */}
                  <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold">Transaksi Refund</span>
                      <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                        <RotateCcw className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {overviewData?.refunded_transactions ?? 0}
                    </div>
                    <p className="text-[11px] text-red-600 font-bold">Saldo dikembalikan ke pengunjung</p>
                  </div>
                </div>
              )}

              {/* Action Cards Grid */}
              <div className="grid gap-6 md:grid-cols-2">
                {/* Quick POS Card */}
                <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <QrCode className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">Buka Terminal Kasir POS</h3>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Scan QR token dompet pengunjung untuk memproses transaksi belanja langsung.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('pos')}
                    className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-xs font-black text-white shadow-md hover:from-emerald-700 hover:to-teal-700 transition cursor-pointer"
                  >
                    Mulai Pembayaran Kasir →
                  </button>
                </div>

                {/* Quick Event Participation Card */}
                <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                      <Calendar className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">Partisipasi Event & Undangan</h3>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Ajukan tenant booth ke event baru atau respon undangan dari organizer.
                      </p>
                    </div>
                  </div>
                  <div className="flex space-x-2">
                    <button
                      onClick={() => setActiveTab('events')}
                      className="flex-1 rounded-2xl bg-purple-600 py-3 text-xs font-black text-white shadow-md hover:bg-purple-700 transition cursor-pointer"
                    >
                      Jelajah Event
                    </button>
                    <button
                      onClick={() => setActiveTab('invitations')}
                      className="flex-1 rounded-2xl border border-blue-600 bg-blue-50 py-3 text-xs font-black text-blue-700 hover:bg-blue-100 transition dark:bg-blue-950/40 dark:text-blue-300 cursor-pointer"
                    >
                      Undangan ({pendingInvitesCount})
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 4: BOOTH SAYA (PRIORITY 4)
             ========================================================= */}
          {activeTab === 'booths' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Daftar Booth Saya</h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Booth kasir yang ditugaskan oleh organizer untuk merchant vendor Anda di berbagai event.
                </p>
              </div>

              {isBoothsLoading ? (
                <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : activeBooths.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-2">
                  <MapPin className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                  <p className="font-bold">Belum ada booth yang ditugaskan kepada vendor Anda.</p>
                  <p className="text-[11px]">
                    Setelah aplikasi atau undangan event disetujui, organizer akan menetapkan booth Anda.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {activeBooths.map((b) => (
                    <div
                      key={b.id}
                      className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300">
                            <Store className="h-5 w-5" />
                          </div>
                          <div>
                            <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{b.boothName}</h4>
                            <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] font-mono">
                              ID: {b.id.slice(0, 8)}...
                            </span>
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          {b.status}
                        </span>
                      </div>

                      <div className="space-y-1.5 rounded-2xl bg-[#ebdcc4]/20 p-3 text-xs dark:bg-[#250d11]/50">
                        <div className="flex items-center space-x-1.5 text-[#5a3825] dark:text-[#decbaa]">
                          <Calendar className="h-3.5 w-3.5 text-red-600" />
                          <span className="font-bold">{b.event?.title || 'Event Terkait'}</span>
                        </div>
                        <div className="flex items-center space-x-1.5 text-[#7a5c48] dark:text-[#decbaa]">
                          <MapPin className="h-3.5 w-3.5 text-amber-600" />
                          <span>{b.boothLocation || 'Lokasi Area Event Utama'}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => {
                          setSelectedBoothId(b.id);
                          setActiveTab('pos');
                        }}
                        className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2 text-xs font-bold text-white shadow-xs hover:from-emerald-700 hover:to-teal-700 transition cursor-pointer"
                      >
                        Buka Kasir di Booth Ini →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 5: PARTISIPASI EVENT & PENGAJUAN (PRIORITY 5)
             ========================================================= */}
          {activeTab === 'events' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Jelajah Event RamaiKan</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Temukan event yang membuka kesempatan tenant vendor dan pantau status pengajuan booth merchant Anda.
                  </p>
                </div>

                <div className="flex space-x-2">
                  <button
                    onClick={() => setEventsSubTab('available')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      eventsSubTab === 'available'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-[#ebdcc4]/30 text-[#5a3825] hover:bg-[#ebdcc4]/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    Event Tersedia
                  </button>
                  <button
                    onClick={() => setEventsSubTab('applications')}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                      eventsSubTab === 'applications'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-[#ebdcc4]/30 text-[#5a3825] hover:bg-[#ebdcc4]/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    Pengajuan Saya ({(applicationsData || []).length})
                  </button>
                </div>
              </div>

              {eventsSubTab === 'available' ? (
                isEventsLoading ? (
                  <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                ) : !availableEventsData || availableEventsData.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                    Belum ada event yang membuka pendaftaran vendor saat ini.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {availableEventsData.map(({ event, participation }) => (
                      <div
                        key={event.id}
                        className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4 flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          {event.bannerUrl && (
                            <img
                              src={event.bannerUrl}
                              alt={event.title}
                              className="h-32 w-full rounded-2xl object-cover"
                            />
                          )}
                          <div>
                            <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{event.title}</h4>
                            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                              {event.venue?.name || 'Venue Area Event'}
                            </p>
                          </div>

                          <div className="flex items-center space-x-2 text-xs text-[#5a3825] dark:text-[#decbaa]">
                            <Calendar className="h-3.5 w-3.5 text-red-600" />
                            <span>{new Date(event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          </div>
                        </div>

                        {participation ? (
                          <div className="rounded-2xl bg-[#ebdcc4]/30 p-3 text-center space-y-1 dark:bg-[#250d11]/60">
                            <span className="text-[10px] font-bold text-[#7a5c48] dark:text-[#decbaa]">Status Partisipasi:</span>
                            <div className="font-black text-xs text-amber-800 dark:text-amber-300">
                              {participation.status} ({participation.type})
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => setApplyModalEvent({ id: event.id, title: event.title })}
                            className="w-full rounded-xl bg-gradient-to-r from-red-600 to-rose-600 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition cursor-pointer"
                          >
                            Ajukan Sebagai Vendor →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                /* Sub-view: My Submitted Applications */
                isAppsLoading ? (
                  <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                ) : !applicationsData || applicationsData.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                    Anda belum mengajukan partisipasi ke event manapun.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {applicationsData.map((app) => (
                      <div
                        key={app.id}
                        className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                              {app.event?.title || 'Event RamaiKan'}
                            </h4>
                            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                              Diajukan: {new Date(app.requestedAt || app.createdAt).toLocaleDateString('id-ID')}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                              app.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : app.status === 'REJECTED'
                                ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {app.status}
                          </span>
                        </div>

                        {app.notes && (
                          <div className="rounded-xl bg-[#ebdcc4]/20 p-2.5 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa]">
                            <span className="font-bold">Catatan: </span>
                            {app.notes}
                          </div>
                        )}

                        {app.status === 'APPROVED' && app.booth && (
                          <div className="rounded-xl bg-emerald-50 p-2 text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                            Booth: {app.booth.boothName}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          )}

          {/* =========================================================
              TAB 6: UNDANGAN MASUK (PRIORITY 6)
             ========================================================= */}
          {activeTab === 'invitations' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Undangan Partisipasi Event</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Organizer telah mengundang merchant Anda untuk berpartisipasi di arena event mereka.
                  </p>
                </div>
                <button
                  onClick={() => refetchInvites()}
                  className="flex items-center space-x-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdfa] px-3 py-2 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Refresh</span>
                </button>
              </div>

              {isInvitesLoading ? (
                <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : !invitationsData || invitationsData.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-1">
                  <Inbox className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                  <p className="font-bold">Belum ada undangan event yang diterima.</p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {invitationsData.map((inv) => (
                    <div
                      key={inv.id}
                      className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                              {inv.event?.title || 'Undangan Event'}
                            </h4>
                            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                              Diterima: {new Date(inv.requestedAt || inv.createdAt).toLocaleDateString('id-ID')}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                              inv.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : inv.status === 'CANCELLED'
                                ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                            }`}
                          >
                            {inv.status}
                          </span>
                        </div>

                        {inv.notes && (
                          <div className="rounded-xl bg-[#ebdcc4]/20 p-2.5 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa] italic">
                            "{inv.notes}"
                          </div>
                        )}
                      </div>

                      {inv.status === 'PENDING' ? (
                        <div className="flex items-center space-x-2 pt-2">
                          <button
                            disabled={respondInviteMutation.isPending}
                            onClick={() =>
                              respondInviteMutation.mutate({
                                invitationId: inv.id,
                                accept: true,
                              })
                            }
                            className="flex-1 flex items-center justify-center space-x-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition disabled:opacity-50 cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Terima (Accept)</span>
                          </button>
                          <button
                            disabled={respondInviteMutation.isPending}
                            onClick={() =>
                              respondInviteMutation.mutate({
                                invitationId: inv.id,
                                accept: false,
                              })
                            }
                            className="flex-1 flex items-center justify-center space-x-1 rounded-xl border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 hover:bg-red-100 transition dark:border-red-950 dark:bg-red-950/40 dark:text-red-300 disabled:opacity-50 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Tolak</span>
                          </button>
                        </div>
                      ) : inv.status === 'APPROVED' ? (
                        <div className="rounded-xl bg-emerald-100 p-2 text-center text-xs font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          Telah Diterima ✓
                        </div>
                      ) : (
                        <div className="rounded-xl bg-slate-100 p-2 text-center text-xs font-bold text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                          Telah Ditolak / Dibatalkan
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 7: PROFIL MERCHANT (PRIORITY 7)
             ========================================================= */}
          {activeTab === 'profile' && (
            <div className="max-w-2xl rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-6">
              <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-4 dark:border-[#381015]/60">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  <Store className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {profileData?.name || 'Profil Merchant Vendor'}
                  </h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Informasi identitas merchant di ekosistem RamaiKan
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 text-xs">
                <div className="space-y-1">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa]">ID Vendor</span>
                  <p className="font-mono text-[#2c1710] dark:text-[#fff8eb]">{profileData?.id}</p>
                </div>

                <div className="space-y-1">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa]">Tipe Kategori Bisnis</span>
                  <p className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{profileData?.type || 'FOOD'}</p>
                </div>

                <div className="space-y-1">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa]">Terdaftar Sejak</span>
                  <p className="text-[#2c1710] dark:text-[#fff8eb]">
                    {formatDate(profileData?.createdAt)}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa]">Status Merchant</span>
                  <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    {profileData?.status || 'ACTIVE'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* =========================================================
          MODALS
         ========================================================= */}

      {/* Modal: Refund Booth Transaction */}
      {selectedRefundTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRefundSubmit}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setSelectedRefundTx(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Refund Transaksi Booth</h3>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
              Mengembalikan saldo sebesar <strong>{formatCurrency(selectedRefundTx.amount)}</strong> langsung ke dompet pengunjung.
            </p>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Alasan Refund *</label>
              <input
                type="text"
                placeholder="Contoh: Pesanan habis / kesalahan input nominal"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={refundBoothMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50 cursor-pointer"
            >
              {refundBoothMutation.isPending ? 'Memproses Refund Saldo...' : 'Konfirmasi Refund Saldo →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Apply to Event */}
      {applyModalEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleApplySubmit}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setApplyModalEvent(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Pengajuan Tenant Vendor</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Ajukan booth merchant untuk event: <strong>{applyModalEvent.title}</strong>.
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Catatan Pengajuan / Portofolio Produk (Opsional)
              </label>
              <textarea
                rows={3}
                placeholder="Contoh: Kami menjual makanan khas nusantara dengan 3 menu andalan..."
                value={applyNotes}
                onChange={(e) => setApplyNotes(e.target.value)}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={applyMutation.isPending}
              className="w-full rounded-xl bg-gradient-to-r from-red-600 to-rose-600 py-3 text-xs font-black text-white hover:from-red-700 hover:to-rose-700 transition disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{applyMutation.isPending ? 'Mengirimkan Pengajuan...' : 'Kirim Pengajuan Vendor →'}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default VendorDashboardPage;
