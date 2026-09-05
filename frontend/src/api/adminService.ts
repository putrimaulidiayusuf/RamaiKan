import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  SystemHealth,
  TenantAdmin,
  OrganizerAdmin,
  SubscriptionAdmin,
  AuditLogAdmin,
} from '../types';

export const adminService = {
  getSystemHealth: async () => {
    const response = await apiClient.get<ApiResponse<SystemHealth>>('/admin/system/health');
    return response.data.data;
  },

  listTenants: async (page = 1, limit = 20) => {
    const response = await apiClient.get<PaginatedResponse<TenantAdmin>>('/admin/tenants', {
      params: { page, limit },
    });
    return response.data;
  },

  listOrganizers: async (page = 1, limit = 20) => {
    const response = await apiClient.get<PaginatedResponse<OrganizerAdmin>>('/admin/organizers', {
      params: { page, limit },
    });
    return response.data;
  },

  listSubscriptions: async (page = 1, limit = 20) => {
    const response = await apiClient.get<PaginatedResponse<SubscriptionAdmin>>('/admin/subscriptions', {
      params: { page, limit },
    });
    return response.data;
  },

  listAuditLogs: async (page = 1, limit = 20) => {
    const response = await apiClient.get<PaginatedResponse<AuditLogAdmin>>('/admin/audit-logs', {
      params: { page, limit },
    });
    return response.data;
  },

  listEventsForReview: async (status: string = 'PENDING_REVIEW') => {
    const response = await apiClient.get<ApiResponse<any[]>>('/admin/events', {
      params: { status },
    });
    return response.data.data;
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
};

export default adminService;

