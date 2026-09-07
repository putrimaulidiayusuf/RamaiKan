import type { Event } from './index';

export type EventVendorType = 'APPLICATION' | 'INVITATION';
export type EventVendorStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export interface Vendor {
  id: string;
  tenantId: string;
  organizerId: string;
  ownerId?: string | null;
  name: string;
  type: 'FOOD' | 'MERCHANDISE' | 'OTHERS';
  bankAccount?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt?: string;
}

export interface Booth {
  id: string;
  vendorId: string;
  eventId: string;
  boothName: string;
  boothLocation?: string | null;
  gateId?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt?: string;
  event?: Event;
  vendor?: Vendor;
  gate?: any;
}

export interface CreateBoothPayload {
  eventId?: string;
  boothName: string;
  boothLocation?: string;
  gateId?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface UpdateBoothPayload {
  eventId?: string;
  boothName?: string;
  boothLocation?: string;
  gateId?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface EventVendor {
  id: string;
  eventId: string;
  vendorId: string;
  boothId?: string | null;
  type: EventVendorType;
  status: EventVendorStatus;
  notes?: string | null;
  requestedAt: string;
  reviewedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  event?: Event;
  vendor?: Vendor;
  booth?: Booth;
}

export interface VendorOverview {
  vendor: Vendor;
  today_sales: number;
  total_transactions: number;
  successful_transactions: number;
  refunded_transactions: number;
  booths_count: number;
}

export interface AvailableEventItem {
  event: Event;
  participation: EventVendor | null;
}

export interface CashierItem {
  id: string;
  cashierCode: string;
  name: string;
  email: string;
  phone?: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  currentBoothId?: string | null;
  currentBoothName?: string | null;
  todayTransactions: number;
  createdAt: string;
  activeAssignment?: {
    id: string;
    cashierId: string;
    boothId: string;
    startAt: string;
    endAt?: string | null;
    status: string;
    booth?: Booth;
  } | null;
}

export interface CashierWithPlainCode {
  id: string;
  cashierCode: string;
  loginCode: string;
  name: string;
  email: string;
  phone?: string | null;
  status: string;
  createdAt: string;
}

export interface CreateCashierPayload {
  name: string;
  email?: string;
  phone?: string;
  boothId?: string;
}

