import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  Event,
  Venue,
  SeatMap,
  Seat,
  CreateEventFormValues,
  CreateVenueFormValues,
  CreateSeatMapFormValues,
  CreatePayoutFormValues,
  EventSalesReport,
  EventAnalytics,
  Attendee,
  Payout,
  RegisterGatePayload,
  RegisterVendorPayload,
  BulkCreateSeatsPayload,
} from '../types';

export const organizerService = {
  // Events
  listOrganizerEvents: async (page = 1, limit = 10) => {
    const response = await apiClient.get<PaginatedResponse<Event>>('/organizer/events', {
      params: { page, limit },
    });
    return response.data;
  },

  createEvent: async (payload: CreateEventFormValues) => {
    const response = await apiClient.post<ApiResponse<Event>>('/organizer/events', payload);
    return response.data.data;
  },

  getOrganizerEvent: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<Event>>(`/organizer/events/${eventId}`);
    return response.data.data;
  },

  updateEvent: async (eventId: string, payload: Partial<CreateEventFormValues>) => {
    const response = await apiClient.patch<ApiResponse<Event>>(`/organizer/events/${eventId}`, payload);
    return response.data.data;
  },

  // Sales & Analytics
  getEventSalesReport: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<EventSalesReport>>(`/organizer/events/${eventId}/sales`);
    return response.data.data;
  },

  getEventAttendees: async (eventId: string, page = 1, limit = 20) => {
    const response = await apiClient.get<PaginatedResponse<Attendee>>(`/organizer/events/${eventId}/attendees`, {
      params: { page, limit },
    });
    return response.data;
  },

  getEventAnalytics: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<EventAnalytics>>(`/organizer/events/${eventId}/analytics`);
    return response.data.data;
  },

  createEventPayout: async (payload: CreatePayoutFormValues) => {
    const response = await apiClient.post<ApiResponse<Payout>>('/organizer/payouts', payload);
    return response.data.data;
  },

  // Venues
  listVenues: async (page = 1, limit = 10) => {
    const response = await apiClient.get<PaginatedResponse<Venue>>('/organizer/venues', {
      params: { page, limit },
    });
    return response.data;
  },

  createVenue: async (payload: CreateVenueFormValues) => {
    const response = await apiClient.post<ApiResponse<Venue>>('/organizer/venues', payload);
    return response.data.data;
  },

  getVenue: async (venueId: string) => {
    const response = await apiClient.get<ApiResponse<Venue>>(`/organizer/venues/${venueId}`);
    return response.data.data;
  },

  updateVenue: async (venueId: string, payload: Partial<CreateVenueFormValues>) => {
    const response = await apiClient.patch<ApiResponse<Venue>>(`/organizer/venues/${venueId}`, payload);
    return response.data.data;
  },

  deleteVenue: async (venueId: string) => {
    const response = await apiClient.delete<ApiResponse<null>>(`/organizer/venues/${venueId}`);
    return response.data;
  },

  // Seat Maps & Seats
  createSeatMap: async (payload: CreateSeatMapFormValues) => {
    const response = await apiClient.post<ApiResponse<SeatMap>>('/organizer/seat-maps', payload);
    return response.data.data;
  },

  listSeatMaps: async (venueId: string) => {
    const response = await apiClient.get<ApiResponse<SeatMap[]>>(`/organizer/venues/${venueId}/seat-maps`);
    return response.data.data;
  },

  bulkCreateSeats: async (eventId: string, payload: BulkCreateSeatsPayload) => {
    const response = await apiClient.post<ApiResponse<Seat[]>>(`/organizer/events/${eventId}/seats`, payload);
    return response.data.data;
  },

  updateSeatStatus: async (eventId: string, seatId: string, status: 'AVAILABLE' | 'BLOCKED') => {
    const response = await apiClient.patch<ApiResponse<Seat>>(`/organizer/events/${eventId}/seats/${seatId}`, { status });
    return response.data.data;
  },

  // Gate & Vendor Registration
  registerGate: async (payload: RegisterGatePayload) => {
    const response = await apiClient.post<ApiResponse<{ id: string; name: string }>>('/organizer/gates', payload);
    return response.data.data;
  },

  registerVendor: async (payload: RegisterVendorPayload) => {
    const response = await apiClient.post<ApiResponse<{ id: string; name: string }>>('/organizer/vendors', payload);
    return response.data.data;
  },
};

export default organizerService;
