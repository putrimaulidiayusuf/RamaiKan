import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import cashlessService from '../api/cashlessService';
import type {
  TopUpPayload,
  WalletRefundPayload,
  GateValidationRequest,
  SyncOfflinePayload,
  ProcessBoothPaymentPayload,
  RefundBoothPayload,
} from '../types';

export const useWallet = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: ['wallet'],
    queryFn: () => cashlessService.getWallet(),
    enabled: options?.enabled,
  });

export const useWalletTransactions = (page = 1, limit = 10) =>
  useQuery({
    queryKey: ['wallet-transactions', page, limit],
    queryFn: () => cashlessService.listWalletTransactions(page, limit),
  });

export const useTopUpWallet = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: TopUpPayload; idempotencyKey: string }) =>
      cashlessService.topUpWallet(payload, idempotencyKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] });
    },
  });
};

export const useRefundWallet = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: WalletRefundPayload) => cashlessService.refundWallet(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wallet'] });
      queryClient.invalidateQueries({ queryKey: ['wallet-transactions'] });
    },
  });
};

// Gate hooks
export const useValidateGateTicket = () => {
  return useMutation({
    mutationFn: (payload: GateValidationRequest) => cashlessService.validateGateTicketOnline(payload),
  });
};

export const useSyncOfflineLogs = () => {
  return useMutation({
    mutationFn: (payload: SyncOfflinePayload) => cashlessService.syncOfflineLogs(payload),
  });
};

// Vendor hooks
export const useBoothSales = (page = 1, limit = 10) =>
  useQuery({
    queryKey: ['booth-sales', page, limit],
    queryFn: () => cashlessService.listBoothSales(page, limit),
  });

export const useProcessBoothPayment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ payload, idempotencyKey }: { payload: ProcessBoothPaymentPayload; idempotencyKey: string }) =>
      cashlessService.processBoothPayment(payload, idempotencyKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth-sales'] });
    },
  });
};

export const useRefundBoothTransaction = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: RefundBoothPayload) => cashlessService.refundBoothTransaction(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['booth-sales'] });
    },
  });
};
