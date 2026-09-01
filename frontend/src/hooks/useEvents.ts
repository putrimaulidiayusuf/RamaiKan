import { useQuery } from '@tanstack/react-query';
import eventService from '../api/eventService';
import type { ListEventsParams } from '../api/eventService';

export const useEvents = (params?: ListEventsParams) =>
  useQuery({
    queryKey: ['events', params],
    queryFn: () => eventService.listEvents(params),
  });

export const useEvent = (eventId: string) =>
  useQuery({
    queryKey: ['event', eventId],
    queryFn: () => eventService.getEvent(eventId),
    enabled: !!eventId,
  });

export const useEventSchedules = (eventId: string) =>
  useQuery({
    queryKey: ['event-schedules', eventId],
    queryFn: () => eventService.getEventSchedules(eventId),
    enabled: !!eventId,
  });

export const useEventSeatMap = (eventId: string) =>
  useQuery({
    queryKey: ['event-seatmap', eventId],
    queryFn: () => eventService.getEventSeatMap(eventId),
    enabled: !!eventId,
  });

export const useEventCategories = (eventId: string) =>
  useQuery({
    queryKey: ['event-categories', eventId],
    queryFn: () => eventService.getEventCategories(eventId),
    enabled: !!eventId,
  });

export const useEventSeats = (eventId: string, scheduleId?: string) =>
  useQuery({
    queryKey: ['event-seats', eventId, scheduleId],
    queryFn: () => eventService.getEventSeats(eventId, scheduleId),
    enabled: !!eventId && !!scheduleId,
  });
