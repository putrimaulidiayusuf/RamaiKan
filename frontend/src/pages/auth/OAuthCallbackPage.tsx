import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import { Loader2, CheckCircle2, AlertCircle, ArrowLeft } from 'lucide-react';

export const OAuthCallbackPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const loginWithTokens = useAuthStore((state) => state.loginWithTokens);

  const errorParam = searchParams.get('error');
  const accessToken = searchParams.get('accessToken');
  const refreshToken = searchParams.get('refreshToken');
  const code = searchParams.get('code');
  const provider = searchParams.get('provider') || 'google';
  const stateParam = searchParams.get('state') || '';

  const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>(() => {
    if (errorParam) return 'error';
    if (!accessToken && !refreshToken && !code) return 'error';
    return 'loading';
  });

  const [errorMessage, setErrorMessage] = useState<string | null>(() => {
    if (errorParam) return decodeURIComponent(errorParam);
    if (!accessToken && !refreshToken && !code) return 'Token autentikasi tidak ditemukan dalam respon callback.';
    return null;
  });

  useEffect(() => {
    if (errorParam || (!accessToken && !refreshToken && !code)) {
      return;
    }

    let isMounted = true;

    const processAuth = async () => {
      try {
        let finalAccessToken = accessToken;
        let finalRefreshToken = refreshToken;

        // If code is received instead of tokens, perform exchange with backend
        if (!finalAccessToken && code) {
          const res = await fetch(`${apiBaseUrl}/auth/oauth/exchange`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              provider,
              code,
              state: stateParam,
            }),
          });
          const exchangeData = await res.json();
          if (!res.ok || !exchangeData.success) {
            throw new Error(exchangeData?.error?.message || 'Gagal menukarkan kode otorisasi.');
          }
          finalAccessToken = exchangeData.data.accessToken;
          finalRefreshToken = exchangeData.data.refreshToken;
        }

        if (!finalAccessToken || !finalRefreshToken) {
          throw new Error('Respon autentikasi tidak valid.');
        }

        await loginWithTokens(finalAccessToken, finalRefreshToken);
        if (isMounted) {
          setStatus('success');
          setTimeout(() => {
            navigate('/', { replace: true });
          }, 1000);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setStatus('error');
          setErrorMessage(
            (err as Error)?.message || 'Gagal memproses otorisasi akun. Silakan coba login kembali.'
          );
        }
      }
    };

    processAuth();

    return () => {
      isMounted = false;
    };
  }, [errorParam, accessToken, refreshToken, code, provider, stateParam, apiBaseUrl, loginWithTokens, navigate]);

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl dark:border-slate-800 dark:bg-slate-900 space-y-6">
        {/* Loading State */}
        {status === 'loading' && (
          <div className="space-y-4 py-6">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Menghubungkan Akun...
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sedang memverifikasi data otorisasi dan menyiapkan sesi login Anda.
            </p>
          </div>
        )}

        {/* Success State */}
        {status === 'success' && (
          <div className="space-y-4 py-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/50 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              Login Berhasil!
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Akun Anda telah terhubung. Mengalihkan Anda ke halaman utama...
            </p>
          </div>
        )}

        {/* Error State */}
        {status === 'error' && (
          <div className="space-y-5 py-4 animate-in fade-in duration-200">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
              <AlertCircle className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Gagal Otorisasi Login
              </h2>
              <p className="mt-2 text-sm text-red-600 dark:text-red-400 bg-red-50/60 dark:bg-red-950/30 p-3 rounded-xl border border-red-100 dark:border-red-900/50">
                {errorMessage || 'Terjadi kesalahan saat memproses login pihak ketiga.'}
              </p>
            </div>
            <div className="pt-2">
              <Link
                to="/login"
                className="inline-flex w-full items-center justify-center space-x-2 rounded-xl bg-indigo-600 py-3 px-4 text-sm font-semibold text-white shadow-md transition-all hover:bg-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Kembali ke Halaman Login</span>
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OAuthCallbackPage;
