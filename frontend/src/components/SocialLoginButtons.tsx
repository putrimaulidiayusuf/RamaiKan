import { useState } from 'react';
import { HelpCircle, ExternalLink, Key, Check } from 'lucide-react';

interface SocialLoginButtonsProps {
  disabled?: boolean;
}

export const SocialLoginButtons = ({ disabled = false }: SocialLoginButtonsProps) => {
  const [loadingProvider, setLoadingProvider] = useState<string | null>(null);
  const [showConfigGuide, setShowConfigGuide] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  const apiBaseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';

  const handleOAuthClick = async (provider: 'google' = 'google') => {
    setLoadingProvider(provider);
    setErrorNotice(null);
    try {
      const res = await fetch(`${apiBaseUrl}/auth/oauth/${provider}?format=json`, {
        headers: {
          Accept: 'application/json',
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        const errorMsg = data?.error?.message || 'Kredensial OAuth Google belum dikonfigurasi pada backend/.env';
        setErrorNotice(errorMsg);
        setShowConfigGuide(true);
        setLoadingProvider(null);
        return;
      }

      if (data.data?.authUrl) {
        window.location.href = data.data.authUrl;
      }
    } catch {
      setErrorNotice('Gagal menghubungkan ke backend OAuth service.');
      setLoadingProvider(null);
    }
  };

  const copyToClipboard = (text: string, keyName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(keyName);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="space-y-3">
      {/* Google Button */}
      <button
        type="button"
        onClick={() => handleOAuthClick('google')}
        disabled={disabled || !!loadingProvider}
        className="group relative flex w-full items-center justify-center space-x-3 rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-4 py-2.5 text-sm font-bold text-[#422006] shadow-xs transition-all hover:bg-[#f7edd9] hover:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-300 disabled:opacity-60 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fff8eb] dark:hover:bg-[#2d1218]"
      >
        {loadingProvider === 'google' ? (
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
        ) : (
          <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
        )}
        <span>{loadingProvider === 'google' ? 'Menghubungkan Google...' : 'Lanjutkan dengan Google'}</span>
      </button>

      {/* Developer OAuth Config Helper Link */}
      <div className="text-center pt-1">
        <button
          type="button"
          onClick={() => setShowConfigGuide(!showConfigGuide)}
          className="inline-flex items-center space-x-1 text-[11px] font-medium text-[#a88d7b] hover:text-red-600 transition-colors dark:text-[#decbaa] dark:hover:text-amber-400"
        >
          <HelpCircle className="h-3 w-3" />
          <span>Panduan Pengaturan Kredensial Google OAuth Developer</span>
        </button>
      </div>

      {/* Developer Setup Instructions Modal / Accordion */}
      {showConfigGuide && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-left text-xs space-y-3 dark:border-amber-900/60 dark:bg-amber-950/40 animate-in fade-in duration-150">
          <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-300">
            <span className="flex items-center space-x-1.5">
              <Key className="h-3.5 w-3.5" />
              <span>Konfigurasi Google OAuth (`.env`)</span>
            </span>
            <button
              onClick={() => setShowConfigGuide(false)}
              className="text-[#a88d7b] hover:text-[#2c1710] dark:hover:text-white"
            >
              ✕
            </button>
          </div>

          {errorNotice && (
            <div className="rounded-xl border border-amber-300 bg-amber-100/70 p-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
              <p className="font-semibold">{errorNotice}</p>
              <p className="mt-0.5 text-[11px] opacity-90">
                Silakan masukkan Client ID & Secret Google resmi di bawah ini ke dalam file <code className="font-mono font-bold">backend/.env</code>, lalu jalankan ulang backend server.
              </p>
            </div>
          )}

          <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
            Agar login sosial Google terhubung langsung dengan akun Google resmi, masukkan kredensial pada file <code className="font-mono font-semibold bg-white px-1 py-0.5 rounded dark:bg-[#200c10]">backend/.env</code>:
          </p>

          <div className="space-y-2 font-mono text-[11px]">
            {/* Google */}
            <div className="flex items-center justify-between rounded-lg bg-white p-2 border border-[#ebdcc4] dark:bg-[#200c10] dark:border-[#45141b]">
              <div className="truncate pr-2">
                <span className="text-red-600 dark:text-amber-400">GOOGLE_CLIENT_ID</span>=...
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('GOOGLE_CLIENT_ID=\nGOOGLE_CLIENT_SECRET=\nGOOGLE_REDIRECT_URL=http://localhost:8080/api/v1/auth/oauth/google/callback', 'google')}
                className="shrink-0 text-slate-500 hover:text-red-600 dark:hover:text-amber-400"
              >
                {copiedKey === 'google' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ExternalLink className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialLoginButtons;
