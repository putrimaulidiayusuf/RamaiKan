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
      queryClient.invalidateQueries({ queryKey: ['vendor', 'booths'] });
      queryClient.invalidateQueries({ queryKey: ['vendor', 'overview'] });
    },
  });
};

export const useVendorBooths = () => {
  return useQuery({
    queryKey: ['vendor', 'booths'],
    queryFn: vendorService.getMyBooths,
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
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors', variables.eventId] });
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
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors', variables.eventId] });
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

