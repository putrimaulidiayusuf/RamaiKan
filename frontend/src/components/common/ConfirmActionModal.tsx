import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, Copy, X } from 'lucide-react';

interface ConfirmActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  expectedPhrase?: string;
  confirmButtonLabel: string;
  variant?: 'danger' | 'warning' | 'primary';
  isLoading?: boolean;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  expectedPhrase,
  confirmButtonLabel,
  variant = 'primary',
  isLoading = false,
}) => {
  const [userInput, setUserInput] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setUserInput('');
      setCopied(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const needsVerification = Boolean(expectedPhrase && expectedPhrase.trim().length > 0);
  const isMatched = !needsVerification || (userInput.trim().toLowerCase() === expectedPhrase!.trim().toLowerCase());

  const handleCopyPhrase = () => {
    if (!expectedPhrase) return;
    navigator.clipboard.writeText(expectedPhrase);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'danger':
        return {
          icon: <AlertTriangle className="w-7 h-7 text-red-500 animate-pulse" />,
          border: 'border-red-500/30',
          bgBanner: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
          btnBg: isMatched
            ? 'bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 shadow-red-500/30 text-white'
            : 'bg-neutral-300 dark:bg-[#200c10] text-neutral-500 dark:text-neutral-500 cursor-not-allowed opacity-60',
        };
      case 'warning':
        return {
          icon: <AlertTriangle className="w-7 h-7 text-amber-500" />,
          border: 'border-amber-500/30',
          bgBanner: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
          btnBg: isMatched
            ? 'bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-700 hover:to-yellow-700 shadow-amber-500/30 text-white'
            : 'bg-neutral-300 dark:bg-[#200c10] text-neutral-500 dark:text-neutral-500 cursor-not-allowed opacity-60',
        };
      case 'primary':
      default:
        return {
          icon: <CheckCircle className="w-7 h-7 text-[#ec5b13]" />,
          border: 'border-[#ec5b13]/30',
          bgBanner: 'bg-[#ec5b13]/10 text-[#ec5b13] border-[#ec5b13]/20',
          btnBg: isMatched
            ? 'bg-gradient-to-r from-[#ec5b13] to-orange-600 hover:from-orange-600 hover:to-[#ec5b13] shadow-[#ec5b13]/30 text-white'
            : 'bg-neutral-300 dark:bg-[#200c10] text-neutral-500 dark:text-neutral-500 cursor-not-allowed opacity-60',
        };
    }
  };

  const styles = getVariantStyles();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140709]/80 backdrop-blur-sm animate-fadeIn">
      <div className={`relative w-full max-w-lg bg-white dark:bg-[#1a0a0d] rounded-2xl shadow-2xl border ${styles.border} overflow-hidden`}>
        {/* Header */}
        <div className="flex items-start justify-between p-6 pb-4 border-b border-[#ebdcc4] dark:border-[#381015]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-neutral-100 dark:bg-[#200c10]">
              {styles.icon}
            </div>
            <div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-[#fff8eb]">
                {title}
              </h3>
              <p className="text-xs text-neutral-500 dark:text-[#cbb59d]">
                Konfirmasi Keamanan & Integritas Data
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isLoading}
            className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-[#fff8eb] transition-colors rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <p className="text-sm text-neutral-700 dark:text-[#eedec5] leading-relaxed">
            {description}
          </p>

          {needsVerification && (
            <>
              <div className={`p-4 rounded-xl border ${styles.bgBanner} text-xs space-y-2`}>
                <div className="flex items-center justify-between font-semibold">
                  <span>Ketik kalimat verifikasi berikut persis:</span>
                  <button
                    type="button"
                    onClick={handleCopyPhrase}
                    className="inline-flex items-center gap-1 text-[11px] hover:underline cursor-pointer"
                    title="Salin Kalimat"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copied ? 'Tersalin!' : 'Salin'}
                  </button>
                </div>
                <div className="p-2.5 rounded-lg bg-black/10 dark:bg-[#140709] font-mono font-bold text-xs select-all break-all border border-black/5 dark:border-[#45141b]">
                  {expectedPhrase}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-[#cbb59d]">
                  Ketik ulang konfirmasi di sini:
                </label>
                <input
                  type="text"
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder={expectedPhrase}
                  disabled={isLoading}
                  autoFocus
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#ebdcc4] dark:border-[#45141b] bg-neutral-50 dark:bg-[#200c10] text-neutral-900 dark:text-[#fff8eb] text-sm focus:outline-none focus:ring-2 focus:ring-[#ec5b13] transition"
                />
                {userInput && !isMatched && (
                  <p className="text-[11px] text-red-500 dark:text-red-400">
                    Teks belum cocok dengan kalimat konfirmasi di atas.
                  </p>
                )}
                {isMatched && (
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                    <CheckCircle className="w-3 h-3" /> Konfirmasi valid. Tombol tindakan kini aktif.
                  </p>
                )}
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 bg-neutral-50 dark:bg-[#140709] border-t border-[#ebdcc4] dark:border-[#381015]">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-semibold rounded-xl text-neutral-600 dark:text-[#cbb59d] hover:bg-neutral-200 dark:hover:bg-[#200c10] transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!isMatched || isLoading}
            className={`px-5 py-2 text-sm font-bold rounded-xl shadow-md transition-all duration-200 cursor-pointer ${styles.btnBg}`}
          >
            {isLoading ? 'Memproses...' : confirmButtonLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
