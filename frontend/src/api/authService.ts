import apiClient from './client';
import type {
  ApiResponse,
  LoginRequest,
  LoginResponseData,
  RegisterRequest,
  RefreshRequest,
  RefreshResponseData,
  User,
} from '../types';

export const authService = {
  // Login user and receive tokens + profile
  login: async (req: LoginRequest): Promise<LoginResponseData> => {
    const response = await apiClient.post<ApiResponse<LoginResponseData>>('/auth/login', req);
    return response.data.data;
  },

  // Register new visitor user
  register: async (req: RegisterRequest): Promise<User> => {
    const response = await apiClient.post<ApiResponse<User>>('/auth/register', req);
    return response.data.data;
  },

  // Get current user profile using active JWT
  getMe: async (): Promise<User> => {
    const response = await apiClient.get<ApiResponse<User>>('/auth/me');
    return response.data.data;
  },

  // Invalidate session on backend
  logout: async (): Promise<void> => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore logout errors if token already expired
    }
  },

  // Refresh expired access token using refresh token
  refresh: async (req: RefreshRequest): Promise<RefreshResponseData> => {
    const response = await apiClient.post<ApiResponse<RefreshResponseData>>('/auth/refresh', req);
    return response.data.data;
  },
};

export default authService;
