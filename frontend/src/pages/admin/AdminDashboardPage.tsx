import { useState } from 'react';
import {
  useSystemHealth,
  useAdminTenants,
  useAdminOrganizers,
  useAdminSubscriptions,
  useAdminAuditLogs,
} from '../../hooks/useAdmin';
import {
  Activity, Building, Users, Calendar, RefreshCw,
  Database, Server, CreditCard, FileText, ChevronLeft, ChevronRight
} from 'lucide-react';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export const AdminDashboardPage = () => {
  const [activeTab, setActiveTab] = useState<'health' | 'tenants' | 'organizers' | 'subscriptions' | 'audit'>('health');

  // Pagination states
  const [tenantPage, setTenantPage] = useState(1);
  const [organizerPage, setOrganizerPage] = useState(1);
  const [subPage, setSubPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);

  // Queries
  const { data: health, isLoading: isHealthLoading, refetch: refetchHealth } = useSystemHealth();
  const { data: tenantsData, isLoading: isTenantsLoading } = useAdminTenants(tenantPage, 10);
  const { data: organizersData, isLoading: isOrganizersLoading } = useAdminOrganizers(organizerPage, 10);
  const { data: subsData, isLoading: isSubsLoading } = useAdminSubscriptions(subPage, 10);
  const { data: auditData, isLoading: isAuditLoading } = useAdminAuditLogs(auditPage, 10);

  const tenants = tenantsData?.data ?? [];
  const tenantsPag = tenantsData?.pagination;

  const organizers = organizersData?.data ?? [];
  const organizersPag = organizersData?.pagination;

  const subscriptions = subsData?.data ?? [];
  const subsPag = subsData?.pagination;

  const auditLogs = auditData?.data ?? [];
  const auditPag = auditData?.pagination;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Portal Platform Super Admin</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Supervisi Multi-Tenant SaaS, Paket Langganan, Audit Log Keamanan, & System Health.
          </p>
        </div>
        <span className="rounded-full bg-red-100 px-3.5 py-1 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
          ROLE: SUPER_ADMIN
        </span>
      </div>

      {/* Navigation Tabs */}
      <div className="flex space-x-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'health', label: 'Health & Monitoring', icon: Activity },
          { id: 'tenants', label: 'Tenant Directory', icon: Building },
          { id: 'organizers', label: 'Organizers', icon: Users },
          { id: 'subscriptions', label: 'SaaS Subscriptions', icon: CreditCard },
          { id: 'audit', label: 'Security Audit Logs', icon: FileText },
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
            </button>
          );
        })}
      </div>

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
    </div>
  );
};

export default AdminDashboardPage;
