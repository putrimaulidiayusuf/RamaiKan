import apiClient from './client';

export interface AdminPlanModel {
  id: string;
  accountType: 'ORGANIZER' | 'VENDOR';
  code: string;
  name: string;
  tagline: string;
  priceMonthly: number;
  durationMonths: number;
  discountPercent: number;
  maxEvents: number;
  maxPaxPerEvent: number;
  maxStaff: number;
  maxVenues: number;
  maxGates: number;
  maxVendors: number;
  maxBooths: number;
  maxProducts: number;
  storageGb: number;
  features: string;
  allowedBarcodeType?: 'STATIC' | 'DYNAMIC' | 'ALL';
  allowCustomCategories?: boolean;
  allowedCategories?: string[] | string;
  badge?: string;
  isPopular: boolean;
  displayOrder: number;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateAdminPlanPayload {
  accountType: 'ORGANIZER' | 'VENDOR';
  code: string;
  name: string;
  tagline: string;
  priceMonthly: number;
  durationMonths: number;
  discountPercent?: number;
  maxEvents?: number;
  maxPaxPerEvent?: number;
  maxStaff?: number;
  maxVenues?: number;
  maxGates?: number;
  maxVendors?: number;
  maxBooths?: number;
  maxProducts?: number;
  storageGb?: number;
  features?: string[];
  allowedBarcodeType?: 'STATIC' | 'DYNAMIC' | 'ALL';
  allowCustomCategories?: boolean;
  allowedCategories?: string[];
  badge?: string;
  isPopular?: boolean;
  displayOrder?: number;
  status?: string;
}

export const adminPlanService = {
  listPlans: async (accountType?: string, onlyActive?: boolean): Promise<AdminPlanModel[]> => {
    const params = new URLSearchParams();
    if (accountType) params.append('accountType', accountType);
    if (onlyActive) params.append('onlyActive', 'true');
    const res = await apiClient.get(`/admin/plans?${params.toString()}`);
    return res.data.data;
  },

  getPlan: async (id: string): Promise<AdminPlanModel> => {
    const res = await apiClient.get(`/admin/plans/${id}`);
    return res.data.data;
  },

  createPlan: async (payload: CreateAdminPlanPayload): Promise<AdminPlanModel> => {
    const res = await apiClient.post('/admin/plans', payload);
    return res.data.data;
  },

  updatePlan: async (id: string, updates: Partial<AdminPlanModel>): Promise<AdminPlanModel> => {
    const res = await apiClient.patch(`/admin/plans/${id}`, updates);
    return res.data.data;
  },

  updatePlanStatus: async (id: string, status: 'ACTIVE' | 'INACTIVE'): Promise<void> => {
    await apiClient.patch(`/admin/plans/${id}/status`, { status });
  },

  deletePlan: async (id: string): Promise<void> => {
    await apiClient.delete(`/admin/plans/${id}`);
  },
};

export default adminPlanService;
