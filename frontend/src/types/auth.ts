import { z } from 'zod';
import type { User } from './index';

// Login Validation Schema
export const loginSchema = z.object({
  email: z.string().min(1, 'Email wajib diisi').email('Format email tidak valid'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
});

export type LoginFormData = z.infer<typeof loginSchema>;

// Register Validation Schema
export const registerSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  email: z.string().min(1, 'Email wajib diisi').email('Format email tidak valid'),
  password: z.string().min(8, 'Password minimal 8 karakter'),
  phone: z
    .string()
    .optional()
    .refine((val) => !val || /^[+]?[\d\s-]{8,20}$/.test(val), {
      message: 'Format nomor telepon tidak valid (contoh: +628123456789)',
    }),
});

export type RegisterFormData = z.infer<typeof registerSchema>;

// API Auth Request Payloads
export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  phone?: string;
}

export interface RefreshRequest {
  refreshToken: string;
}

// API Auth Response Payloads
export interface LoginResponseData {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface RefreshResponseData {
  accessToken: string;
  refreshToken: string;
}
