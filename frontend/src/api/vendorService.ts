import apiClient from './client';
import type { ApiResponse } from '../types';
import type {
  Vendor,
  Booth,
  CreateBoothPayload,
  UpdateBoothPayload,
  EventVendor,
  VendorOverview,
  AvailableEventItem,
  CashierItem,
  CashierWithPlainCode,
  CreateCashierPayload,
} from '../types/vendor';
import type { Gate, CreateVendorGatePayload } from '../types/organizer';
import type {
  Product,
  CreateProductPayload,
  UpdateProductPayload,
  AdjustStockPayload,
} from '../types/product';

export const vendorService = {
  // Product & Stock Management
  listProducts: async (params?: { boothId?: string; category?: string; status?: string }): Promise<Product[]> => {
    const res = await apiClient.get<ApiResponse<Product[]>>('/vendors/products', { params });
    return res.data.data;
  },

  getProduct: async (productId: string): Promise<Product> => {
    const res = await apiClient.get<ApiResponse<Product>>(`/vendors/products/${productId}`);
    return res.data.data;
  },

  createProduct: async (payload: CreateProductPayload): Promise<Product> => {
    const res = await apiClient.post<ApiResponse<Product>>('/vendors/products', payload);
    return res.data.data;
  },

  updateProduct: async (productId: string, payload: UpdateProductPayload): Promise<Product> => {
    const res = await apiClient.patch<ApiResponse<Product>>(`/vendors/products/${productId}`, payload);
    return res.data.data;
  },

  deleteProduct: async (productId: string): Promise<void> => {
    await apiClient.delete(`/vendors/products/${productId}`);
  },

  adjustProductStock: async (productId: string, payload: AdjustStockPayload): Promise<Product> => {
    const res = await apiClient.post<ApiResponse<Product>>(`/vendors/products/${productId}/adjust-stock`, payload);
    return res.data.data;
  },

  assignProductToBooth: async (
    boothId: string,
    payload: { masterProductId: string; stock: number; price?: number }
  ): Promise<Product> => {
    const res = await apiClient.post<ApiResponse<Product>>(`/vendors/booths/${boothId}/assign-product`, {
      boothId,
      ...payload,
    });
    return res.data.data;
  },
  // Vendor-side endpoints
  getOverview: async (): Promise<VendorOverview> => {
    const res = await apiClient.get<ApiResponse<VendorOverview>>('/vendors/overview');
    return res.data.data;
  },

  getProfile: async (): Promise<Vendor> => {
    const res = await apiClient.get<ApiResponse<Vendor>>('/vendors/profile');
    return res.data.data;
  },

  getAvailableEvents: async (): Promise<AvailableEventItem[]> => {
    const res = await apiClient.get<ApiResponse<AvailableEventItem[]>>('/vendors/available-events');
    return res.data.data;
  },

  applyToEvent: async (eventId: string, notes?: string): Promise<EventVendor> => {
    const res = await apiClient.post<ApiResponse<EventVendor>>(`/vendors/events/${eventId}/apply`, { notes });
    return res.data.data;
  },

  getApplications: async (): Promise<EventVendor[]> => {
    const res = await apiClient.get<ApiResponse<EventVendor[]>>('/vendors/applications');
    return res.data.data;
  },

  getInvitations: async (): Promise<EventVendor[]> => {
    const res = await apiClient.get<ApiResponse<EventVendor[]>>('/vendors/invitations');
    return res.data.data;
  },

  respondToInvitation: async (invitationId: string, accept: boolean): Promise<EventVendor> => {
    const res = await apiClient.post<ApiResponse<EventVendor>>(`/vendors/invitations/${invitationId}/respond`, { accept });
    return res.data.data;
  },

  getMyBooths: async (): Promise<Booth[]> => {
    const res = await apiClient.get<ApiResponse<Booth[]>>('/vendors/booths');
    return res.data.data;
  },

  createBooth: async (payload: CreateBoothPayload): Promise<Booth> => {
    const res = await apiClient.post<ApiResponse<Booth>>('/vendors/booths', payload);
    return res.data.data;
  },

  updateBooth: async (boothId: string, payload: UpdateBoothPayload): Promise<Booth> => {
    const res = await apiClient.patch<ApiResponse<Booth>>(`/vendors/booths/${boothId}`, payload);
    return res.data.data;
  },

  deleteBooth: async (boothId: string): Promise<void> => {
    await apiClient.delete(`/vendors/booths/${boothId}`);
  },

  // Organizer-side vendor management endpoints
  searchVendorDirectory: async (query = ''): Promise<Vendor[]> => {
    const res = await apiClient.get<ApiResponse<Vendor[]>>('/organizer/vendor-directory', {
      params: { q: query },
    });
    return res.data.data;
  },

  inviteVendorToEvent: async (eventId: string, vendorId: string, notes?: string): Promise<EventVendor> => {
    const res = await apiClient.post<ApiResponse<EventVendor>>(`/organizer/events/${eventId}/vendor-invitations`, {
      vendorId,
      notes,
    });
    return res.data.data;
  },

  listEventVendors: async (eventId: string, status?: string): Promise<EventVendor[]> => {
    const res = await apiClient.get<ApiResponse<EventVendor[]>>(`/organizer/events/${eventId}/vendors`, {
      params: status ? { status } : {},
    });
    return res.data.data;
  },

  reviewApplication: async (eventId: string, applicationId: string, approve: boolean): Promise<EventVendor> => {
    const res = await apiClient.post<ApiResponse<EventVendor>>(
      `/organizer/events/${eventId}/vendor-applications/${applicationId}/review`,
      { approve }
    );
    return res.data.data;
  },

  assignBooth: async (
    eventId: string,
    vendorId: string,
    boothName: string,
    boothLocation?: string
  ): Promise<Booth> => {
    const res = await apiClient.post<ApiResponse<Booth>>(`/organizer/events/${eventId}/vendors/${vendorId}/booths`, {
      boothName,
      boothLocation,
    });
    return res.data.data;
  },

  // Vendor Gate Management
  listGates: async (): Promise<Gate[]> => {
    const res = await apiClient.get<ApiResponse<Gate[]>>('/vendors/gates');
    return res.data.data;
  },

  listConnectedGates: async (): Promise<Gate[]> => {
    const res = await apiClient.get<ApiResponse<Gate[]>>('/vendors/gates/connected');
    return res.data.data;
  },

  createGate: async (payload: CreateVendorGatePayload): Promise<Gate> => {
    const res = await apiClient.post<ApiResponse<Gate>>('/vendors/gates', payload);
    return res.data.data;
  },

  deleteGate: async (gateId: string): Promise<void> => {
    await apiClient.delete(`/vendors/gates/${gateId}`);
  },

  // Cashier & POS Management
  listCashiers: async (): Promise<CashierItem[]> => {
    const res = await apiClient.get<ApiResponse<CashierItem[]>>('/vendors/cashiers');
    return res.data.data;
  },

  createCashier: async (payload: CreateCashierPayload): Promise<CashierWithPlainCode> => {
    const res = await apiClient.post<ApiResponse<CashierWithPlainCode>>('/vendors/cashiers', payload);
    return res.data.data;
  },

  setCashierStatus: async (cashierId: string, active: boolean): Promise<void> => {
    await apiClient.patch(`/vendors/cashiers/${cashierId}/status`, { active });
  },

  resetCashierCode: async (cashierId: string): Promise<{ loginCode: string }> => {
    const res = await apiClient.post<ApiResponse<{ loginCode: string }>>(`/vendors/cashiers/${cashierId}/reset-code`);
    return (res.data as any).data || res.data;
  },

  deleteCashier: async (cashierId: string): Promise<void> => {
    await apiClient.delete(`/vendors/cashiers/${cashierId}`);
  },

  assignCashierToBooth: async (cashierId: string, boothId: string): Promise<any> => {
    const res = await apiClient.post<ApiResponse<any>>(`/vendors/cashiers/${cashierId}/assign`, { boothId });
    return res.data.data;
  },

  unassignCashier: async (cashierId: string): Promise<void> => {
    await apiClient.post(`/vendors/cashiers/${cashierId}/unassign`);
  },
};

export default vendorService;
