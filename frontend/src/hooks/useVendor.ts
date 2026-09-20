import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import vendorService from '../api/vendorService';

export const useVendorOverview = () => {
  return useQuery({
    queryKey: ['vendor', 'overview'],
    queryFn: vendorService.getOverview,
  });
};

export const useVendorProfile = () => {
  return useQuery({
    queryKey: ['vendor', 'profile'],
    queryFn: vendorService.getProfile,
  });
};

export const useAvailableEvents = () => {
  return useQuery({
    queryKey: ['vendor', 'available-events'],
    queryFn: vendorService.getAvailableEvents,
  });
};

export const useApplyToEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, notes }: { eventId: string; notes?: string }) =>
      vendorService.applyToEvent(eventId, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'available-events'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'applications'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'invitations'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors'] });
    },
  });
};

export const useVendorApplications = () => {
  return useQuery({
    queryKey: ['vendor', 'applications'],
    queryFn: vendorService.getApplications,
  });
};

export const useVendorInvitations = () => {
  return useQuery({
    queryKey: ['vendor', 'invitations'],
    queryFn: vendorService.getInvitations,
  });
};

export const useRespondToInvitation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ invitationId, accept }: { invitationId: string; accept: boolean }) =>
      vendorService.respondToInvitation(invitationId, accept),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'invitations'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'applications'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'available-events'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'overview'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors'] });
    },
  });
};

export const useVendorBooths = () => {
  return useQuery({
    queryKey: ['vendor', 'booths'],
    queryFn: vendorService.getMyBooths,
  });
};

export const useCreateVendorBooth = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: vendorService.createBooth,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'overview'] });
    },
  });
};

export const useUpdateVendorBooth = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ boothId, payload }: { boothId: string; payload: import('../types/vendor').UpdateBoothPayload }) =>
      vendorService.updateBooth(boothId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'overview'] });
    },
  });
};

export const useDeleteVendorBooth = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: vendorService.deleteBooth,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'overview'] });
    },
  });
};

// ==========================================
// Organizer-side Hooks
// ==========================================

export const useVendorDirectory = (search: string = '') => {
  return useQuery({
    queryKey: ['organizer', 'vendor-directory', search],
    queryFn: () => vendorService.searchVendorDirectory(search),
  });
};

export const useOrganizerEventVendors = (eventId: string, status?: string) => {
  return useQuery({
    queryKey: ['organizer', 'event-vendors', eventId, status],
    queryFn: () => vendorService.listEventVendors(eventId, status),
    enabled: !!eventId,
  });
};

export const useInviteVendorToEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, vendorId, notes }: { eventId: string; vendorId: string; notes?: string }) =>
      vendorService.inviteVendorToEvent(eventId, vendorId, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'vendors'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'vendor-directory'] });
    },
  });
};

export const useReviewVendorApplication = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      applicationId,
      approve,
    }: {
      eventId: string;
      applicationId: string;
      approve: boolean;
    }) => vendorService.reviewApplication(eventId, applicationId, approve),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'vendors'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'vendor-directory'] });
    },
  });
};

export const useAssignVendorBooth = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      eventId,
      vendorId,
      boothName,
      boothLocation,
    }: {
      eventId: string;
      vendorId: string;
      boothName: string;
      boothLocation?: string;
    }) => vendorService.assignBooth(eventId, vendorId, boothName, boothLocation),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors', variables.eventId] });
    },
  });
};

// ==========================================
// Vendor Gate Management Hooks
// ==========================================

export const useVendorGates = () => {
  return useQuery({
    queryKey: ['vendor', 'gates'],
    queryFn: vendorService.listGates,
  });
};

export const useConnectedEventGates = () => {
  return useQuery({
    queryKey: ['vendor', 'connected-gates'],
    queryFn: vendorService.listConnectedGates,
  });
};

export const useCreateVendorGate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: vendorService.createGate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'gates'] });
    },
  });
};

export const useDeleteVendorGate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: vendorService.deleteGate,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'gates'] });
    },
  });
};

// ==========================================
// Vendor Product & Stock Management Hooks
// ==========================================

export const useVendorProducts = (params?: { boothId?: string; category?: string; status?: string }) => {
  return useQuery({
    queryKey: ['vendor', 'products', params],
    queryFn: () => vendorService.listProducts(params),
  });
};

export const useVendorProduct = (productId: string) => {
  return useQuery({
    queryKey: ['vendor', 'products', productId],
    queryFn: () => vendorService.getProduct(productId),
    enabled: !!productId,
  });
};

export const useCreateProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: vendorService.createProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'products'] });
    },
  });
};

export const useUpdateProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, payload }: { productId: string; payload: import('../types/product').UpdateProductPayload }) =>
      vendorService.updateProduct(productId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'products'] });
    },
  });
};

export const useDeleteProduct = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: vendorService.deleteProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'products'] });
    },
  });
};

export const useAdjustStock = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ productId, payload }: { productId: string; payload: import('../types/product').AdjustStockPayload }) =>
      vendorService.adjustProductStock(productId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'products'] });
    },
  });
};

export const useAssignProductToBooth = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ boothId, payload }: { boothId: string; payload: import('../types/product').AssignProductToBoothPayload }) =>
      vendorService.assignProductToBooth(boothId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
    },
  });
};

// ── Cashier Hooks ─────────────────────────────────────────────────────────────
export const useVendorCashiers = () =>
  useQuery({
    queryKey: ['vendor', 'cashiers'],
    queryFn: vendorService.listCashiers,
  });

export const useCreateVendorCashier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: vendorService.createCashier,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'cashiers'] });
    },
  });
};

export const useDeleteVendorCashier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cashierId: string) => vendorService.deleteCashier(cashierId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'cashiers'] });
    },
  });
};

export const useResetCashierCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cashierId: string) => vendorService.resetCashierCode(cashierId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'cashiers'] });
    },
  });
};

export const useAssignCashierToBooth = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ cashierId, boothId }: { cashierId: string; boothId: string }) =>
      vendorService.assignCashierToBooth(cashierId, boothId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'cashiers'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
    },
  });
};

export const useUnassignCashier = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (cashierId: string) => vendorService.unassignCashier(cashierId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendor', 'cashiers'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
    },
  });
};




