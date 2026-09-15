import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import adminService from '../api/adminService';
import type {
  CreateOrganizerPayload,
  CreateVendorPayload,
  CreateVenueAdminPayload,
  UpdateVenueAdminPayload,
  UpdateSubscriptionPayload,
  CreateUserPayload,
  UpdateUserPayload,
} from '../types';

export const useAdminDashboardOverview = () =>
  useQuery({
    queryKey: ['admin-dashboard-overview'],
    queryFn: () => adminService.getDashboardOverview(),
    refetchInterval: 15000,
  });

export const useSystemHealth = () =>
  useQuery({
    queryKey: ['admin-system-health'],
    queryFn: () => adminService.getSystemHealth(),
    refetchInterval: 10000,
  });

// User Management Hooks
export const useAdminUsers = (page = 1, limit = 10, search = '', role = 'ALL', status = 'ALL') =>
  useQuery({
    queryKey: ['admin-users', page, limit, search, role, status],
    queryFn: () => adminService.listUsers(page, limit, search, role, status),
  });

export const useCreateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateUserPayload) => adminService.createUser(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-organizers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useUpdateUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateUserPayload }) =>
      adminService.updateUser(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-organizers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useDeleteUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: string | { id: string; permanent?: boolean }) => {
      const id = typeof args === 'string' ? args : args.id;
      const permanent = typeof args === 'string' ? false : (args.permanent ?? false);
      return adminService.deleteUser(id, permanent);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-organizers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useRestoreUser = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminService.restoreUser(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-organizers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

// Access Code Management Hooks
export const useAdminAccessCodes = (page = 1, limit = 10, search = '', role = 'ALL', hasCode = 'ALL') =>
  useQuery({
    queryKey: ['admin-access-codes', page, limit, search, role, hasCode],
    queryFn: () => adminService.listAccessCodes(page, limit, search, role, hasCode),
  });

export const useUpdateAccessCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, accessCode }: { userId: string; accessCode: string }) =>
      adminService.updateAccessCode(userId, accessCode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
};

export const useGenerateRandomAccessCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminService.generateRandomAccessCode(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
};

export const useDeleteAccessCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminService.deleteAccessCode(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
};

export const useBatchGenerateAccessCodes = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminService.batchGenerateAccessCodes(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
  });
};

export const useAdminTenants = (page = 1, limit = 10) =>
  useQuery({
    queryKey: ['admin-tenants', page, limit],
    queryFn: () => adminService.listTenants(page, limit),
  });

export const useAdminOrganizers = (page = 1, limit = 10, search = '', status = 'ALL') =>
  useQuery({
    queryKey: ['admin-organizers', page, limit, search, status],
    queryFn: () => adminService.listOrganizers(page, limit, search, status),
  });

export const useCreateOrganizer = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateOrganizerPayload) => adminService.createOrganizer(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-organizers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useAdminVendors = (page = 1, limit = 10, search = '', status = 'ALL', type = 'ALL') =>
  useQuery({
    queryKey: ['admin-vendors', page, limit, search, status, type],
    queryFn: () => adminService.listVendors(page, limit, search, status, type),
  });

export const useCreateVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateVendorPayload) => adminService.createVendor(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useAdminVenues = (page = 1, limit = 10, search = '', status = 'ALL') =>
  useQuery({
    queryKey: ['admin-venues', page, limit, search, status],
    queryFn: () => adminService.listVenues(page, limit, search, status),
  });

export const useCreateVenue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateVenueAdminPayload) => adminService.createVenue(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-venues'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useUpdateVenue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateVenueAdminPayload }) =>
      adminService.updateVenue(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-venues'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useUpdateVenueStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) =>
      adminService.updateVenueStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-venues'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useDeleteVenue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminService.deleteVenue(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-venues'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useAdminSubscriptions = (page = 1, limit = 10, status = 'ALL', accountType = 'ALL', search = '') =>
  useQuery({
    queryKey: ['admin-subscriptions', page, limit, status, accountType, search],
    queryFn: () => adminService.listSubscriptions(page, limit, status, accountType, search),
  });

export const useUpdateSubscription = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateSubscriptionPayload }) =>
      adminService.updateSubscription(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
      queryClient.invalidateQueries({ queryKey: ['admin-subscriptions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-organizers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useAdminAuditLogs = (page = 1, limit = 10, action = 'ALL') =>
  useQuery({
    queryKey: ['admin-audit-logs', page, limit, action],
    queryFn: () => adminService.listAuditLogs(page, limit, action),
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

export const useApprovePromotion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminService.approvePromotion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
};

export const useRejectPromotion = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      adminService.rejectPromotion(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-promotions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
};

export const useAdminWallet = () =>
  useQuery({
    queryKey: ['admin-wallet'],
    queryFn: () => adminService.getAdminWallet(),
  });

export const useAdminRevenue = (page = 1, limit = 20, category = 'ALL') =>
  useQuery({
    queryKey: ['admin-revenue', page, limit, category],
    queryFn: () => adminService.listAdminRevenue(page, limit, category),
  });

export const useAdminPayouts = (page = 1, limit = 10, status = '') =>
  useQuery({
    queryKey: ['admin-payouts', page, limit, status],
    queryFn: () => adminService.listPayouts(page, limit, status),
  });

export const useApprovePayout = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payoutId: string) => adminService.approvePayout(payoutId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['organizer-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['admin-wallet'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] });
    },
  });
};

export const useRejectPayout = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payoutId, reason }: { payoutId: string; reason?: string }) =>
      adminService.rejectPayout(payoutId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['organizer-payouts'] });
    },
  });
};

