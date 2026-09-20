import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  TicketHold,
  CreateHoldPayload,
  HoldDetailsResponse,
  Order,
  CreateOrderPayload,
  Payment,
  InitiatePaymentPayload,
  PaymentCallbackPayload,
  Ticket,
} from '../types';

export const ticketingService = {
  // Seat Holds
  createHold: async (payload: CreateHoldPayload) => {
    const response = await apiClient.post<ApiResponse<TicketHold>>('/ticket-holds', payload);
    return response.data.data;
  },

  getHoldDetails: async (holdId: string) => {
    const response = await apiClient.get<ApiResponse<HoldDetailsResponse>>(`/ticket-holds/${holdId}`);
    return response.data.data;
  },

  releaseHold: async (holdId: string) => {
    const response = await apiClient.delete<ApiResponse<null>>(`/ticket-holds/${holdId}`);
    return response.data;
  },

  // Orders
  createOrder: async (payload: CreateOrderPayload, idempotencyKey: string) => {
    const response = await apiClient.post<ApiResponse<Order>>('/orders', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return response.data.data;
  },

  getOrder: async (orderId: string) => {
    const response = await apiClient.get<ApiResponse<Order>>(`/orders/${orderId}`);
    return response.data.data;
  },

  // Payments
  initiatePayment: async (payload: InitiatePaymentPayload, idempotencyKey: string) => {
    const response = await apiClient.post<ApiResponse<Payment>>('/payments', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return response.data.data;
  },

  getPayment: async (paymentId: string) => {
    const response = await apiClient.get<ApiResponse<Payment>>(`/payments/${paymentId}`);
    return response.data.data;
  },

  syncPaymentStatus: async (paymentId: string) => {
    const response = await apiClient.post<ApiResponse<Payment>>(`/payments/${paymentId}/sync`);
    return response.data.data;
  },

  simulateManualPayment: async (paymentId: string) => {
    const response = await apiClient.post<ApiResponse<Payment>>(`/payments/${paymentId}/simulate-manual`);
    return response.data.data;
  },

  simulatePaymentCallback: async (payload: PaymentCallbackPayload, signature: string) => {
    const response = await apiClient.post<ApiResponse<null>>('/payments/callback', payload, {
      headers: {
        'X-Payment-Signature': signature,
      },
    });
    return response.data;
  },

  // Tickets
  listMyTickets: async (page = 1, limit = 10) => {
    const response = await apiClient.get<PaginatedResponse<Ticket>>('/tickets', {
      params: { page, limit },
    });
    return response.data;
  },

  getTicket: async (ticketId: string) => {
    const response = await apiClient.get<ApiResponse<Ticket>>(`/tickets/${ticketId}`);
    return response.data.data;
  },
};

export default ticketingService;
