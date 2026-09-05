import { useQuery } from '@tanstack/react-query';
import adminService from '../api/adminService';

export const useSystemHealth = () =>
  useQuery({
    queryKey: ['admin-system-health'],
    queryFn: () => adminService.getSystemHealth(),
    refetchInterval: 10000, // Refetch health status every 10 seconds
  });

export const useAdminTenants = (page = 1, limit = 20) =>
  useQuery({
    queryKey: ['admin-tenants', page, limit],
    queryFn: () => adminService.listTenants(page, limit),
  });

export const useAdminOrganizers = (page = 1, limit = 20) =>
  useQuery({
    queryKey: ['admin-organizers', page, limit],
    queryFn: () => adminService.listOrganizers(page, limit),
  });

export const useAdminSubscriptions = (page = 1, limit = 20) =>
  useQuery({
    queryKey: ['admin-subscriptions', page, limit],
    queryFn: () => adminService.listSubscriptions(page, limit),
  });

export const useAdminAuditLogs = (page = 1, limit = 20) =>
  useQuery({
    queryKey: ['admin-audit-logs', page, limit],
    queryFn: () => adminService.listAuditLogs(page, limit),
  });

export const useAdminEventsForReview = (status: string = 'PENDING_REVIEW') =>
  useQuery({
    queryKey: ['admin-events-review', status],
    queryFn: () => adminService.listEventsForReview(status),
  });

export const useAdminPromotions = () =>
  useQuery({
    queryKey: ['admin-promotions'],
    queryFn: () => adminService.listPromotions(),
  });

