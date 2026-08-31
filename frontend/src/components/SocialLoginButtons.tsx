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

  const handleOAuthClick = async (provider: 'google' | 'facebook' | 'tiktok') => {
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
        const errorMsg = data?.error?.message || 'Kredensial OAuth belum dikonfigurasi pada backend/.env';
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
        className="group relative flex w-full items-center justify-center space-x-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 shadow-xs transition-all hover:bg-slate-50 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/70"
      >
        {loadingProvider === 'google' ? (
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-400 border-t-transparent" />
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

      {/* Grid for Facebook and TikTok Buttons */}
      <div className="grid grid-cols-2 gap-3">
        {/* Facebook Button */}
        <button
          type="button"
          onClick={() => handleOAuthClick('facebook')}
          disabled={disabled || !!loadingProvider}
          className="flex items-center justify-center space-x-2 rounded-xl bg-[#1877F2] py-2.5 px-3 text-xs font-bold text-white shadow-xs transition-all hover:bg-[#166fe5] focus:outline-none focus:ring-2 focus:ring-[#1877F2]/50 disabled:opacity-60"
        >
          {loadingProvider === 'facebook' ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
          )}
          <span className="truncate">Facebook</span>
        </button>

        {/* TikTok Button */}
        <button
          type="button"
          onClick={() => handleOAuthClick('tiktok')}
          disabled={disabled || !!loadingProvider}
          className="flex items-center justify-center space-x-2 rounded-xl bg-black py-2.5 px-3 text-xs font-bold text-white shadow-xs transition-all hover:bg-slate-900 border border-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-60"
        >
          {loadingProvider === 'tiktok' ? (
            <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <svg className="h-4 w-4 shrink-0 fill-current text-white" viewBox="0 0 24 24">
              <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.86 4.43 6.27 6.27 0 0 0 1.95-4.52V8.92a8.28 8.28 0 0 0 4.84 1.54V7.05a4.86 4.86 0 0 1-1.06-.36z" />
            </svg>
          )}
          <span className="truncate">TikTok</span>
        </button>
      </div>

      {/* Developer OAuth Config Helper Link */}
      <div className="text-center pt-1">
        <button
          type="button"
          onClick={() => setShowConfigGuide(!showConfigGuide)}
          className="inline-flex items-center space-x-1 text-[11px] font-medium text-slate-400 hover:text-indigo-600 transition-colors dark:text-slate-500 dark:hover:text-indigo-400"
        >
          <HelpCircle className="h-3 w-3" />
          <span>Panduan Pengaturan Kredensial OAuth Developer</span>
        </button>
      </div>

      {/* Developer Setup Instructions Modal / Accordion */}
      {showConfigGuide && (
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-left text-xs space-y-3 dark:border-indigo-900/50 dark:bg-indigo-950/30 animate-in fade-in duration-150">
          <div className="flex items-center justify-between font-bold text-indigo-900 dark:text-indigo-300">
            <span className="flex items-center space-x-1.5">
              <Key className="h-3.5 w-3.5" />
              <span>Konfigurasi OAuth Provider (`.env`)</span>
            </span>
            <button
              onClick={() => setShowConfigGuide(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              ✕
            </button>
          </div>

          {errorNotice && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-900/40 dark:bg-amber-950/40 dark:text-amber-300">
              <p className="font-semibold">{errorNotice}</p>
              <p className="mt-0.5 text-[11px] opacity-90">
                Silakan masukkan Client ID & Secret resmi di bawah ini ke dalam file <code className="font-mono font-bold">backend/.env</code>, lalu jalankan ulang backend server.
              </p>
            </div>
          )}

          <p className="text-[11px] text-slate-600 dark:text-slate-400">
            Agar login sosial terhubung langsung dengan akun asli Google, Facebook, dan TikTok, masukkan kredensial resmi pada file <code className="font-mono font-semibold bg-white px-1 py-0.5 rounded dark:bg-slate-800">backend/.env</code>:
          </p>

          <div className="space-y-2 font-mono text-[11px]">
            {/* Google */}
            <div className="flex items-center justify-between rounded-lg bg-white p-2 border border-slate-200 dark:bg-slate-900 dark:border-slate-800">
              <div className="truncate pr-2">
                <span className="text-indigo-600 dark:text-indigo-400">GOOGLE_CLIENT_ID</span>=...
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('GOOGLE_CLIENT_ID=\nGOOGLE_CLIENT_SECRET=\nGOOGLE_REDIRECT_URL=http://localhost:8080/api/v1/auth/oauth/google/callback', 'google')}
                className="shrink-0 text-slate-500 hover:text-indigo-600"
              >
                {copiedKey === 'google' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ExternalLink className="h-3.5 w-3.5" />}
              </button>
            </div>

            {/* Facebook */}
            <div className="flex items-center justify-between rounded-lg bg-white p-2 border border-slate-200 dark:bg-slate-900 dark:border-slate-800">
              <div className="truncate pr-2">
                <span className="text-indigo-600 dark:text-indigo-400">FACEBOOK_CLIENT_ID</span>=...
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('FACEBOOK_CLIENT_ID=\nFACEBOOK_CLIENT_SECRET=\nFACEBOOK_REDIRECT_URL=http://localhost:8080/api/v1/auth/oauth/facebook/callback', 'facebook')}
                className="shrink-0 text-slate-500 hover:text-indigo-600"
              >
                {copiedKey === 'facebook' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ExternalLink className="h-3.5 w-3.5" />}
              </button>
            </div>

            {/* TikTok */}
            <div className="flex items-center justify-between rounded-lg bg-white p-2 border border-slate-200 dark:bg-slate-900 dark:border-slate-800">
              <div className="truncate pr-2">
                <span className="text-indigo-600 dark:text-indigo-400">TIKTOK_CLIENT_KEY</span>=...
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard('TIKTOK_CLIENT_KEY=\nTIKTOK_CLIENT_SECRET=\nTIKTOK_REDIRECT_URL=http://localhost:8080/api/v1/auth/oauth/tiktok/callback', 'tiktok')}
                className="shrink-0 text-slate-500 hover:text-indigo-600"
              >
                {copiedKey === 'tiktok' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <ExternalLink className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SocialLoginButtons;
