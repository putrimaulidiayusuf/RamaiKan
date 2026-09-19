// Ticketing domain types matching backend OpenAPI contracts

export type HoldStatus = 'ACTIVE' | 'RELEASED' | 'CONVERTED' | 'EXPIRED';

export interface TicketHold {
  id: string;
  scheduleId: string;
  seatId?: string | null;
  ticketCategoryId: string;
  userId: string;
  status: HoldStatus;
  expiresAt: string;
  createdAt: string;
}

export interface CreateHoldPayload {
  scheduleId: string;
  seatId?: string;
  ticketCategoryId?: string;
  quantity?: number;
}

export interface HoldDetailsResponse {
  holdId: string;
  eventId: string;
  categoryId: string;
  categoryName: string;
  eventTitle: string;
  seatCount: number;
  seatNumbers: string[];
  pricePerSeat: number;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  expiresAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  ticketCategoryId: string;
  seatId?: string | null;
  price: number;
}

export type OrderStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELLED';

export interface Order {
  id: string;
  userId: string;
  status: OrderStatus;
  totalAmount: number;
  expiresAt: string;
  items: OrderItem[];
  createdAt: string;
}

export interface AttendeePayload {
  holderName: string;
  holderNik: string;
  holderPhone?: string;
  holderEmail?: string;
  emergencyContact?: string;
}

export interface CreateOrderPayload {
  holdId: string;
  paymentMethod?: PaymentMethod;
  attendees?: AttendeePayload[];
}

export type PaymentMethod = 'VIRTUAL_ACCOUNT' | 'CREDIT_CARD' | 'QRIS' | 'BANK_TRANSFER' | 'E_WALLET' | 'CASHLESS_WALLET' | 'MANUAL_SIMULATION';
export type PaymentStatus = 'PENDING' | 'SETTLED' | 'SUCCESS' | 'FAILED' | 'EXPIRED';

export interface Payment {
  id: string;
  orderId: string;
  paymentMethod: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  transactionId?: string | null;
  paidAt?: string | null;
  createdAt: string;
  snapToken?: string | null;
  redirectUrl?: string | null;
}

export interface InitiatePaymentPayload {
  orderId: string;
  paymentMethod?: PaymentMethod;
}

export interface PaymentCallbackPayload {
  transactionId: string;
  orderId: string;
  amount: number;
  status: 'SETTLED' | 'FAILED';
}

export type TicketStatus = 'UNUSED' | 'ISSUED' | 'USED' | 'VOID' | 'CANCELLED' | 'REFUNDED';

export interface Ticket {
  id: string;
  orderId: string;
  ticketCode: string;
  dynamicQrToken?: string | null;
  barcodeType?: 'STATIC' | 'DYNAMIC' | 'BOTH';
  expiresAt?: string | null;
  status: TicketStatus;
  holderName: string;
  holderEmail: string;
  holderNik?: string | null;
  holderPhone?: string | null;
  emergencyContact?: string | null;
  price?: number;
  isRefundable?: boolean;
  whatsIncluded?: string | null;
  seatId?: string | null;
  ticketCategoryId: string;
  createdAt: string;
  // Enriched metadata
  eventId?: string;
  eventTitle?: string;
  eventBannerUrl?: string | null;
  venueName?: string;
  venueAddress?: string;
  eventStartAt?: string | null;
  eventEndAt?: string | null;
  categoryName?: string;
  categoryColor?: string;
  categoryPosture?: string;
  seatLabel?: string;
  organizerId?: string;
  organizerName?: string;
  organizerLogoUrl?: string | null;
  organizerPhone?: string | null;
  organizerRating?: number;
}
