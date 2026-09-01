import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  Event,
  EventSchedule,
  SeatMap,
  Seat,
  TicketCategory,
} from '../types';

export interface ListEventsParams {
  page?: number;
  limit?: number;
}

export const eventService = {
  listEvents: async (params?: ListEventsParams) => {
    const response = await apiClient.get<PaginatedResponse<Event>>('/events', { params });
    return response.data;
  },

  getEvent: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<Event>>(`/events/${eventId}`);
    return response.data.data;
  },

  getEventSchedules: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<EventSchedule[]>>(`/events/${eventId}/schedules`);
    return response.data.data;
  },

  getEventCategories: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<TicketCategory[]>>(`/events/${eventId}/categories`);
    return response.data.data;
  },

  getEventSeatMap: async (eventId: string) => {
    const response = await apiClient.get<ApiResponse<SeatMap>>(`/events/${eventId}/seat-map`);
    return response.data.data;
  },

  getEventSeats: async (eventId: string, scheduleId?: string) => {
    const params = scheduleId ? { scheduleId } : {};
    const response = await apiClient.get<ApiResponse<Seat[]>>(`/events/${eventId}/seats`, { params });
    return response.data.data;
  },
};

export default eventService;
