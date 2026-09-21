import apiClient from './client';

export interface EventCategoryModel {
  id: string;
  name: string;
  icon: string;
  description: string;
}

export interface CustomPricingConfigModel {
  id: string;
  baseMonthlyPrice: number;
  ratePerEvent: number;
  ratePerTicketBatch: number;
  ticketBatchSize: number;
  ratePerStaff: number;
  ratePerGate: number;
  ratePerVendor: number;
  ratePerVenue: number;

  rateSeatMap: number;
  rateWaitingRoom: number;
  rateCashless: number;
  rateAnalytics: number;
  rateAIChatbot: number;

  minEvents: number;
  maxEvents: number;
  stepEvents: number;

  minTickets: number;
  maxTickets: number;
  stepTickets: number;

  minStaff: number;
  maxStaff: number;
  stepStaff: number;

  minGates: number;
  maxGates: number;
  stepGates: number;

  minVendors: number;
  maxVendors: number;
  stepVendors: number;

  minVenues: number;
  maxVenues: number;
  stepVenues: number;

  discount3Months: number;
  discount6Months: number;
  discount12Months: number;

  categoriesJson?: string;
  updatedAt?: string;
}

export interface PricingConfigResponse {
  config: CustomPricingConfigModel;
  categories: EventCategoryModel[];
}

export const adminPricingService = {
  getPricingConfig: async (): Promise<PricingConfigResponse> => {
    const res = await apiClient.get('/admin/pricing-config');
    return res.data.data;
  },

  updatePricingConfig: async (payload: Partial<CustomPricingConfigModel>): Promise<PricingConfigResponse> => {
    const res = await apiClient.put('/admin/pricing-config', payload);
    return res.data.data;
  },

  addEventCategory: async (category: { id?: string; name: string; icon: string; description: string }): Promise<PricingConfigResponse> => {
    const res = await apiClient.post('/admin/event-categories', category);
    return res.data.data;
  },

  deleteEventCategory: async (categoryId: string): Promise<PricingConfigResponse> => {
    const res = await apiClient.delete(`/admin/event-categories/${categoryId}`);
    return res.data.data;
  },
};

export default adminPricingService;
