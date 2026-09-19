import { z } from 'zod';

// Organizer & Event Management Types
export type { Event } from './event';

export const createEventSchema = z.object({
  title: z.string().min(3, 'Judul event minimal 3 karakter'),
  description: z.string().optional(),
  bannerUrl: z.string().optional().or(z.literal('')),
  seatLayoutUrl: z.string().optional().or(z.literal('')),
  scale: z.enum(['LARGE', 'SMALL']).optional(),
  category: z.enum(['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']).optional(),
  complianceChecklist: z.string().optional(),
  barcodeType: z.enum(['DYNAMIC', 'STATIC', 'BOTH']).optional(),
  venueId: z.string().min(1, 'Pilih venue event'),
  startAt: z.string().min(1, 'Waktu mulai wajib diisi'),
  endAt: z.string().min(1, 'Waktu selesai wajib diisi'),
  status: z.enum(['DRAFT', 'PENDING_REVIEW', 'PUBLISHED', 'COMPLETED', 'CANCELLED']),
});

export type CreateEventFormValues = z.infer<typeof createEventSchema>;

export const createVenueSchema = z.object({
  name: z.string().min(2, 'Nama venue minimal 2 karakter'),
  address: z.string().min(5, 'Alamat venue minimal 5 karakter'),
  city: z.string().min(2, 'Kota venue minimal 2 karakter'),
  capacity: z.coerce.number().min(1, 'Kapasitas minimal 1 orang'),
  rentalStartDate: z.string().optional(),
  rentalEndDate: z.string().optional(),
  openingTime: z.string().optional(),
  closingTime: z.string().optional(),
  latitude: z.coerce.number().optional(),
  longitude: z.coerce.number().optional(),
});

export type CreateVenueFormValues = z.infer<typeof createVenueSchema>;

export const createSeatMapSchema = z.object({
  venueId: z.string().min(1, 'Pilih venue'),
  rows: z.coerce.number().min(1, 'Jumlah baris minimal 1'),
  cols: z.coerce.number().min(1, 'Jumlah kolom minimal 1'),
  layoutUrl: z.string().optional(),
});

export type CreateSeatMapFormValues = z.infer<typeof createSeatMapSchema>;

export const createPayoutSchema = z.object({
  eventId: z.string().min(1, 'Pilih event'),
  bankCode: z.string().min(2, 'Pilih bank tujuan'),
  bankAccountNumber: z.string().min(5, 'Nomor rekening minimal 5 digit'),
  amount: z.coerce.number().min(100000, 'Minimal penarikan Rp 100.000'),
});

export type CreatePayoutFormValues = z.infer<typeof createPayoutSchema>;

export interface EventSalesReport {
  totalSales: number;
  ticketsSold: number;
  targetCapacity: number;
}

export interface EventAnalytics {
  ticketsSold: number;
  checkInPercentage: number;
  checkInCount: number;
  vendorGrossRevenue: number;
}

export interface Attendee {
  ticketId: string;
  ticketCode?: string;
  orderId?: string;
  holderName: string;
  holderNik?: string;
  holderPhone?: string;
  holderEmail?: string;
  emergencyContact?: string;
  status: string;
  price?: number;
  isRefundable?: boolean;
  whatsIncluded?: string | null;
  categoryName?: string;
  seatLabel?: string;
  sessionName?: string;
  gateName?: string;
  scannedBy?: string;
  purchasedAt?: string;
  validatedAt?: string;
}

export interface Payout {
  id: string;
  tenantId?: string;
  organizerId?: string;
  organizerName?: string;
  eventId: string;
  eventTitle?: string;
  amount: number;
  bankCode?: string;
  bankAccountNumber?: string;
  destinationBank?: string;
  destinationAccount?: string;
  status: 'PENDING' | 'APPROVED' | 'FAILED' | 'SETTLED' | 'REJECTED' | string;
  notes?: string | null;
  requestedAt?: string;
  processedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  event?: {
    id: string;
    title: string;
    category?: string;
    bannerUrl?: string;
  };
}

export interface RegisterGatePayload {
  eventId: string;
  name: string;
  location?: string;
  accessCode?: string;
  currentStaffName?: string;
  staffPhone?: string;
  scanStartTime?: string;
  scanEndTime?: string;
}

export interface Gate {
  id: string;
  eventId?: string;
  vendorId?: string;
  name: string;
  location?: string;
  status: string;
  accessCode?: string;
  barcodeToken?: string;
  currentStaffName?: string;
  staffPhone?: string;
  currentLocation?: string;
  scanStartTime?: string;
  scanEndTime?: string;
  createdAt?: string;
  updatedAt?: string;
  event?: {
    id: string;
    title: string;
    venue?: {
      name: string;
    };
  };
}

export interface CreateVendorGatePayload {
  eventId?: string;
  name: string;
  location?: string;
  accessCode?: string;
  currentStaffName?: string;
  staffPhone?: string;
  currentLocation?: string;
  scanStartTime?: string;
  scanEndTime?: string;
}

export interface RegisterVendorPayload {
  name: string;
  email?: string;
  ownerEmail?: string;
  phone?: string;
  category?: string;
}

export interface OrganizerInfo {
  id: string;
  tenantId: string;
  userId: string;
  companyName: string;
  description?: string | null;
  logoUrl?: string | null;
  phone?: string | null;
  address?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface OrganizerRatingItem {
  id: string;
  tenantId: string;
  organizerId: string;
  userId: string;
  eventId: string;
  rating: number;
  feedback: string;
  isPinned: boolean;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    avatarUrl?: string | null;
    role: string;
  };
  event?: {
    id: string;
    title: string;
    bannerUrl?: string | null;
    startAt: string;
  };
}

export interface OrganizerWithStats {
  organizer: OrganizerInfo;
  averageRating: number;
  totalRatings: number;
  totalEvents: number;
  events?: import('./event').Event[];
  pinnedReviews?: OrganizerRatingItem[];
}

export interface SubmitRatingPayload {
  eventId: string;
  rating: number;
  feedback: string;
}

export interface RatingEligibility {
  isEligible: boolean;
  reason?: string;
  canRateAt?: string;
  expiresAt?: string;
}

export interface BulkCreateSeatsPayload {
  seatMapId: string;
  seats: Array<{
    row: string;
    number: number;
    categoryId?: string;
    status?: string;
  }>;
}
