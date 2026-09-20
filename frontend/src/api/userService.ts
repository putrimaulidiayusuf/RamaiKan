import apiClient from './client';
import type {
  ApiResponse,
  UserSettings,
  UpdateSettingsPayload,
  ChangePasswordPayload,
} from '../types';

export const userService = {
  // Verify access code given by Super Admin before unlocking settings page
  verifyAccessCode: async (accessCode: string): Promise<{ unlocked: boolean; message: string }> => {
    const response = await apiClient.post<ApiResponse<{ unlocked: boolean; message: string }>>(
      '/users/verify-access-code',
      { accessCode }
    );
    return response.data.data;
  },

  // Verify password before unlocking settings page (for Visitor)
  verifyPassword: async (password: string): Promise<{ unlocked: boolean; message: string }> => {
    const response = await apiClient.post<ApiResponse<{ unlocked: boolean; message: string }>>(
      '/users/verify-password',
      { password }
    );
    return response.data.data;
  },

  // Fetch current user settings along with linked Organizer/Vendor details
  getSettings: async (): Promise<UserSettings> => {
    const response = await apiClient.get<ApiResponse<UserSettings>>('/users/settings');
    return response.data.data;
  },

  // Update user personal info and linked Organizer/Vendor profile
  updateSettings: async (payload: UpdateSettingsPayload): Promise<UserSettings> => {
    const response = await apiClient.patch<ApiResponse<UserSettings>>('/users/settings', payload);
    return response.data.data;
  },

  // Update password with verification of current password or access code
  changePassword: async (payload: ChangePasswordPayload): Promise<{ message: string }> => {
    const response = await apiClient.patch<ApiResponse<{ message: string }>>(
      '/users/settings/password',
      payload
    );
    return response.data.data;
  },
};

export default userService;
