import type { Event } from './event';

export interface FavoriteItem {
  id: string;
  tenantId: string;
  userId: string;
  eventId: string;
  createdAt: string;
  updatedAt: string;
  event: Event;
}

export interface ToggleFavoriteResponse {
  eventId: string;
  isFavorited: boolean;
  message: string;
}
