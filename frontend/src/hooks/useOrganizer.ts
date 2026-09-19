import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import organizerService from '../api/organizerService';
import type {
  CreateEventFormValues,
  CreateVenueFormValues,
  CreateSeatMapFormValues,
  CreatePayoutFormValues,
  RegisterGatePayload,
  RegisterVendorPayload,
  BulkCreateSeatsPayload,
} from '../types';

// Events
export const useOrganizerEvents = (page = 1, limit = 10) =>
  useQuery({
    queryKey: ['organizer-events', page, limit],
    queryFn: () => organizerService.listOrganizerEvents(page, limit),
  });

export const useOrganizerEvent = (eventId: string) =>
  useQuery({
    queryKey: ['organizer-event', eventId],
    queryFn: () => organizerService.getOrganizerEvent(eventId),
    enabled: !!eventId,
  });

export const useCreateEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateEventFormValues) => organizerService.createEvent(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
};

export const useUpdateEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, payload }: { eventId: string; payload: Partial<CreateEventFormValues> }) =>
      organizerService.updateEvent(eventId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['organizer-events'] });
      queryClient.invalidateQueries({ queryKey: ['organizer-event', variables.eventId] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
};

export const useDeleteEvent = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (eventId: string) => organizerService.deleteEvent(eventId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-events'] });
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
};

// Analytics & Reports
export const useEventSalesReport = (eventId: string) =>
  useQuery({
    queryKey: ['event-sales', eventId],
    queryFn: () => organizerService.getEventSalesReport(eventId),
    enabled: !!eventId,
  });

export const useEventAnalytics = (eventId: string) =>
  useQuery({
    queryKey: ['event-analytics', eventId],
    queryFn: () => organizerService.getEventAnalytics(eventId),
    enabled: !!eventId,
  });

export const useEventAttendees = (eventId: string, page = 1, limit = 20) =>
  useQuery({
    queryKey: ['event-attendees', eventId, page, limit],
    queryFn: () => organizerService.getEventAttendees(eventId, page, limit),
    enabled: !!eventId,
  });

export const useCreatePayout = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePayoutFormValues) => organizerService.createEventPayout(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-payouts'] });
      queryClient.invalidateQueries({ queryKey: ['organizer-events'] });
      queryClient.invalidateQueries({ queryKey: ['event-sales'] });
    },
  });
};

// Venues
export const useVenues = (page = 1, limit = 10) =>
  useQuery({
    queryKey: ['organizer-venues', page, limit],
    queryFn: () => organizerService.listVenues(page, limit),
  });

export const useCreateVenue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateVenueFormValues) => organizerService.createVenue(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-venues'] });
    },
  });
};

export const useUpdateVenue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<CreateVenueFormValues> }) =>
      organizerService.updateVenue(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-venues'] });
    },
  });
};

export const useDeleteVenue = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => organizerService.deleteVenue(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-venues'] });
    },
  });
};

// Seat Maps & Seats
export const useCreateSeatMap = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSeatMapFormValues) => organizerService.createSeatMap(payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['venue-seatmaps', variables.venueId] });
    },
  });
};

export const useVenueSeatMaps = (venueId: string) =>
  useQuery({
    queryKey: ['venue-seatmaps', venueId],
    queryFn: () => organizerService.listSeatMaps(venueId),
    enabled: !!venueId,
  });

export const useBulkCreateSeats = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, payload }: { eventId: string; payload: BulkCreateSeatsPayload }) =>
      organizerService.bulkCreateSeats(eventId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-seats', variables.eventId] });
    },
  });
};

// Gates & Vendors
export const useEventGates = (eventId: string) =>
  useQuery({
    queryKey: ['event-gates', eventId],
    queryFn: () => organizerService.listEventGates(eventId),
    enabled: !!eventId,
  });

export const useOrganizerGates = () =>
  useQuery({
    queryKey: ['organizer-gates-all'],
    queryFn: () => organizerService.listAllOrganizerGates(),
  });

