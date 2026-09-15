// Wallet & Cashless domain types matching backend DTO schemas

export interface Wallet {
  id: string;
  userId: string;
  balance: number;
  createdAt: string;
  updatedAt: string;
}

export type WalletTxType = 'TOP_UP' | 'PAYMENT' | 'REFUND';
export type WalletTxStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

export interface WalletTransaction {
  id: string;
  walletId: string;
  type: WalletTxType;
  amount: number;
  status: WalletTxStatus;
  referenceId?: string;
  description?: string;
  createdAt: string;
}

export interface TopUpPayload {
  amount: number;
  paymentMethod: 'CREDIT_CARD' | 'VIRTUAL_ACCOUNT' | 'QRIS';
}

export interface TopUpResponse {
  transactionId: string;
  paymentUrl: string;
  amount: number;
  snapToken?: string;
}

export interface WalletRefundPayload {
  amount: number;
  bankCode: string;
  bankAccountNumber: string;
}

// Gate Access & Offline Operations
export interface GateValidationRequest {
  ticketCode?: string;
  dynamicQrToken?: string;
  gateId: string;
  deviceId?: string;
}

export type ValidationResultStatus = 'VALID' | 'INVALID' | 'ALREADY_USED' | 'EXPIRED';

export interface GateValidationResult {
  status: ValidationResultStatus;
  ticketId?: string;
  holderName?: string;
  eventTitle?: string;
  validatedAt?: string;
  message?: string;
}

export interface OfflineLogEntry {
  ticketCode: string;
  validatedAt: string;
  gateId: string;
  deviceId: string;
}

export interface SyncOfflinePayload {
  deviceId: string;
  logs: OfflineLogEntry[];
}

export interface SyncOfflineResult {
  syncedCount: number;
  duplicateCount: number;
  failedCount: number;
}

// Vendor Cashless POS
export interface BoothTransaction {
  id: string;
  boothId: string;
  walletId: string;
  amount: number;
  type: 'PAYMENT' | 'PURCHASE' | 'REFUND' | (string & {});
  status: 'SUCCESS' | 'COMPLETED' | 'REFUNDED' | 'CANCELLED' | 'FAILED' | (string & {});
  createdAt: string;
}

export interface ProcessBoothPaymentPayload {
  boothId: string;
  qrToken: string;
  amount: number;
}

export interface RefundBoothPayload {
  transactionId: string;
  reason: string;
}
