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

  deleteEvent: async (eventId: string) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/organizer/events/${eventId}`);
    return response.data;
  },

  requestEventReview: async (eventId: string) => {
    const response = await apiClient.post<ApiResponse<Event>>(`/organizer/events/${eventId}/request-review`);
    return response.data.data;
  },

  submitPromotion: async (eventId: string, payload: { bannerUrl: string; description: string }) => {
    const response = await apiClient.post<ApiResponse<Event>>(`/organizer/events/${eventId}/promote`, payload);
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
    const response = await apiClient.post<ApiResponse<Payout>>('/organizer/payouts', {
      eventId: payload.eventId,
      amount: Number(payload.amount),
      destinationBank: payload.bankCode,
      destinationAccount: payload.bankAccountNumber,
    });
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

  // Gate & Vendor Registration & Listing
  registerGate: async (payload: RegisterGatePayload) => {
    const response = await apiClient.post<ApiResponse<any>>('/organizer/gates', payload);
    return response.data.data;
  },

  updateGate: async (gateId: string, payload: any) => {
    const response = await apiClient.patch<ApiResponse<any>>(`/organizer/gates/${gateId}`, payload);
    return response.data.data;
  },

  listEventGates: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<Array<{ id: string; name: string; status: string }>>>(`/organizer/events/${eventId}/gates`);
    return response.data.data;
  },

  listAllOrganizerGates: async () => {
    const response = await apiClient.get<ApiResponse<Array<any>>>('/organizer/gates');
    return response.data.data;
  },

  deleteGate: async (gateId: string) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/organizer/gates/${gateId}`);
    return response.data;
  },

  registerVendor: async (payload: RegisterVendorPayload) => {
    const response = await apiClient.post<ApiResponse<{ id: string; name: string }>>('/organizer/vendors', payload);
    return response.data.data;
  },

  listOrganizerVendors: async () => {
    const response = await apiClient.get<ApiResponse<Array<{ id: string; name: string; status: string; type?: string; phone?: string; email?: string; owner?: any }>>>('/organizer/vendors');
    return response.data.data;
  },

  deleteOrganizerVendor: async (vendorId: string) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/organizer/vendors/${vendorId}`);
    return response.data;
  },

  // Ticket Categories
  listEventCategories: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<any[]>>(`/organizer/events/${eventId}/categories`);
    return response.data.data;
  },

  createTicketCategory: async (eventId: string, payload: any) => {
    const response = await apiClient.post<ApiResponse<any>>(`/organizer/events/${eventId}/categories`, payload);
    return response.data.data;
  },

  updateTicketCategory: async (eventId: string, categoryId: string, payload: any) => {
    const response = await apiClient.patch<ApiResponse<any>>(`/organizer/events/${eventId}/categories/${categoryId}`, payload);
    return response.data.data;
  },

  deleteTicketCategory: async (eventId: string, categoryId: string) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/organizer/events/${eventId}/categories/${categoryId}`);
    return response.data.data;
  },

  // Event Schedules
  listEventSchedules: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<any[]>>(`/organizer/events/${eventId}/schedules`);
    return response.data.data;
  },

  createEventSchedule: async (eventId: string, payload: any) => {
    const response = await apiClient.post<ApiResponse<any>>(`/organizer/events/${eventId}/schedules`, payload);
    return response.data.data;
  },

  updateEventSchedule: async (eventId: string, scheduleId: string, payload: any) => {
    const response = await apiClient.patch<ApiResponse<any>>(`/organizer/events/${eventId}/schedules/${scheduleId}`, payload);
    return response.data.data;
  },

  deleteEventSchedule: async (eventId: string, scheduleId: string) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/organizer/events/${eventId}/schedules/${scheduleId}`);
    return response.data.data;
  },

  // Payout History
  listEventPayouts: async (page = 1, limit = 10) => {
    const response = await apiClient.get<PaginatedResponse<Payout>>('/organizer/payouts', {
      params: { page, limit },
    });
    return response.data;
  },

  // Organizer Staff (Gate Staff Mobile Accounts)
  listOrganizerStaffs: async () => {
    const response = await apiClient.get<ApiResponse<any[]>>('/organizer/staffs');
    return response.data.data;
  },

  createOrganizerStaff: async (payload: {
    name: string;
    email: string;
    password: string;
    staffCode: string;
    position?: string;
    gateId?: string;
  }) => {
    const response = await apiClient.post<ApiResponse<any>>('/organizer/staffs', payload);
    return response.data.data;
  },

  deleteOrganizerStaff: async (staffId: string) => {
    const response = await apiClient.delete<ApiResponse<any>>(`/organizer/staffs/${staffId}`);
    return response.data;
  },
};

export default organizerService;
