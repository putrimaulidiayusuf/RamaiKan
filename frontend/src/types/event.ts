// Event domain types matching backend DTOs

export interface Venue {
  id: string;
  name: string;
  address: string;
  city?: string;
  latitude?: number | null;
  longitude?: number | null;
  capacity: number;
  createdAt: string;
  updatedAt: string;
}

export type EventScale = 'LARGE' | 'SMALL';
export type EventCategoryType = 'CONCERT' | 'CULINARY' | 'WORKSHOP' | 'EXHIBITION' | 'SPORTS';

export interface ComplianceItem {
  id: string;
  label: string;
  description: string;
  required: boolean;
  checked: boolean;
}

export interface Event {
  id: string;
  title: string;
  description?: string | null;
  bannerUrl?: string | null;
  scale?: EventScale;
  category?: EventCategoryType;
  complianceChecklist?: string | null;
  status: 'DRAFT' | 'PUBLISHED' | 'COMPLETED' | 'CANCELLED';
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

export type CategoryPosture = 'DUDUK' | 'BERDIRI';
export type CategoryColor = 'amber' | 'pink' | 'purple' | 'blue' | 'yellow' | 'green';

export interface TicketCategory {
  id: string;
  eventId: string;
  name: string;
  description?: string | null;
  section: string;
  posture: CategoryPosture;
  color: CategoryColor;
  perks: string;
  price: number;
  capacity: number;
  available: number;
  saleStartAt: string;
  saleEndAt: string;
}

