// Event domain types matching backend DTOs

export interface Venue {
  id: string;
  name: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  capacity: number;
  createdAt: string;
  updatedAt: string;
}

export interface Event {
  id: string;
  title: string;
  description?: string | null;
  bannerUrl?: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED';
  venueId: string;
  venue?: Venue;
  startAt: string;
  endAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface EventSchedule {
  id: string;
  eventId: string;
  name: string;
  startTime: string;
  endTime: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface SeatMap {
  id: string;
  eventId: string;
  layoutUrl?: string | null;
  rows: number;
  cols: number;
  createdAt: string;
}

export type SeatStatus = 'AVAILABLE' | 'HELD' | 'SOLD' | 'DISABLED';

export interface Seat {
  id: string;
  seatMapId: string;
  row: string;
  number: number;
  category: string;
  status: SeatStatus;
  price: number;
}
