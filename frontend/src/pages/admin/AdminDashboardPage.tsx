import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  useSystemHealth,
  useAdminTenants,
  useAdminOrganizers,
  useAdminSubscriptions,
  useAdminAuditLogs,
  useAdminEventsForReview,
  useAdminPromotions,
} from '../../hooks/useAdmin';
import adminService from '../../api/adminService';
import {
  Activity, Building, Users, Calendar, RefreshCw,
  Database, Server, CreditCard, FileText, ChevronLeft, ChevronRight,
  ShieldCheck, Megaphone, CheckCircle2, AlertTriangle, X, CheckSquare,
  Ticket, Clock, DoorOpen
} from 'lucide-react';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export const AdminDashboardPage = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'health' | 'events' | 'promotions' | 'tenants' | 'organizers' | 'subscriptions' | 'audit'>('events');

  // Review event state
  const [selectedReviewEvent, setSelectedReviewEvent] = useState<any | null>(null);
  const [reviewChecklist, setReviewChecklist] = useState<Record<string, boolean>>({
    legalitas: false,
    venue: false,
    kuota: false,
    gate: false,
  });
  const [isPublishing, setIsPublishing] = useState(false);

  // Pagination states
  const [tenantPage, setTenantPage] = useState(1);
  const [organizerPage, setOrganizerPage] = useState(1);
  const [subPage, setSubPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);

  // Queries
  const { data: health, isLoading: isHealthLoading, refetch: refetchHealth } = useSystemHealth();
  const { data: eventsForReview, isLoading: isEventsLoading, refetch: refetchEvents } = useAdminEventsForReview('PENDING_REVIEW');
  const { data: promotionsData, isLoading: isPromotionsLoading, refetch: refetchPromotions } = useAdminPromotions();
  const { data: tenantsData, isLoading: isTenantsLoading } = useAdminTenants(tenantPage, 10);
  const { data: organizersData, isLoading: isOrganizersLoading } = useAdminOrganizers(organizerPage, 10);
  const { data: subsData, isLoading: isSubsLoading } = useAdminSubscriptions(subPage, 10);
  const { data: auditData, isLoading: isAuditLoading } = useAdminAuditLogs(auditPage, 10);

  const pendingEvents = eventsForReview ?? [];
  const promotions = promotionsData ?? [];
  const tenants = tenantsData?.data ?? [];
  const tenantsPag = tenantsData?.pagination;

  const organizers = organizersData?.data ?? [];
  const organizersPag = organizersData?.pagination;

  const subscriptions = subsData?.data ?? [];
  const subsPag = subsData?.pagination;

  const auditLogs = auditData?.data ?? [];
  const auditPag = auditData?.pagination;

  const isAllChecklistChecked =
    reviewChecklist.legalitas &&
    reviewChecklist.venue &&
    reviewChecklist.kuota &&
    reviewChecklist.gate;

  const handleOpenReviewModal = (event: any) => {
    setSelectedReviewEvent(event);
    setReviewChecklist({
      legalitas: false,
      venue: false,
      kuota: false,
      gate: false,
    });
  };

  const handlePublishEvent = async () => {
    if (!selectedReviewEvent || !isAllChecklistChecked) return;
    try {
      setIsPublishing(true);
      const checklistItems = [
        'Dokumen legalitas, izin keramaian Polda/Polres, & NIB terverifikasi valid',
        'Lokasi venue & jam sewa operasional telah terkonfirmasi',
        'Kuota kapasitas & skema tier tiket sesuai regulasi',
        'Kesiapan pintu gate scanner & pengamanan acara',
      ];
      await adminService.reviewAndPublishEvent(selectedReviewEvent.id, checklistItems);
      alert(`Event "${selectedReviewEvent.title}" berhasil diverifikasi dan DIPUBLIKASIKAN ke publik!`);
      setSelectedReviewEvent(null);
      queryClient.invalidateQueries({ queryKey: ['admin-events-review'] });
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal mempublikasikan event');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Portal Platform Super Admin</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Supervisi Multi-Tenant SaaS, Verifikasi Publikasi Event, Materi Promosi 3:4, & Monitoring Platform.
          </p>
        </div>
        <span className="rounded-full bg-red-100 px-3.5 py-1 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
          ROLE: SUPER_ADMIN
        </span>
      </div>

      {/* Navigation Tabs */}
      <div className="flex space-x-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {[
          {
            id: 'events',
            label: 'Review & Approval Event',
            icon: ShieldCheck,
            badge: pendingEvents.length > 0 ? pendingEvents.length : undefined,
          },
          {
            id: 'promotions',
            label: 'Pengajuan Promosi Acara',
            icon: Megaphone,
            badge: promotions.length > 0 ? promotions.length : undefined,
          },
          { id: 'health', label: 'Health & Monitoring', icon: Activity },
          {
            id: 'tenants',
            label: 'Tenant Directory',
            icon: Building,
            badge: tenantsPag?.totalItems ?? tenants.length,
          },
          {
            id: 'organizers',
            label: 'Organizers',
            icon: Users,
            badge: organizersPag?.totalItems ?? organizers.length,
          },
          {
            id: 'subscriptions',
            label: 'SaaS Subscriptions',
            icon: CreditCard,
            badge: subsPag?.totalItems ?? subscriptions.length,
          },
          {
            id: 'audit',
            label: 'Security Audit Logs',
            icon: FileText,
            badge: auditPag?.totalItems ?? auditLogs.length,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center space-x-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                activeTab === tab.id
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`ml-1.5 rounded-full px-2 py-0.5 text-[10px] font-black ${
                    activeTab === tab.id
                      ? 'bg-white text-red-700'
                      : 'bg-red-500 text-white'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB: REVIEW & APPROVAL EVENT */}
      {activeTab === 'events' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-red-600" />
                <span>Antrean Review Publikasi Event</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Verifikasi kelayakan legalitas dokumen (format foto 3:4/berkas), master venue & jam sewa, alokasi tiket, dan gate scanner sebelum dipublikasikan.
              </p>
            </div>
            <button
              onClick={() => refetchEvents()}
              className="flex items-center space-x-1.5 text-xs font-bold text-red-600 hover:text-red-700 dark:text-red-400 self-start sm:self-auto bg-red-50 dark:bg-red-950/40 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900/50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Muat Ulang Antrean</span>
            </button>
          </div>

          {isEventsLoading ? (
            <div className="h-48 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
          ) : pendingEvents.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 p-12 text-center text-slate-500 dark:border-slate-800 dark:text-slate-400 space-y-3">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500 opacity-80" />
              <h4 className="font-extrabold text-base text-slate-800 dark:text-slate-200">Semua Pengajuan Event Telah Diproses</h4>
              <p className="text-xs max-w-md mx-auto">
                Tidak ada event baru yang menunggu review publikasi saat ini. Seluruh event yang disetujui telah terbit ke publik.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
              {pendingEvents.map((ev: any) => (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition dark:border-slate-800 dark:bg-slate-900 space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="rounded-full bg-yellow-100 border border-yellow-300 text-yellow-900 dark:bg-yellow-950/80 dark:border-yellow-700 dark:text-yellow-300 text-[10px] font-black px-2.5 py-0.5 uppercase tracking-wide">
                          ⏳ PENDING REVIEW
                        </span>
                        <span className="rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 text-[10px] font-bold px-2 py-0.5">
                          {ev.scale === 'LARGE' ? '🏟️ Skala Besar' : '☕ Skala Kecil'}
                        </span>
                      </div>
                    </div>

                    <div className="flex gap-3 items-center">
                      <img
                        src={ev.bannerUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=80'}
                        alt={ev.title}
                        className="h-16 w-16 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-slate-800"
                      />
                      <div className="space-y-1 overflow-hidden">
                        <h4 className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                          {ev.title}
                        </h4>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {ev.organizer?.companyName ? `🏢 ${ev.organizer.companyName} · ` : ''}{ev.venue?.name || 'Venue Belum Dipilih'} · {ev.venue?.city || 'Indonesia'}
                        </p>
                        <p className="text-[10px] text-slate-400 dark:text-slate-500">
                          Mulai: {formatDate(ev.startAt)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 p-2 rounded-2xl bg-slate-50 dark:bg-slate-800/50 text-center text-[10px]">
                      <div>
                        <p className="text-slate-400 font-bold">Tiket</p>
                        <p className="font-black text-slate-800 dark:text-slate-200">{ev.ticketsCount ?? 0} Tier</p>
                      </div>
                      <div>
                        <p className="text-slate-400 font-bold">Rundown</p>
                        <p className="font-black text-slate-800 dark:text-slate-200">{ev.schedulesCount ?? 0} Sesi</p>
                      </div>
                      <div>
                        <p className="text-slate-400 font-bold">Gate</p>
                        <p className="font-black text-slate-800 dark:text-slate-200">{ev.gatesCount ?? 0} Pintu</p>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenReviewModal(ev)}
                    className="w-full rounded-2xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold py-2.5 px-4 shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CheckSquare className="h-4 w-4" />
                    <span>Review Kelayakan Event →</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: PENGAJUAN PROMOSI ACARA */}
      {activeTab === 'promotions' && (
        <div className="space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
            <div>
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Megaphone className="h-5 w-5 text-purple-600" />
                <span>Pengajuan Materi Promosi Acara (Format Foto 3:4 & Deskripsi)</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Materi promosi yang diajukan oleh Organizer untuk dipromosikan tim platform. Poster foto menggunakan standar rasio 3:4 dan teks maksimal 1.000 karakter.
              </p>
            </div>
            <button
              onClick={() => refetchPromotions()}
              className="flex items-center space-x-1.5 text-xs font-bold text-purple-600 hover:text-purple-700 dark:text-purple-400 self-start sm:self-auto bg-purple-50 dark:bg-purple-950/40 px-3 py-1.5 rounded-xl border border-purple-200 dark:border-purple-900/50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh Materi</span>
            </button>
          </div>

          {isPromotionsLoading ? (
            <div className="h-48 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800" />
          ) : promotions.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-200 p-12 text-center text-slate-500 dark:border-slate-800 dark:text-slate-400 space-y-3">
              <Megaphone className="mx-auto h-12 w-12 text-purple-400 opacity-80" />
              <h4 className="font-extrabold text-base text-slate-800 dark:text-slate-200">Belum Ada Pengajuan Materi Promosi</h4>
              <p className="text-xs max-w-md mx-auto">
                Organizer belum mengajukan materi promosi poster 3:4 untuk event yang sedang aktif.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
              {promotions.map((p: any) => (
                <div
                  key={p.id}
                  className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 text-[10px] font-black px-2.5 py-0.5 uppercase tracking-wide">
                        PROMOSI: {p.promotionStatus || 'REQUESTED'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-bold">
                        {p.scale === 'LARGE' ? '🏟️ Skala Besar' : '☕ Skala Kecil'}
                      </span>
                    </div>

                    {/* Poster Rasio 3:4 */}
                    <div className="relative aspect-[3/4] w-full max-w-[240px] mx-auto rounded-2xl overflow-hidden border-2 border-purple-500/30 bg-black/90 shadow-md">
                      <img
                        src={p.promotionBannerUrl || p.bannerUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80'}
                        alt={p.title}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute top-2 right-2 bg-black/70 text-white text-[9px] font-black px-2 py-0.5 rounded-full">
                        FORMAT 3:4
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">
                        {p.title}
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Venue: <span className="font-bold text-slate-700 dark:text-slate-300">{p.venue?.name || 'Venue Terkonfirmasi'}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 dark:text-slate-500">
                        Jadwal: {formatDate(p.startAt)} s/d {formatDate(p.endAt)}
                      </p>
                    </div>

                    <div className="rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/40 p-3 space-y-1">
                      <div className="flex items-center justify-between text-[10px] font-bold text-purple-800 dark:text-purple-300">
                        <span>Teks Deskripsi Promosi:</span>
                        <span>{p.promotionDescription?.length ?? 0} / 1000 Karakter</span>
                      </div>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-h-36 overflow-y-auto pr-1">
                        {p.promotionDescription || 'Tidak ada deskripsi promosi yang disertakan.'}
                      </p>
                    </div>
                  </div>

                  <div className="text-[11px] text-center text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                    Materi Siap Digunakan untuk Publikasi Saluran Resmi
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 1: SYSTEM HEALTH & MONITORING */}
      {activeTab === 'health' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="font-bold text-slate-900 dark:text-white">Status Platform Real-Time</h3>
            <button
              onClick={() => refetchHealth()}
              className="flex items-center space-x-1 text-xs font-semibold text-red-600 hover:underline dark:text-red-400"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh Status (Auto 10s)</span>
            </button>
          </div>

          {isHealthLoading ? (
            <div className="h-36 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {/* System Banner Status */}
              <div className="rounded-3xl border border-emerald-200 bg-emerald-50/60 p-6 dark:border-emerald-900/50 dark:bg-emerald-950/20 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Server className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                    <div>
                      <h4 className="font-extrabold text-emerald-900 dark:text-emerald-200">System Gateway API</h4>
                      <p className="text-xs text-emerald-700 dark:text-emerald-300">Status: {health?.status?.toUpperCase() || 'OK'}</p>
                    </div>
                  </div>
                  <span className="flex h-3 w-3 rounded-full bg-emerald-500 ring-4 ring-emerald-200 dark:ring-emerald-900" />
                </div>
              </div>

              {/* Database Status */}
              <div className="rounded-3xl border border-blue-200 bg-blue-50/60 p-6 dark:border-blue-900/50 dark:bg-blue-950/20 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <Database className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                    <div>
                      <h4 className="font-extrabold text-blue-900 dark:text-blue-200">Database Connection</h4>
                      <p className="text-xs text-blue-700 dark:text-blue-300">Probe Status: {health?.database?.toUpperCase() || 'OK'}</p>
                    </div>
                  </div>
                  <span className="flex h-3 w-3 rounded-full bg-blue-500 ring-4 ring-blue-200 dark:ring-blue-900" />
                </div>
              </div>
            </div>
          )}

          {/* Metric Overview Grid */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Total Tenant Active</span>
                <Building className="h-5 w-5 text-indigo-500" />
              </div>
              <p className="text-3xl font-black text-slate-900 dark:text-white">
                {health?.tenants ?? 0}
              </p>
              <p className="text-xs text-slate-500">Organisasi SaaS terdaftar</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Total Registered Users</span>
                <Users className="h-5 w-5 text-purple-500" />
              </div>
              <p className="text-3xl font-black text-slate-900 dark:text-white">
                {health?.users ?? 0}
              </p>
              <p className="text-xs text-slate-500">Pengguna platform</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Total Event Acara</span>
                <Calendar className="h-5 w-5 text-pink-500" />
              </div>
              <p className="text-3xl font-black text-slate-900 dark:text-white">
                {health?.events ?? 0}
              </p>
              <p className="text-xs text-slate-500">Acara dibuat di platform</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TENANT DIRECTORY */}
      {activeTab === 'tenants' && (
        <div className="space-y-6">
          <h3 className="font-bold text-slate-900 dark:text-white">Direktori Multi-Tenant SaaS ({tenants.length})</h3>

          {isTenantsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : tenants.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada tenant SaaS terdaftar.</p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {tenants.map((tenant) => (
                <div key={tenant.id} className="flex items-center justify-between p-4">
                  <div>
                    <div className="flex items-center space-x-2">
                      <h4 className="font-bold text-slate-900 dark:text-white">{tenant.name}</h4>
                      <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                        {tenant.plan || 'ENTERPRISE'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono">
                      ID: {tenant.id} {tenant.subdomain && `· Subdomain: ${tenant.subdomain}.ramaikan.com`}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(tenant.createdAt)}</span>
                </div>
              ))}
            </div>
          )}

          {tenantsPag && tenantsPag.totalPages > 1 && (
            <div className="flex items-center justify-center space-x-3 pt-4">
              <button
                onClick={() => setTenantPage((p) => Math.max(1, p - 1))}
                disabled={tenantPage <= 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {tenantPage} / {tenantsPag.totalPages}
              </span>
              <button
                onClick={() => setTenantPage((p) => Math.min(tenantsPag.totalPages, p + 1))}
                disabled={tenantPage >= tenantsPag.totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ORGANIZERS */}
      {activeTab === 'organizers' && (
        <div className="space-y-6">
          <h3 className="font-bold text-slate-900 dark:text-white">Direktori Event Organizer ({organizers.length})</h3>

          {isOrganizersLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : organizers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada organizer terdaftar.</p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {organizers.map((org) => (
                <div key={org.id} className="flex items-center justify-between p-4">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white">{org.name}</h4>
                    <p className="text-xs text-slate-500 font-mono">
                      ID: {org.id} {org.userId && `· User ID: ${org.userId}`}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(org.createdAt)}</span>
                </div>
              ))}
            </div>
          )}

          {organizersPag && organizersPag.totalPages > 1 && (
            <div className="flex items-center justify-center space-x-3 pt-4">
              <button
                onClick={() => setOrganizerPage((p) => Math.max(1, p - 1))}
                disabled={organizerPage <= 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {organizerPage} / {organizersPag.totalPages}
              </span>
              <button
                onClick={() => setOrganizerPage((p) => Math.min(organizersPag.totalPages, p + 1))}
                disabled={organizerPage >= organizersPag.totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SAAS SUBSCRIPTIONS */}
      {activeTab === 'subscriptions' && (
        <div className="space-y-6">
          <h3 className="font-bold text-slate-900 dark:text-white">Langganan Paket SaaS Tenant ({subscriptions.length})</h3>

          {isSubsLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : subscriptions.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada paket langganan aktif.</p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {subscriptions.map((sub) => (
                <div key={sub.id} className="flex items-center justify-between p-4">
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-900 dark:text-white">Plan: {sub.plan}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        sub.status === 'ACTIVE'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {sub.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono">Tenant ID: {sub.tenantId}</p>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <p>Mulai: {formatDate(sub.startsAt)}</p>
                    <p>Berakhir: {formatDate(sub.expiresAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {subsPag && subsPag.totalPages > 1 && (
            <div className="flex items-center justify-center space-x-3 pt-4">
              <button
                onClick={() => setSubPage((p) => Math.max(1, p - 1))}
                disabled={subPage <= 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {subPage} / {subsPag.totalPages}
              </span>
              <button
                onClick={() => setSubPage((p) => Math.min(subsPag.totalPages, p + 1))}
                disabled={subPage >= subsPag.totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          <h3 className="font-bold text-slate-900 dark:text-white">Rekap Audit Log Keamanan Platform</h3>

          {isAuditLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : auditLogs.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Belum ada catatan audit log.</p>
          ) : (
            <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {auditLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between p-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                        {log.action}
                      </span>
                      {log.resource && (
                        <span className="text-xs text-slate-500">Target: {log.resource}</span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 font-mono">
                      User: {log.userId || 'system'} {log.ipAddress && `· IP: ${log.ipAddress}`}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(log.createdAt)}</span>
                </div>
              ))}
            </div>
          )}

          {auditPag && auditPag.totalPages > 1 && (
            <div className="flex items-center justify-center space-x-3 pt-4">
              <button
                onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                disabled={auditPage <= 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {auditPage} / {auditPag.totalPages}
              </span>
              <button
                onClick={() => setAuditPage((p) => Math.min(auditPag.totalPages, p + 1))}
                disabled={auditPage >= auditPag.totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* MODAL REVIEW EVENT SUPERADMIN */}
      {selectedReviewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-6">
            <button
              type="button"
              onClick={() => setSelectedReviewEvent(null)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-500/10 text-red-600">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
                  Verifikasi Kelayakan & Publikasi Event
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review menyeluruh sebelum event disetujui untuk tayang publik di platform RamaiKan.
                </p>
              </div>
            </div>

            {/* Event Summary Card */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50 space-y-3">
              <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                <img
                  src={selectedReviewEvent.bannerUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=400&auto=format&fit=crop&q=80'}
                  alt={selectedReviewEvent.title}
                  className="h-20 w-28 rounded-xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-extrabold text-base text-slate-900 dark:text-white">
                      {selectedReviewEvent.title}
                    </h4>
                    <span className="rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-black px-2 py-0.5">
                      {selectedReviewEvent.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Venue: <strong>{selectedReviewEvent.venue?.name || 'Venue Utama'}</strong> ({selectedReviewEvent.venue?.capacity?.toLocaleString() || 0} pax) · Jam Sewa Operasional: {selectedReviewEvent.venue?.openingTime || '08:00'} - {selectedReviewEvent.venue?.closingTime || '23:00'} WIB
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Jadwal Event: {formatDate(selectedReviewEvent.startAt)} s/d {formatDate(selectedReviewEvent.endAt)}
                  </p>
                </div>
              </div>
            </div>

            {/* Detail Komponen Event */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/30 space-y-1">
                <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                  <Ticket className="h-3.5 w-3.5 text-blue-500" />
                  <span>Kategori Tiket</span>
                </p>
                <p className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
                  {selectedReviewEvent.ticketsCount ?? 0} Tier Dikonfigurasi
                </p>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/30 space-y-1">
                <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-amber-500" />
                  <span>Sesi Rundown</span>
                </p>
                <p className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
                  {selectedReviewEvent.schedulesCount ?? 0} Sesi Acara
                </p>
              </div>

              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/30 space-y-1">
                <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                  <DoorOpen className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Pintu Masuk</span>
                </p>
                <p className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
                  {selectedReviewEvent.gatesCount ?? 0} Gate Scanner
                </p>
              </div>
            </div>

            {/* Syarat Verifikasi Checkbox (Mandatory Requirement from User) */}
            <div className="rounded-2xl border-2 border-red-500/30 bg-red-500/5 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
                <h4 className="font-black text-sm text-red-900 dark:text-red-300">
                  Checklist Wajib Verifikasi Superadmin
                </h4>
              </div>
              <p className="text-xs text-red-800 dark:text-red-300">
                Sesuai instruksi regulasi, Admin wajib memeriksa dan <strong>mencentang seluruh 4 poin verifikasi</strong> kelayakan di bawah ini sebelum tombol publikasi dapat diaktifkan:
              </p>

              <div className="space-y-2.5 pt-1">
                {[
                  {
                    key: 'legalitas',
                    title: '1. Dokumen Kepatuhan & Perizinan (Rasio 3:4 / Berkas Legalitas)',
                    desc: 'Izin keramaian kepolisian Polda/Polres, NIB, dan kelengkapan regulasi acara telah dicek validitasnya.',
                  },
                  {
                    key: 'venue',
                    title: '2. Ketersediaan Venue & Jam Sewa Operasional',
                    desc: 'Master venue telah disewa resmi dan jam pelaksanaan acara berada dalam rentang jam sewa venue.',
                  },
                  {
                    key: 'kuota',
                    title: '3. Skema Tier Tiket & Kapasitas Kuota',
                    desc: 'Kapasitas tier tiket tidak melebihi batas daya tampung maksimal venue dan tata letak kursi teratur.',
                  },
                  {
                    key: 'gate',
                    title: '4. Kesiapan Pintu Masuk / Gate Scanner Acara',
                    desc: 'Akses gate masuk dan scanner tiket telah terkonfigurasi untuk pemeriksaan barcode pengunjung.',
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className={`flex items-start gap-3 p-3 rounded-xl border transition cursor-pointer ${
                      reviewChecklist[item.key]
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-950 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
                        : 'bg-white border-slate-200 text-slate-800 dark:bg-slate-800/60 dark:border-slate-700 dark:text-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={reviewChecklist[item.key]}
                      onChange={(e) =>
                        setReviewChecklist((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-4 w-4 rounded-md border-slate-300 text-red-600 focus:ring-red-500 shrink-0 cursor-pointer"
                    />
                    <div className="space-y-0.5">
                      <p className="font-extrabold text-xs">{item.title}</p>
                      <p className="text-[11px] opacity-80">{item.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedReviewEvent(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Tutup Review
              </button>

              <button
                type="button"
                disabled={!isAllChecklistChecked || isPublishing}
                onClick={handlePublishEvent}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black transition shadow-lg ${
                  isAllChecklistChecked
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:from-emerald-700 hover:to-teal-700 shadow-emerald-500/30 cursor-pointer'
                    : 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-600 cursor-not-allowed shadow-none'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>
                  {isPublishing
                    ? 'Memproses Publikasi...'
                    : isAllChecklistChecked
                    ? '🚀 Setujui & Publikasikan Event (PUBLISHED) →'
                    : '🔒 Centang Semua 4 Checkbox untuk Publikasi'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;