export const useRegisterGate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterGatePayload) => organizerService.registerGate(payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-gates', variables.eventId] });
    },
  });
};

export const useDeleteGate = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ gateId }: { gateId: string; eventId?: string }) => organizerService.deleteGate(gateId),
    onSuccess: (_, variables) => {
      if (variables.eventId) {
        queryClient.invalidateQueries({ queryKey: ['event-gates', variables.eventId] });
      } else {
        queryClient.invalidateQueries({ queryKey: ['event-gates'] });
      }
    },
  });
};

export const useOrganizerVendors = () =>
  useQuery({
    queryKey: ['organizer-vendors'],
    queryFn: () => organizerService.listOrganizerVendors(),
  });

export const useRegisterVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RegisterVendorPayload) => organizerService.registerVendor(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'vendor-directory'] });
    },
  });
};

export const useDeleteOrganizerVendor = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vendorId: string) => organizerService.deleteOrganizerVendor(vendorId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-vendors'] });
      queryClient.invalidateQueries({ queryKey: ['organizer', 'vendor-directory'] });
    },
  });
};

// Ticket Categories
export const useEventCategories = (eventId: string) =>
  useQuery({
    queryKey: ['event-categories', eventId],
    queryFn: () => organizerService.listEventCategories(eventId),
    enabled: !!eventId,
  });

export const useCreateTicketCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, payload }: { eventId: string; payload: any }) =>
      organizerService.createTicketCategory(eventId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-categories', variables.eventId] });
      queryClient.invalidateQueries({ queryKey: ['event-sales', variables.eventId] });
    },
  });
};

export const useUpdateTicketCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, categoryId, payload }: { eventId: string; categoryId: string; payload: any }) =>
      organizerService.updateTicketCategory(eventId, categoryId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-categories', variables.eventId] });
    },
  });
};

export const useDeleteTicketCategory = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, categoryId }: { eventId: string; categoryId: string }) =>
      organizerService.deleteTicketCategory(eventId, categoryId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-categories', variables.eventId] });
    },
  });
};

// Event Schedules
export const useEventSchedules = (eventId: string) =>
  useQuery({
    queryKey: ['event-schedules', eventId],
    queryFn: () => organizerService.listEventSchedules(eventId),
    enabled: !!eventId,
  });

export const useCreateEventSchedule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, payload }: { eventId: string; payload: any }) =>
      organizerService.createEventSchedule(eventId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-schedules', variables.eventId] });
    },
  });
};

export const useUpdateEventSchedule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, scheduleId, payload }: { eventId: string; scheduleId: string; payload: any }) =>
      organizerService.updateEventSchedule(eventId, scheduleId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-schedules', variables.eventId] });
    },
  });
};

export const useDeleteEventSchedule = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ eventId, scheduleId }: { eventId: string; scheduleId: string }) =>
      organizerService.deleteEventSchedule(eventId, scheduleId),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['event-schedules', variables.eventId] });
    },
  });
};

// Staff Management (Gate Staff Mobile Accounts)
export const useOrganizerStaffs = () =>
  useQuery({
    queryKey: ['organizer-staffs'],
    queryFn: () => organizerService.listOrganizerStaffs(),
  });

export const useCreateOrganizerStaff = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      email: string;
      password: string;
      staffCode: string;
      position?: string;
      gateId?: string;
    }) => organizerService.createOrganizerStaff(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-staffs'] });
    },
  });
};

export const useDeleteOrganizerStaff = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (staffId: string) => organizerService.deleteOrganizerStaff(staffId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizer-staffs'] });
    },
  });
};

// Payouts
export const useOrganizerPayouts = (page = 1, limit = 10) =>
  useQuery({
    queryKey: ['organizer-payouts', page, limit],
    queryFn: () => organizerService.listEventPayouts(page, limit),
  });
