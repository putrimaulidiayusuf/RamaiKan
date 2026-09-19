import { create } from 'zustand';
import authService from '../api/authService';
import type { LoginRequest, RegisterRequest, User } from '../types';
import axios from 'axios';
import { queryClient } from '../queryClient';

const getStoredUser = (): User | null => {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;

  login: (credentials: LoginRequest) => Promise<void>;
  loginWithTokens: (accessToken: string, refreshToken: string) => Promise<void>;
  register: (payload: RegisterRequest) => Promise<void>;
  logout: () => Promise<void>;
  initAuth: () => Promise<void>;
  updateUser: (updatedFields: Partial<User>) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: getStoredUser(),
  accessToken: localStorage.getItem('token'),
  refreshToken: localStorage.getItem('refreshToken'),
  isAuthenticated: !!localStorage.getItem('token'),
  isLoading: false,
  isInitialized: false,
  error: null,

  clearError: () => set({ error: null }),

  updateUser: (updatedFields: Partial<User>) => {
    const currentUser = get().user;
    if (currentUser) {
      const newUser = { ...currentUser, ...updatedFields };
      localStorage.setItem('user', JSON.stringify(newUser));
      set({ user: newUser });
    }
  },

  login: async (credentials: LoginRequest) => {
    set({ isLoading: true, error: null });
    try {
      const data = await authService.login(credentials);
      localStorage.setItem('token', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      localStorage.setItem('user', JSON.stringify(data.user));

      // Clear any cached queries from prior role/user sessions
      queryClient.clear();

      set({
        user: data.user,
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
    } catch (err: unknown) {
      let message = 'Gagal melakukan login. Silakan coba lagi.';
      if (axios.isAxiosError(err) && err.response?.data?.error?.message) {
        message = err.response.data.error.message;
      }
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  loginWithTokens: async (accessToken: string, refreshToken: string) => {
    set({ isLoading: true, error: null });
    try {
      localStorage.setItem('token', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      const user = await authService.getMe();
      localStorage.setItem('user', JSON.stringify(user));
      queryClient.clear();
      set({
        user,
        accessToken,
        refreshToken,
        isAuthenticated: true,
        isInitialized: true,
        isLoading: false,
        error: null,
      });
    } catch (err) {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      queryClient.clear();
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isInitialized: true,
        isLoading: false,
        error: 'Gagal memuat profil akun setelah login pihak ketiga.',
      });
      throw err;
    }
  },

  register: async (payload: RegisterRequest) => {
    set({ isLoading: true, error: null });
    try {
      await authService.register(payload);
      // Auto login after registration
      await get().login({ email: payload.email, password: payload.password });
    } catch (err: unknown) {
      let message = 'Gagal mendaftar akun. Silakan coba lagi.';
      if (axios.isAxiosError(err) && err.response?.data?.error?.message) {
        message = err.response.data.error.message;
      }
      set({ isLoading: false, error: message });
      throw err;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await authService.logout();
    } finally {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      queryClient.clear();
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      });
    }
  },

  initAuth: async () => {
    const token = localStorage.getItem('token');
    const refreshToken = localStorage.getItem('refreshToken');

    if (!token) {
      localStorage.removeItem('user');
      set({ isInitialized: true, isAuthenticated: false, user: null });
      return;
    }

    set({ isLoading: true });
    try {
      const user = await authService.getMe();
      localStorage.setItem('user', JSON.stringify(user));
      set({
        user,
        accessToken: token,
        refreshToken,
        isAuthenticated: true,
        isInitialized: true,
        isLoading: false,
      });
    } catch {
      // Try refresh token if getMe fails
      if (refreshToken) {
        try {
          const refreshData = await authService.refresh({ refreshToken });
          localStorage.setItem('token', refreshData.accessToken);
          localStorage.setItem('refreshToken', refreshData.refreshToken);
          const user = await authService.getMe();
          localStorage.setItem('user', JSON.stringify(user));

          set({
            user,
            accessToken: refreshData.accessToken,
            refreshToken: refreshData.refreshToken,
            isAuthenticated: true,
            isInitialized: true,
            isLoading: false,
          });
          return;
        } catch {
          // Token refresh failed as well
        }
      }

      // Invalidate invalid/expired session
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      queryClient.clear();
      set({
        user: null,
        accessToken: null,
        refreshToken: null,
        isAuthenticated: false,
        isInitialized: true,
        isLoading: false,
      });
    }
  },
}));

export default useAuthStore;
