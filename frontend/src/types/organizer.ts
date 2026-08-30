import { z } from 'zod';

// Organizer & Event Management Types

export const createEventSchema = z.object({
  title: z.string().min(3, 'Judul event minimal 3 karakter'),
  description: z.string().optional(),
  bannerUrl: z.string().url('URL banner tidak valid').optional().or(z.literal('')),
  venueId: z.string().min(1, 'Pilih venue event'),
  startAt: z.string().min(1, 'Waktu mulai wajib diisi'),
  endAt: z.string().min(1, 'Waktu selesai wajib diisi'),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']),
});

export type CreateEventFormValues = z.infer<typeof createEventSchema>;

export const createVenueSchema = z.object({
  name: z.string().min(2, 'Nama venue minimal 2 karakter'),
  address: z.string().min(5, 'Alamat venue minimal 5 karakter'),
  capacity: z.coerce.number().min(1, 'Kapasitas minimal 1 orang'),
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
  amount: z.coerce.number().min(50000, 'Minimal penarikan Rp 50.000'),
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
  holderName: string;
  status: string;
  validatedAt?: string;
}

export interface Payout {
  id: string;
  eventId: string;
  amount: number;
  bankCode: string;
  bankAccountNumber: string;
  status: 'PENDING' | 'SETTLED' | 'REJECTED';
  createdAt: string;
}

export interface RegisterGatePayload {
  eventId: string;
  name: string;
}

export interface RegisterVendorPayload {
  name: string;
  ownerEmail: string;
}

export interface BulkCreateSeatsPayload {
  seatMapId: string;
  categoryName?: string;
  price?: number;
}
