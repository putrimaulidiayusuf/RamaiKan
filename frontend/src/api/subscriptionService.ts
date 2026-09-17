import apiClient from './client';

export interface SubscriptionLimitInfo {
  current: number;
  limit: number;
  unlimited: boolean;
  percentage: number;
}

export interface EntitlementUsageResponse {
  accountType?: 'organizer' | 'vendor';
  planId: string;
  planName?: string;
  status?: string;
  startDate?: string;
  endDate?: string;
  isExpired?: boolean;
  barcodeType?: string;
  allowCustomCategories?: boolean;
  subscription?: {
    id?: string;
    barcodeType?: string;
    allowCustomCategories?: boolean;
    allowedCategories?: string;
    allowedCategoriesList?: string[];
    plan?: string;
    status?: string;
  };
  planConfig?: {
    allowedBarcodeType?: string;
    allowCustomCategories?: boolean;
    tier?: string;
    name?: string;
  };
  limits: Record<string, SubscriptionLimitInfo>;
}

export interface PlanLimitErrorDetail {
  resource: string;
  current: number;
  limit: number;
  currentPlan: string;
  targetPlan?: string;
}

export interface PaymentSecurityConfigResponse {
  isConfigured: boolean;
  hasAccess: boolean;
  bankName?: string;
  bankAccount?: string;
  accountHolder?: string;
}

export const subscriptionService = {
  getPlans: async () => {
    const res = await apiClient.get('/plans');
    return res.data;
  },

  getOrganizerUsage: async (): Promise<EntitlementUsageResponse> => {
    const res = await apiClient.get('/organizer/subscription/usage');
    return res.data.data;
  },

  getVendorUsage: async (): Promise<EntitlementUsageResponse> => {
    const res = await apiClient.get('/vendors/subscription/usage');
    return res.data.data;
  },

  getPaymentConfig: async (): Promise<PaymentSecurityConfigResponse> => {
    const res = await apiClient.get('/settings/payment');
    return res.data.data;
  },

  verifyPaymentSecurityCode: async (code: string): Promise<boolean> => {
    const res = await apiClient.post('/settings/payment/verify-code', { code });
    return res.data.success;
  },

  setPaymentSecurityCode: async (code: string): Promise<boolean> => {
    const res = await apiClient.post('/settings/payment/set-code', { code });
    return res.data.success;
  },

  updatePaymentConfig: async (data: {
    code: string;
    bankName: string;
    bankAccount: string;
    accountHolder: string;
  }) => {
    const res = await apiClient.patch('/settings/payment', data);
    return res.data;
  },
};

export default subscriptionService;
