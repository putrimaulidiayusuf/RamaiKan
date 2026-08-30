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
export const useRegisterGate = () => {
  return useMutation({
    mutationFn: (payload: RegisterGatePayload) => organizerService.registerGate(payload),
  });
};

export const useRegisterVendor = () => {
  return useMutation({
    mutationFn: (payload: RegisterVendorPayload) => organizerService.registerVendor(payload),
  });
};
