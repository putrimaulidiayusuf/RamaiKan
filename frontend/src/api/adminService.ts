import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  SystemHealth,
  PlatformOverviewStats,
  TenantAdmin,
  OrganizerAdmin,
  VendorAdmin,
  VenueAdmin,
  CreateVenueAdminPayload,
  UpdateVenueAdminPayload,
  SubscriptionAdmin,
  AuditLogAdmin,
  CreateOrganizerPayload,
  CreateVendorPayload,
  UpdateSubscriptionPayload,
  UserAdmin,
  CreateUserPayload,
  UpdateUserPayload,
  AccessCodeUser,
  AdminWallet,
  AdminRevenueRecord,
} from '../types';

export const adminService = {
  getDashboardOverview: async () => {
    const response = await apiClient.get<ApiResponse<PlatformOverviewStats>>('/admin/dashboard/overview');
    return response.data.data;
  },

  getSystemHealth: async () => {
    const response = await apiClient.get<ApiResponse<SystemHealth>>('/admin/system/health');
    return response.data.data;
  },

  // Users Management CRUD
  listUsers: async (page = 1, limit = 10, search = '', role = 'ALL', status = 'ALL') => {
    const response = await apiClient.get<PaginatedResponse<UserAdmin>>('/admin/users', {
      params: { page, limit, search, role, status },
    });
    return response.data;
  },

  getUser: async (id: string) => {
    const response = await apiClient.get<ApiResponse<UserAdmin>>(`/admin/users/${id}`);
    return response.data.data;
  },

  createUser: async (payload: CreateUserPayload) => {
    const response = await apiClient.post<ApiResponse<UserAdmin>>('/admin/users', payload);
    return response.data;
  },

  updateUser: async (id: string, payload: UpdateUserPayload) => {
    const response = await apiClient.patch<ApiResponse<UserAdmin>>(`/admin/users/${id}`, payload);
    return response.data;
  },

  deleteUser: async (id: string, permanent: boolean = false) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/admin/users/${id}`, {
      params: permanent ? { permanent: true } : undefined,
    });
    return response.data;
  },

  restoreUser: async (id: string) => {
    const response = await apiClient.post<ApiResponse<UserAdmin>>(`/admin/users/${id}/restore`);
    return response.data;
  },

  // Account Settings Access Codes (CRUD & Random generator)
  listAccessCodes: async (page = 1, limit = 10, search = '', role = 'ALL', hasCode = 'ALL') => {
    const response = await apiClient.get<PaginatedResponse<AccessCodeUser>>('/admin/access-codes', {
      params: { page, limit, search, role, hasCode },
    });
    return response.data;
  },

  updateAccessCode: async (userId: string, accessCode: string) => {
    const response = await apiClient.patch<ApiResponse<AccessCodeUser>>(`/admin/access-codes/${userId}`, {
      accessCode,
    });
    return response.data;
  },

  generateRandomAccessCode: async (userId: string) => {
    const response = await apiClient.post<ApiResponse<AccessCodeUser>>(`/admin/access-codes/${userId}/random`);
    return response.data;
  },

  deleteAccessCode: async (userId: string) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/admin/access-codes/${userId}`);
    return response.data;
  },

  batchGenerateAccessCodes: async () => {
    const response = await apiClient.post<ApiResponse<{ updatedCount: number; message: string }>>(
      '/admin/access-codes/batch-random'
    );
    return response.data;
  },

  listTenants: async (page = 1, limit = 10) => {
    const response = await apiClient.get<PaginatedResponse<TenantAdmin>>('/admin/tenants', {
      params: { page, limit },
    });
    return response.data;
  },

  listOrganizers: async (page = 1, limit = 10, search = '', status = 'ALL') => {
    const response = await apiClient.get<PaginatedResponse<OrganizerAdmin>>('/admin/organizers', {
      params: { page, limit, search, status },
    });
    return response.data;
  },

  createOrganizer: async (payload: CreateOrganizerPayload) => {
    const response = await apiClient.post<ApiResponse<any>>('/admin/organizers', payload);
    return response.data;
  },

  listVendors: async (page = 1, limit = 10, search = '', status = 'ALL', type = 'ALL') => {
    const response = await apiClient.get<PaginatedResponse<VendorAdmin>>('/admin/vendors', {
      params: { page, limit, search, status, type },
    });
    return response.data;
  },

  createVendor: async (payload: CreateVendorPayload) => {
    const response = await apiClient.post<ApiResponse<any>>('/admin/vendors', payload);
    return response.data;
  },

  listVenues: async (page = 1, limit = 10, search = '', status = 'ALL') => {
    const response = await apiClient.get<PaginatedResponse<VenueAdmin>>('/admin/venues', {
      params: { page, limit, search, status },
    });
    return response.data;
  },

  createVenue: async (payload: CreateVenueAdminPayload) => {
    const response = await apiClient.post<ApiResponse<VenueAdmin>>('/admin/venues', payload);
    return response.data;
  },

  getVenue: async (id: string) => {
    const response = await apiClient.get<ApiResponse<VenueAdmin>>(`/admin/venues/${id}`);
    return response.data.data;
  },

  updateVenue: async (id: string, payload: UpdateVenueAdminPayload) => {
    const response = await apiClient.patch<ApiResponse<VenueAdmin>>(`/admin/venues/${id}`, payload);
    return response.data;
  },

  updateVenueStatus: async (id: string, status: 'ACTIVE' | 'INACTIVE') => {
    const response = await apiClient.patch<ApiResponse<VenueAdmin>>(`/admin/venues/${id}/status`, { status });
    return response.data;
  },

  deleteVenue: async (id: string) => {
    const response = await apiClient.delete<ApiResponse<null>>(`/admin/venues/${id}`);
    return response.data;
  },

  listSubscriptions: async (page = 1, limit = 10, status = 'ALL', accountType = 'ALL', search = '') => {
    const response = await apiClient.get<PaginatedResponse<SubscriptionAdmin>>('/admin/subscriptions', {
      params: { page, limit, status, accountType, search },
    });
    return response.data;
  },

  getSubscription: async (id: string) => {
    const response = await apiClient.get<ApiResponse<SubscriptionAdmin>>(`/admin/subscriptions/${id}`);
    return response.data.data;
  },

  updateSubscription: async (id: string, payload: UpdateSubscriptionPayload) => {
    const response = await apiClient.patch<ApiResponse<SubscriptionAdmin>>(`/admin/subscriptions/${id}`, payload);
    return response.data;
  },

  uploadContract: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.post<ApiResponse<{ fileUrl: string; fileName: string }>>(
      '/admin/contracts/upload',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
      }
    );
    return response.data.data;
  },

  listAuditLogs: async (page = 1, limit = 10, action = 'ALL') => {
    const response = await apiClient.get<PaginatedResponse<AuditLogAdmin>>('/admin/audit-logs', {
      params: { page, limit, action },
    });
    return response.data;
  },

  listEventsForReview: async (status: string = 'PENDING_REVIEW') => {
    const response = await apiClient.get<ApiResponse<any[]>>('/admin/events', {
      params: { status },
    });
    return response.data.data;
  },

  getEventDetails: async (id: string) => {
    const response = await apiClient.get<ApiResponse<any>>(`/admin/events/${id}`);
    return response.data.data;
  },

  approveEvent: async (id: string, checklist: string[] = [], notes: string = '') => {
    const response = await apiClient.post<ApiResponse<any>>(`/admin/events/${id}/approve`, {
      checklist,
      notes,
    });
    return response.data;
  },

  rejectEvent: async (id: string, reason: string) => {
    const response = await apiClient.post<ApiResponse<any>>(`/admin/events/${id}/reject`, {
      reason,
    });
    return response.data;
  },

  reviewAndPublishEvent: async (eventId: string, checklist: string[]) => {
    const response = await apiClient.post<ApiResponse<any>>(`/admin/events/${eventId}/publish`, {
      checklist,
    });
    return response.data;
  },

  listPromotions: async () => {
    const response = await apiClient.get<ApiResponse<any[]>>('/admin/promotions');
    return response.data.data;
  },

  approvePromotion: async (id: string) => {
    const response = await apiClient.post<ApiResponse<any>>(`/admin/promotions/${id}/approve`);
    return response.data;
  },

  rejectPromotion: async (id: string, reason: string = '') => {
    const response = await apiClient.post<ApiResponse<any>>(`/admin/promotions/${id}/reject`, { reason });
    return response.data;
  },

  // Platform Admin Wallet & Revenue
  getAdminWallet: async () => {
    const response = await apiClient.get<ApiResponse<AdminWallet>>('/admin/wallet');
    return response.data.data;
  },

  listAdminRevenue: async (page = 1, limit = 20, category = 'ALL') => {
    const response = await apiClient.get<PaginatedResponse<AdminRevenueRecord>>('/admin/wallet/revenue', {
      params: { page, limit, category },
    });
    return response.data;
  },

  // Platform Payout Management
  listPayouts: async (page = 1, limit = 10, status = '') => {
    const response = await apiClient.get<PaginatedResponse<any>>('/admin/payouts', {
      params: { page, limit, status: status || undefined },
    });
    return response.data;
  },

  approvePayout: async (payoutId: string) => {
    const response = await apiClient.post<ApiResponse<any>>(`/admin/payouts/${payoutId}/approve`);
    return response.data;
  },

  rejectPayout: async (payoutId: string, reason = '') => {
    const response = await apiClient.post<ApiResponse<any>>(`/admin/payouts/${payoutId}/reject`, { reason });
    return response.data;
  },
};

export default adminService;

