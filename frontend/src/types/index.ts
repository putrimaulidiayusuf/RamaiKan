// RamaiKan Common Domain & API Types

export * from './auth';
export * from './event';
export * from './ticketing';
export * from './cashless';
export * from './organizer';
export * from './admin';
export * from './favorite';
export * from './product';
export * from './settings';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  requestId?: string;
  error?: {
    code: string;
    message: string;
  };
}

export interface Pagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: Pagination;
}

export type UserRole = 'VISITOR' | 'ORGANIZER' | 'GATE_STAFF' | 'VENDOR' | 'SUPER_ADMIN';

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  phone?: string;
  provider?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}
