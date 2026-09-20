import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1';

export const apiClient = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

// Request interceptor: attach JWT Authorization header if token exists
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Extract friendly error message from any backend API error
export const getApiErrorMessage = (error: any, fallback = 'Terjadi kesalahan pada sistem'): string => {
  if (!error) return fallback;
  if (typeof error === 'string') return error;
  if (error.response?.data?.error?.message) return String(error.response.data.error.message);
  if (error.response?.data?.message) return String(error.response.data.message);
  if (error.response?.data?.error && typeof error.response.data.error === 'string') return error.response.data.error;
  if (error.message && !error.message.toLowerCase().includes('status code')) return error.message;
  return fallback;
};

// Response interceptor: centralized error message extraction & 401 Unauthorized handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Populate human-readable Indonesian error message from backend if available
    const backendMsg = error.response?.data?.error?.message || error.response?.data?.message;
    if (backendMsg && typeof backendMsg === 'string') {
      error.message = backendMsg;
    }

    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');

      // Only redirect to login if current route is a protected page
      const protectedPaths = ['/checkout', '/payment', '/tickets', '/wallet', '/organizer', '/vendor', '/gate', '/admin'];
      const currentPath = window.location.pathname;

      const isProtected = protectedPaths.some((p) => currentPath.startsWith(p));
      if (isProtected) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
