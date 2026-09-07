import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail, User as UserIcon, Phone, AlertCircle, CheckCircle2 } from 'lucide-react';

import useAuthStore from '../../stores/useAuthStore';
import { registerSchema, type RegisterFormData } from '../../types';
import SocialLoginButtons from '../../components/SocialLoginButtons';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const { register: registerAuth, isAuthenticated, isLoading, error, clearError } = useAuthStore();
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
    return () => {
      clearError();
    };
  }, [isAuthenticated, navigate, clearError]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      phone: '',
    },
  });

  const onSubmit = async (data: RegisterFormData) => {
    try {
      await registerAuth(data);
      navigate('/', { replace: true });
    } catch {
      // Error message is managed inside Zustand store
    }
  };

  return (
    <div className="flex min-h-[85vh] items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-6">
        {/* Header */}
        <div className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 text-2xl font-black text-white shadow-lg shadow-red-500/25">
            🍿
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#2c1710] dark:text-[#fff8eb]">
            Buat Akun Pengunjung
          </h1>
          <p className="mt-2 text-sm text-[#7a5c48] dark:text-[#decbaa]">
            Daftar sebagai Pengunjung untuk memesan tiket & transaksi cashless event.
          </p>

          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-800/40 dark:bg-amber-950/30 dark:text-amber-300">
            <span className="font-bold">Mitra Organizer & Vendor:</span> Pendaftaran akun mitra dilakukan langsung oleh Platform Administrator melalui kontrak kerja sama SaaS. Silakan hubungi tim kami untuk aktivasi akun.
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="flex items-start space-x-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-500" />
            <div className="flex-1 font-medium">{error}</div>
          </div>
        )}

        {/* Form Card */}
        <div className="glass-card rounded-3xl p-8 shadow-sm space-y-6 border border-[#ebdcc4] dark:border-[#45141b]">
          {/* Social OAuth Buttons */}
          <SocialLoginButtons disabled={isLoading} />

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-[#ebdcc4] dark:border-[#45141b]" />
            <span className="absolute bg-[#fffdf8] px-3 text-xs font-semibold uppercase text-[#a88d7b] dark:bg-[#1a0a0d] dark:text-[#8c715e]">
              Atau daftar manual
            </span>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            {/* Full Name Field */}
            <div>
              <label className="block text-sm font-semibold text-[#2c1710] dark:text-[#decbaa]">
                Nama Lengkap
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#a88d7b]">
                  <UserIcon className="h-5 w-5" />
                </div>
                <input
                  type="text"
                  {...register('name')}
                  placeholder="Alex Johnson"
                  disabled={isLoading}
                  className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm transition-colors focus:outline-none focus:ring-2 disabled:bg-[#f7edd9] dark:disabled:bg-[#200c10] ${
                    errors.name
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-200 dark:border-red-800'
                      : 'border-[#ebdcc4] bg-[#fffdfa]/80 text-[#2c1710] focus:border-red-500 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10]/80 dark:text-white dark:focus:ring-red-900/40'
                  }`}
                />
              </div>
              {errors.name && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.name.message}</p>
              )}
            </div>

            {/* Email Field */}
            <div>
              <label className="block text-sm font-semibold text-[#2c1710] dark:text-[#decbaa]">
                Alamat Email
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#a88d7b]">
                  <Mail className="h-5 w-5" />
                </div>
                <input
                  type="email"
                  {...register('email')}
                  placeholder="alex@example.com"
                  disabled={isLoading}
                  className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm transition-colors focus:outline-none focus:ring-2 disabled:bg-[#f7edd9] dark:disabled:bg-[#200c10] ${
                    errors.email
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-200 dark:border-red-800'
                      : 'border-[#ebdcc4] bg-[#fffdfa]/80 text-[#2c1710] focus:border-red-500 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10]/80 dark:text-white dark:focus:ring-red-900/40'
                  }`}
                />
              </div>
              {errors.email && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.email.message}</p>
              )}
            </div>

            {/* Phone Field */}
            <div>
              <label className="block text-sm font-semibold text-[#2c1710] dark:text-[#decbaa]">
                Nomor Telepon (WhatsApp)
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#a88d7b]">
                  <Phone className="h-5 w-5" />
                </div>
                <input
                  type="tel"
                  {...register('phone')}
                  placeholder="081234567890"
                  disabled={isLoading}
                  className={`w-full rounded-xl border py-2.5 pl-10 pr-4 text-sm transition-colors focus:outline-none focus:ring-2 disabled:bg-[#f7edd9] dark:disabled:bg-[#200c10] ${
                    errors.phone
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-200 dark:border-red-800'
                      : 'border-[#ebdcc4] bg-[#fffdfa]/80 text-[#2c1710] focus:border-red-500 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10]/80 dark:text-white dark:focus:ring-red-900/40'
                  }`}
                />
              </div>
              {errors.phone && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.phone.message}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <label className="block text-sm font-semibold text-[#2c1710] dark:text-[#decbaa]">
                Password
              </label>
              <div className="relative mt-1.5">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-[#a88d7b]">
                  <Lock className="h-5 w-5" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  {...register('password')}
                  placeholder="Minimal 8 karakter"
                  disabled={isLoading}
                  className={`w-full rounded-xl border py-2.5 pl-10 pr-10 text-sm transition-colors focus:outline-none focus:ring-2 disabled:bg-[#f7edd9] dark:disabled:bg-[#200c10] ${
                    errors.password
                      ? 'border-red-400 focus:border-red-500 focus:ring-red-200 dark:border-red-800'
                      : 'border-[#ebdcc4] bg-[#fffdfa]/80 text-[#2c1710] focus:border-red-500 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10]/80 dark:text-white dark:focus:ring-red-900/40'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#a88d7b] hover:text-[#2c1710] dark:hover:text-[#fff8eb]"
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              {errors.password && (
                <p className="mt-1.5 text-xs text-red-600 dark:text-red-400">{errors.password.message}</p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="group relative flex w-full justify-center items-center rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-4 py-3 text-sm font-bold text-white shadow-md shadow-red-500/25 transition-all hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-60 dark:focus:ring-offset-[#140709] mt-2"
            >
              {isLoading ? (
                <div className="flex items-center space-x-2">
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Mendaftarkan akun...</span>
                </div>
              ) : (
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Daftar Akun Pengunjung</span>
                </div>
              )}
            </button>

            {/* Terms and Privacy Notice */}
            <p className="text-center text-xs text-[#7a5c48] dark:text-[#decbaa]">
              Dengan mendaftar, Anda menyetujui{' '}
              <Link to="/terms" className="font-bold text-red-600 hover:underline dark:text-amber-400">
                Ketentuan Layanan
              </Link>{' '}
              dan{' '}
              <Link to="/privacy" className="font-bold text-red-600 hover:underline dark:text-amber-400">
                Kebijakan Privasi
              </Link>{' '}
              RamaiKan.
            </p>
          </form>
        </div>

        {/* Footer Link */}
        <p className="text-center text-sm text-[#7a5c48] dark:text-[#decbaa]">
          Sudah memiliki akun?{' '}
          <Link to="/login" className="font-bold text-red-600 hover:underline dark:text-amber-400">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
