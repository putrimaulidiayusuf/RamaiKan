import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import ticketingService from '../api/ticketingService';
import type {
  CreateHoldPayload,
  CreateOrderPayload,
  InitiatePaymentPayload,
  PaymentCallbackPayload,
} from '../types';

export const useCreateHold = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateHoldPayload) => ticketingService.createHold(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-seats'] });
    },
  });
};

export const useReleaseHold = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (holdId: string) => ticketingService.releaseHold(holdId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['event-seats'] });
    },
  });
};

export const useHoldDetails = (holdId: string) => {
  return useQuery({
    queryKey: ['hold-details', holdId],
    queryFn: () => ticketingService.getHoldDetails(holdId),
    enabled: !!holdId,
  });
};

export const useCreateOrder = () => {
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: CreateOrderPayload; idempotencyKey: string }) =>
      ticketingService.createOrder(payload, idempotencyKey),
  });
};

export const useOrder = (orderId: string) => {
  return useQuery({
    queryKey: ['order', orderId],
    queryFn: () => ticketingService.getOrder(orderId),
    enabled: !!orderId,
  });
};

export const useInitiatePayment = () => {
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: InitiatePaymentPayload; idempotencyKey: string }) =>
      ticketingService.initiatePayment(payload, idempotencyKey),
  });
};

export const usePayment = (paymentId: string) => {
  return useQuery({
    queryKey: ['payment', paymentId],
    queryFn: () => ticketingService.getPayment(paymentId),
    enabled: !!paymentId,
    refetchInterval: (query) => {
      // Poll every 3 seconds if status is PENDING
      const status = query.state.data?.status;
      return status === 'PENDING' ? 3000 : false;
    },
  });
};

export const useSyncPaymentStatus = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: string) => ticketingService.syncPaymentStatus(paymentId),
    onSuccess: (data) => {
      queryClient.setQueryData(['payment', data.id], data);
      queryClient.invalidateQueries({ queryKey: ['payment'] });
      queryClient.invalidateQueries({ queryKey: ['order'] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['organizer-events'] });
      queryClient.invalidateQueries({ queryKey: ['admin-wallet'] });
    },
  });
};

export const useSimulatePaymentCallback = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, signature }: { payload: PaymentCallbackPayload; signature: string }) =>
      ticketingService.simulatePaymentCallback(payload, signature),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payment'] });
      queryClient.invalidateQueries({ queryKey: ['order'] });
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
  });
};

export const useMyTickets = (page = 1, limit = 10, options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ['tickets', page, limit],
    queryFn: () => ticketingService.listMyTickets(page, limit),
    enabled: options?.enabled,
    refetchInterval: 4000, // Poll every 4s so scanned status auto-syncs live
  });
};

export const useMyActiveTickets = (options?: { enabled?: boolean }) => {
  return useQuery({
    queryKey: ['my-active-tickets-summary'],
    queryFn: () => ticketingService.listMyTickets(1, 100),
    enabled: options?.enabled,
    refetchInterval: 5000,
  });
};

export const useTickets = useMyTickets;

export const useTicket = (ticketId: string) => {
  return useQuery({
    queryKey: ['ticket', ticketId],
    queryFn: () => ticketingService.getTicket(ticketId),
    enabled: !!ticketId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return (status === 'UNUSED' || status === 'ISSUED') ? 3000 : false;
    },
  });
};
