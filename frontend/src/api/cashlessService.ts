import apiClient from './client';
import type {
  ApiResponse,
  PaginatedResponse,
  Wallet,
  WalletTransaction,
  TopUpPayload,
  TopUpResponse,
  WalletRefundPayload,
  GateValidationRequest,
  GateValidationResult,
  SyncOfflinePayload,
  SyncOfflineResult,
  BoothTransaction,
  ProcessBoothPaymentPayload,
  RefundBoothPayload,
} from '../types';

export const cashlessService = {
  // Visitor Wallet Operations
  getWallet: async () => {
    const response = await apiClient.get<ApiResponse<Wallet>>('/wallet');
    return response.data.data;
  },

  topUpWallet: async (payload: TopUpPayload, idempotencyKey: string) => {
    const response = await apiClient.post<ApiResponse<TopUpResponse>>('/wallet/top-up', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return response.data.data;
  },

  listWalletTransactions: async (page = 1, limit = 10) => {
    const response = await apiClient.get<PaginatedResponse<WalletTransaction>>('/wallet/transactions', {
      params: { page, limit },
    });
    return response.data;
  },

  refundWallet: async (payload: WalletRefundPayload) => {
    const response = await apiClient.post<ApiResponse<WalletTransaction>>('/wallet/refund', payload);
    return response.data.data;
  },

  // Gate Operations
  validateGateTicketOnline: async (payload: GateValidationRequest) => {
    const response = await apiClient.post<ApiResponse<GateValidationResult>>('/gates/validate', payload);
    return response.data.data;
  },

  downloadWhitelist: async (deviceId: string, eventId: string) => {
    const response = await apiClient.get<ApiResponse<unknown>>(`/gates/devices/${deviceId}`, {
      params: { eventId },
    });
    return response.data.data;
  },

  syncOfflineLogs: async (payload: SyncOfflinePayload) => {
    const response = await apiClient.post<ApiResponse<SyncOfflineResult>>('/gates/sync', payload);
    return response.data.data;
  },

  // Vendor Operations
  processBoothPayment: async (payload: ProcessBoothPaymentPayload, idempotencyKey: string) => {
    const response = await apiClient.post<ApiResponse<BoothTransaction>>('/booth-transactions', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return response.data.data;
  },

  listBoothSales: async (page = 1, limit = 10) => {
    const response = await apiClient.get<PaginatedResponse<BoothTransaction>>('/vendors/sales', {
      params: { page, limit },
    });
    return response.data;
  },

  refundBoothTransaction: async (payload: RefundBoothPayload) => {
    const response = await apiClient.post<ApiResponse<BoothTransaction>>('/vendors/refunds', payload);
    return response.data.data;
  },
};

export default cashlessService;
