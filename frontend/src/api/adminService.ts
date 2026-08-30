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
};

export default adminService;
