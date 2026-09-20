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
    startDate?: string;
    endDate?: string;
    isActive?: boolean;
  };
  planConfig?: {
    allowedBarcodeType?: string;
    allowCustomCategories?: boolean;
    tier?: string;
    name?: string;
    attendeeLimit?: number;
    gateLimit?: number;
    eventLimit?: number;
    staffLimit?: number;
    boothLimit?: number;
    productLimit?: number;
    cashierLimit?: number;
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

function normalizeOrganizerUsage(raw: any): EntitlementUsageResponse {
  if (!raw) {
    return {
      accountType: 'organizer',
      planId: 'BASIC',
      planName: 'Organizer Basic',
      status: 'ACTIVE',
      limits: {},
    };
  }

  const sub = raw.subscription || {};
  const planCfg = raw.planConfig || {};
  const planId = sub.plan || planCfg.tier || 'ORGANIZER_BASIC';
  const planName = planCfg.name || (planId.includes('BASIC') ? 'Organizer Basic' : planId.includes('PRO') ? 'Organizer Pro' : planId.includes('ENTERPRISE') ? 'Organizer Enterprise' : planId);
  const status = sub.status || 'ACTIVE';
  const startDate = sub.startDate;
  const endDate = sub.endDate;
  const isExpired = sub.isActive !== undefined ? !sub.isActive : false;
  const barcodeType = sub.barcodeType || planCfg.allowedBarcodeType || 'ALL';
  const allowCustomCategories = sub.allowCustomCategories ?? planCfg.allowCustomCategories ?? true;

  const limits: Record<string, SubscriptionLimitInfo> = {};

  if (raw.events) {
    const lim = raw.events.limit ?? planCfg.eventLimit ?? 0;
    limits.events = {
      current: raw.events.current || 0,
      limit: lim,
      unlimited: lim <= 0,
      percentage: raw.events.percentage || 0,
    };
  }

  if (raw.staffs) {
    const lim = raw.staffs.limit ?? planCfg.staffLimit ?? 0;
    limits.gate_staff = {
      current: raw.staffs.current || 0,
      limit: lim,
      unlimited: lim <= 0,
      percentage: raw.staffs.percentage || 0,
    };
  }

  const paxLimit = raw.attendeeLimit || planCfg.attendeeLimit || 0;
  if (paxLimit > 0) {
    limits.max_pax = {
      current: 0,
      limit: paxLimit,
      unlimited: paxLimit <= 0,
      percentage: 0,
    };
  }

  const gateLimit = planCfg.gateLimit || 0;
  if (gateLimit > 0) {
    limits.gates = {
      current: 0,
      limit: gateLimit,
      unlimited: gateLimit <= 0,
      percentage: 0,
    };
  }

  return {
    ...raw,
    accountType: 'organizer',
    planId,
    planName,
    status,
    startDate,
    endDate,
    isExpired,
    barcodeType,
    allowCustomCategories,
    subscription: sub,
    planConfig: planCfg,
    limits: raw.limits || limits,
  };
}

function normalizeVendorUsage(raw: any): EntitlementUsageResponse {
  if (!raw) {
    return {
      accountType: 'vendor',
      planId: 'BASIC',
      planName: 'Vendor Starter',
      status: 'ACTIVE',
      limits: {},
    };
  }

  const sub = raw.subscription || {};
  const planCfg = raw.planConfig || {};
  const planId = sub.plan || planCfg.tier || 'VENDOR_BASIC';
  const planName = planCfg.name || (planId.includes('BASIC') ? 'Vendor Starter' : planId.includes('PRO') ? 'Vendor Pro' : planId.includes('ENTERPRISE') ? 'Vendor Enterprise' : planId);
  const status = sub.status || 'ACTIVE';
  const startDate = sub.startDate;
  const endDate = sub.endDate;
  const isExpired = sub.isActive !== undefined ? !sub.isActive : false;
  const barcodeType = sub.barcodeType || planCfg.allowedBarcodeType || 'ALL';
  const allowCustomCategories = sub.allowCustomCategories ?? planCfg.allowCustomCategories ?? true;

  const limits: Record<string, SubscriptionLimitInfo> = {};

  if (raw.booths) {
    const lim = raw.booths.limit ?? planCfg.boothLimit ?? 0;
    limits.booths = {
      current: raw.booths.current || 0,
      limit: lim,
      unlimited: lim <= 0,
      percentage: raw.booths.percentage || 0,
    };
  }

  if (raw.products) {
    const lim = raw.products.limit ?? planCfg.productLimit ?? 0;
    limits.products = {
      current: raw.products.current || 0,
      limit: lim,
      unlimited: lim <= 0,
      percentage: raw.products.percentage || 0,
    };
  }

  if (raw.cashiers) {
    const lim = raw.cashiers.limit ?? planCfg.cashierLimit ?? 0;
    limits.cashiers = {
      current: raw.cashiers.current || 0,
      limit: lim,
      unlimited: lim <= 0,
      percentage: raw.cashiers.percentage || 0,
    };
  }

  return {
    ...raw,
    accountType: 'vendor',
    planId,
    planName,
    status,
    startDate,
    endDate,
    isExpired,
    barcodeType,
    allowCustomCategories,
    subscription: sub,
    planConfig: planCfg,
    limits: raw.limits || limits,
  };
}

export const subscriptionService = {
  getPlans: async () => {
    const res = await apiClient.get('/plans');
    return res.data;
  },

  getOrganizerUsage: async (): Promise<EntitlementUsageResponse> => {
    const res = await apiClient.get('/organizer/subscription/usage');
    return normalizeOrganizerUsage(res.data.data);
  },

  getVendorUsage: async (): Promise<EntitlementUsageResponse> => {
    const res = await apiClient.get('/vendors/subscription/usage');
    return normalizeVendorUsage(res.data.data);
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
