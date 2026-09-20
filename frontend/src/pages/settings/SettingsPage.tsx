import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import {
  useUserSettings,
  useUpdateUserSettings,
  useChangePassword,
  useVerifyAccessCode,
  useVerifyPassword,
} from '../../hooks/useUserSettings';
import type { UpdateSettingsPayload } from '../../types';
import {
  KeyRound, Lock, Unlock, User, Mail, Phone, Building2,
  Store, Eye, EyeOff, Save, RefreshCw, CheckCircle2,
  ShieldCheck, AlertCircle, MapPin, CreditCard, Sparkles, ArrowLeft,
} from 'lucide-react';

const getPasswordStrength = (password: string): { score: number; label: string; color: string } => {
  if (!password) return { score: 0, label: '', color: '' };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 1) return { score, label: 'Sangat Lemah', color: 'bg-red-500' };
  if (score === 2) return { score, label: 'Lemah', color: 'bg-orange-500' };
  if (score === 3) return { score, label: 'Sedang', color: 'bg-amber-500' };
  if (score === 4) return { score, label: 'Kuat', color: 'bg-lime-500' };
  return { score, label: 'Sangat Kuat', color: 'bg-emerald-500' };
};

const AccessCodeGuard: React.FC<{ onUnlock: () => void }> = ({ onUnlock }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const verifyMutation = useVerifyAccessCode();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    try {
      const cleanCode = code.trim().toUpperCase();
      await verifyMutation.mutateAsync(cleanCode);
      sessionStorage.setItem('settings_unlocked', '1');
      sessionStorage.setItem('settings_access_code', cleanCode);
      onUnlock();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Kode akses salah. Hubungi Super Admin untuk mendapatkan kode akses Anda.');
      setCode('');
      setShaking(true);
      setTimeout(() => setShaking(false), 600);
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className={`mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-amber-500/20 via-amber-600/15 to-rose-600/10 ring-2 ring-amber-400/30 shadow-xl ${shaking ? 'animate-[shake_0.5s_ease-in-out]' : ''}`}>
            <Lock className="h-9 w-9 text-amber-600 dark:text-amber-400" />
          </div>
          <h1 className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">Pengaturan Akun Terkunci</h1>
          <p className="mt-2 text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed max-w-sm mx-auto">
            Masukkan <strong>Kode Akses</strong> yang diberikan oleh Super Admin untuk membuka halaman pengaturan.
          </p>
        </div>
        <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/90 p-6 shadow-2xl backdrop-blur-sm dark:border-[#45141b] dark:bg-[#1a0a0d]/90">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="access-code-input" className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa] mb-1.5">Kode Akses Pengaturan</label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3 h-4 w-4 text-amber-600 dark:text-amber-400" />
                <input
                  id="access-code-input"
                  ref={inputRef}
                  type="text"
                  value={code}
                  onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(''); }}
                  placeholder="Contoh: RK-9X72BW"
                  maxLength={20}
                  className="w-full rounded-xl border border-[#ebdcc4] bg-white py-3 pl-10 pr-4 font-mono text-sm font-bold tracking-widest text-center text-[#2c1710] placeholder:font-normal placeholder:tracking-normal focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              {error && (
                <div className="mt-2 flex items-start gap-1.5 text-xs text-red-600 dark:text-red-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </div>
            <button type="submit" disabled={verifyMutation.isPending || !code.trim()} className="w-full rounded-xl bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 py-3 text-sm font-black text-white shadow-lg shadow-amber-500/25 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer">
              {verifyMutation.isPending ? (
                <span className="flex items-center justify-center gap-2"><RefreshCw className="h-4 w-4 animate-spin" />Memverifikasi...</span>
              ) : (
                <span className="flex items-center justify-center gap-2"><Unlock className="h-4 w-4" />Buka Pengaturan</span>
              )}
            </button>
          </form>
          <p className="mt-4 text-center text-[11px] text-[#7a5c48] dark:text-[#decbaa]">Tidak punya kode akses? Hubungi Super Admin platform.</p>
        </div>
      </div>
      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}15%{transform:translateX(-8px)}30%{transform:translateX(8px)}45%{transform:translateX(-6px)}60%{transform:translateX(6px)}75%{transform:translateX(-3px)}90%{transform:translateX(3px)}}`}</style>
    </div>
  );
};

const VisitorPasswordGuard: React.FC<{ onUnlock: () => void }> = ({ onUnlock }) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const verifyMutation = useVerifyPassword();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    try {
      await verifyMutation.mutateAsync(password);
      sessionStorage.setItem('settings_unlocked', '1');
      onUnlock();
    } catch (err: any) {
      setError(err?.response?.data?.error?.message || 'Kata sandi yang Anda masukkan salah. Silakan coba lagi.');
      setPassword('');
      setShaking(true);
      setTimeout(() => setShaking(false), 600);
    }
  };

  return (
    <div className="flex min-h-[70vh] items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className={`mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-[#EC5B13]/20 via-amber-500/15 to-rose-600/10 ring-2 ring-[#EC5B13]/30 shadow-xl ${shaking ? 'animate-[shake_0.5s_ease-in-out]' : ''}`}>
            <Lock className="h-9 w-9 text-[#EC5B13]" />
          </div>
          <h1 className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">Verifikasi Kata Sandi Akun</h1>
          <p className="mt-2 text-sm text-[#7a5c48] dark:text-[#decbaa] leading-relaxed max-w-sm mx-auto">
            Masukkan <strong>kata sandi (password)</strong> akun Anda untuk membuka dan mengedit profil pengunjung.
          </p>
        </div>
        <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/90 p-6 shadow-2xl backdrop-blur-sm dark:border-[#45141b] dark:bg-[#1a0a0d]/90">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="visitor-password-input" className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa] mb-1.5">
                Kata Sandi Akun
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3.5 top-3.5 h-4 w-4 text-[#EC5B13]" />
                <input
                  id="visitor-password-input"
                  ref={inputRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                  placeholder="Masukkan password akun Anda"
                  className="w-full rounded-xl border border-[#ebdcc4] bg-white py-3 pl-10 pr-11 text-sm font-semibold text-[#2c1710] placeholder:font-normal placeholder:text-neutral-400 focus:border-[#EC5B13] focus:ring-2 focus:ring-[#EC5B13]/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  className="absolute right-3.5 top-3.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 transition cursor-pointer"
                  title={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {error && (
                <div className="mt-2 flex items-start gap-1.5 text-xs text-red-600 dark:text-red-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={verifyMutation.isPending || !password.trim()}
              className="w-full rounded-xl bg-gradient-to-r from-[#EC5B13] via-[#EC5B13] to-amber-500 py-3 text-sm font-black text-white shadow-lg shadow-coral-500/25 hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
            >
              {verifyMutation.isPending ? (
                <span className="flex items-center justify-center gap-2"><RefreshCw className="h-4 w-4 animate-spin" />Memverifikasi...</span>
              ) : (
                <span className="flex items-center justify-center gap-2"><Unlock className="h-4 w-4" />Buka & Edit Profil</span>
              )}
            </button>
          </form>
          <div className="mt-4 flex items-center justify-between text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
            <span className="flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />Verifikasi keamanan akun</span>
            <Link to="/" className="font-bold text-[#EC5B13] hover:underline">Kembali ke Beranda</Link>
          </div>
        </div>
      </div>
      <style>{`@keyframes shake{0%,100%{transform:translateX(0)}15%{transform:translateX(-8px)}30%{transform:translateX(8px)}45%{transform:translateX(-6px)}60%{transform:translateX(6px)}75%{transform:translateX(-3px)}90%{transform:translateX(3px)}}`}</style>
    </div>
  );
};

import PaymentSecurityModal from '../../components/settings/PaymentSecurityModal';
import { subscriptionService, type PaymentSecurityConfigResponse } from '../../api/subscriptionService';

type SettingsTab = 'profile' | 'security' | 'payment';

const SettingsContent: React.FC<{ user: any; onLock: () => void }> = ({ user, onLock }) => {
  const { updateUser } = useAuthStore();
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');
  const [successMsg, setSuccessMsg] = useState('');
  const { data: settings, isLoading } = useUserSettings();
  const updateSettingsMutation = useUpdateUserSettings();
  const changePasswordMutation = useChangePassword();

  // Payment Security State
  const [showPaymentPinModal, setShowPaymentPinModal] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<PaymentSecurityConfigResponse | null>(null);
  const [verifiedPin, setVerifiedPin] = useState<string | null>(null);
  const [paymentForm, setPaymentForm] = useState({ bankName: '', bankAccount: '', accountHolder: '' });
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState('');

  const [profileForm, setProfileForm] = useState<UpdateSettingsPayload>({
    name: '', email: '', phone: '',
    companyName: '', companyDescription: '', companyPhone: '', companyAddress: '',
    storeName: '', storeLocation: '', storePhone: '', storeEmail: '', storeType: '', storeBankAccount: '',
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    if (settings) {
      setProfileForm({
        name: settings.name || '', email: settings.email || '', phone: settings.phone || '',
        companyName: settings.organizer?.companyName || '', companyDescription: settings.organizer?.description || '',
        companyPhone: settings.organizer?.phone || '', companyAddress: settings.organizer?.address || '',
        storeName: settings.vendor?.name || '', storeLocation: settings.vendor?.location || '',
        storePhone: settings.vendor?.phone || '', storeEmail: settings.vendor?.email || '',
        storeType: settings.vendor?.type || '', storeBankAccount: settings.vendor?.bankAccount || '',
      });
    }
  }, [settings]);

  const showSuccess = (msg: string) => { setSuccessMsg(msg); setTimeout(() => setSuccessMsg(''), 4000); };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSettingsMutation.mutateAsync(profileForm);
      if (profileForm.name || profileForm.phone) {
        updateUser({
          name: profileForm.name || undefined,
          phone: profileForm.phone || undefined,
        });
      }
      showSuccess('Profil berhasil diperbarui!');
    }
    catch (err: any) { alert(err?.response?.data?.error?.message || 'Gagal menyimpan profil'); }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault(); setPwError('');
    if (!pwForm.currentPassword.trim()) {
      setPwError('Password saat ini wajib diisi.');
      return;
    }
    if (pwForm.newPassword !== pwForm.confirmPassword) { setPwError('Password baru dan konfirmasi tidak cocok.'); return; }
    if (pwForm.newPassword.length < 6) { setPwError('Password baru minimal 6 karakter.'); return; }
    try {
      await changePasswordMutation.mutateAsync({
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
        confirmPassword: pwForm.confirmPassword,
      });
      showSuccess('Password berhasil diubah!');
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) { setPwError(err?.response?.data?.error?.message || 'Gagal mengubah password'); }
  };

  const pwStrength = getPasswordStrength(pwForm.newPassword);
  const role = user?.role;

  return (
    <div className="mx-auto max-w-3xl space-y-6 py-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500/20 to-rose-500/10 ring-1 ring-amber-400/30">
            <ShieldCheck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">Pengaturan Akun</h1>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">{role} · {user?.email}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to={role === 'ORGANIZER' ? '/organizer' : role === 'VENDOR' ? '/vendor' : role === 'SUPER_ADMIN' ? '/admin' : '/'}
            className="flex items-center gap-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3.5 py-2 text-xs font-bold text-[#5a3825] hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{role === 'ORGANIZER' ? 'Kembali ke Organizer' : role === 'VENDOR' ? 'Kembali ke Vendor' : 'Kembali ke Beranda'}</span>
          </Link>
          <button type="button" onClick={onLock} title="Kunci kembali pengaturan" className="flex items-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-50/80 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800/50 dark:bg-amber-950/40 dark:text-amber-300 transition cursor-pointer">
            <Lock className="h-3.5 w-3.5" /><span className="hidden sm:inline">Kunci</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-bold text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800/50 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />{successMsg}
        </div>
      )}

      {/* Tabs */}
      <div className="flex rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-1.5 shadow-xs dark:border-[#45141b] dark:bg-[#1a0a0d]">
        {([
          { id: 'profile' as const, label: 'Informasi Profil', icon: User },
          { id: 'security' as const, label: 'Keamanan & Password', icon: Lock },
          ...(role === 'ORGANIZER' || role === 'VENDOR' ? [{ id: 'payment' as const, label: 'Rekening Payout (Owner)', icon: CreditCard }] : []),
        ]).map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={async () => {
                setActiveTab(tab.id);
                if (tab.id === 'payment' && !verifiedPin) {
                  try {
                    const cfg = await subscriptionService.getPaymentConfig();
                    setPaymentConfig(cfg);
                    if (!cfg.hasAccess) {
                      setShowPaymentPinModal(true);
                    } else if (cfg.bankName || cfg.bankAccount) {
                      setPaymentForm({
                        bankName: cfg.bankName || '',
                        bankAccount: cfg.bankAccount || '',
                        accountHolder: cfg.accountHolder || '',
                      });
                    }
                  } catch (e) {
                    setShowPaymentPinModal(true);
                  }
                }
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all cursor-pointer ${isActive ? 'bg-gradient-to-r from-amber-600 to-amber-500 text-white shadow-md' : 'text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa] dark:hover:text-white'}`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.id === 'profile' ? 'Profil' : tab.id === 'security' ? 'Keamanan' : 'Rekening'}</span>
            </button>
          );
        })}
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-sm dark:border-[#45141b] dark:bg-[#1a0a0d]">
          <div className="border-b border-[#ebdcc4] px-6 py-4 dark:border-[#45141b]">
            <h2 className="font-black text-[#2c1710] dark:text-[#fff8eb]">Informasi Pribadi</h2>
            <p className="mt-0.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">Perbarui data profil Anda yang tersimpan di platform RamaiKan.</p>
          </div>
          {isLoading ? (
            <div className="p-8 text-center text-xs text-[#7a5c48] dark:text-[#decbaa]"><RefreshCw className="mx-auto mb-2 h-5 w-5 animate-spin" />Memuat data profil...</div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-5 p-6">
              <div>
                <p className="mb-3 text-[11px] font-black uppercase tracking-widest text-[#a88d7b]">Data Akun</p>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]"><span className="flex items-center gap-1.5"><User className="h-3.5 w-3.5" />Nama Lengkap *</span></label>
                    <input type="text" required value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]"><span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" />Alamat Email *</span></label>
                    <input type="email" required value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]"><span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" />Nomor Telepon</span></label>
                    <input type="tel" placeholder="08123456789" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                  </div>
                </div>
              </div>

              {role === 'ORGANIZER' && (
                <div>
                  <div className="mb-3 flex items-center gap-2"><Building2 className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" /><p className="text-[11px] font-black uppercase tracking-widest text-[#a88d7b]">Data Perusahaan / Organizer</p></div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nama Perusahaan</label>
                      <input type="text" placeholder="PT. Contoh Organizer" value={profileForm.companyName} onChange={(e) => setProfileForm({ ...profileForm, companyName: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">No. Telepon Perusahaan</label>
                      <input type="tel" value={profileForm.companyPhone} onChange={(e) => setProfileForm({ ...profileForm, companyPhone: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]"><span className="flex items-center gap-1.5"><MapPin className="h-3 w-3" />Alamat Perusahaan</span></label>
                      <input type="text" value={profileForm.companyAddress} onChange={(e) => setProfileForm({ ...profileForm, companyAddress: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Deskripsi Perusahaan</label>
                      <textarea rows={3} placeholder="Deskripsi singkat perusahaan..." value={profileForm.companyDescription} onChange={(e) => setProfileForm({ ...profileForm, companyDescription: e.target.value })} className="mt-1.5 w-full resize-none rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                  </div>
                </div>
              )}

              {role === 'VENDOR' && (
                <div>
                  <div className="mb-3 flex items-center gap-2"><Store className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" /><p className="text-[11px] font-black uppercase tracking-widest text-[#a88d7b]">Data Toko / Booth Vendor</p></div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nama Toko / Booth</label>
                      <input type="text" value={profileForm.storeName} onChange={(e) => setProfileForm({ ...profileForm, storeName: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]"><span className="flex items-center gap-1.5"><MapPin className="h-3 w-3" />Lokasi Booth</span></label>
                      <input type="text" value={profileForm.storeLocation} onChange={(e) => setProfileForm({ ...profileForm, storeLocation: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Telepon Toko</label>
                      <input type="tel" value={profileForm.storePhone} onChange={(e) => setProfileForm({ ...profileForm, storePhone: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Email Toko</label>
                      <input type="email" value={profileForm.storeEmail} onChange={(e) => setProfileForm({ ...profileForm, storeEmail: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Jenis Toko</label>
                      <select value={profileForm.storeType} onChange={(e) => setProfileForm({ ...profileForm, storeType: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white">
                        <option value="">Pilih Jenis</option>
                        <option value="FOOD">Makanan & Minuman</option>
                        <option value="MERCHANDISE">Merchandise</option>
                        <option value="SOUVENIR">Souvenir</option>
                        <option value="OTHER">Lainnya</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]"><span className="flex items-center gap-1.5"><CreditCard className="h-3 w-3" />No. Rekening Bank</span></label>
                      <input type="text" placeholder="BCA 1234567890 a.n. Nama" value={profileForm.storeBankAccount} onChange={(e) => setProfileForm({ ...profileForm, storeBankAccount: e.target.value })} className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end border-t border-[#ebdcc4] pt-4 dark:border-[#45141b]">
                <button type="submit" disabled={updateSettingsMutation.isPending} className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer">
                  {updateSettingsMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {updateSettingsMutation.isPending ? 'Menyimpan...' : 'Simpan Profil'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-sm dark:border-[#45141b] dark:bg-[#1a0a0d]">
          <div className="border-b border-[#ebdcc4] px-6 py-4 dark:border-[#45141b]">
            <h2 className="font-black text-[#2c1710] dark:text-[#fff8eb]">Keamanan & Ganti Password</h2>
            <p className="mt-0.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">Ubah password akun Anda. Password lama diperlukan untuk verifikasi.</p>
          </div>
          <form onSubmit={handleChangePassword} className="space-y-4 p-6">
            <div>
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Password Saat Ini *</label>
              <div className="relative mt-1.5">
                <input type={showCurrentPw ? 'text' : 'password'} required placeholder="Masukkan password lama Anda" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 pr-10 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                <button type="button" onClick={() => setShowCurrentPw(!showCurrentPw)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#7a5c48] cursor-pointer">{showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Password Baru *</label>
              <div className="relative mt-1.5">
                <input type={showNewPw ? 'text' : 'password'} required minLength={6} placeholder="Minimal 6 karakter" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 pr-10 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white" />
                <button type="button" onClick={() => setShowNewPw(!showNewPw)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#7a5c48] cursor-pointer">{showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
              {pwForm.newPassword && (
                <div className="mt-2 space-y-1">
                  <div className="flex gap-1">{[1,2,3,4,5].map((i) => (<div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${i <= pwStrength.score ? pwStrength.color : 'bg-[#ebdcc4] dark:bg-[#45141b]'}`} />))}</div>
                  <p className={`text-[10px] font-bold text-${pwStrength.color.replace('bg-','')}`}>{pwStrength.label}</p>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Konfirmasi Password Baru *</label>
              <div className="relative mt-1.5">
                <input type={showConfirmPw ? 'text' : 'password'} required minLength={6} placeholder="Ulangi password baru" value={pwForm.confirmPassword} onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })} className={`w-full rounded-xl border p-2.5 pr-10 text-sm focus:ring-2 focus:outline-none dark:bg-[#200c10] dark:text-white ${pwForm.confirmPassword && pwForm.confirmPassword !== pwForm.newPassword ? 'border-red-400 bg-red-50 text-[#2c1710] focus:border-red-500 focus:ring-red-500/20' : 'border-[#ebdcc4] bg-white text-[#2c1710] focus:border-amber-500 focus:ring-amber-500/20 dark:border-[#45141b]'}`} />
                <button type="button" onClick={() => setShowConfirmPw(!showConfirmPw)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#7a5c48] cursor-pointer">{showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
              </div>
              {pwForm.confirmPassword && pwForm.confirmPassword !== pwForm.newPassword && <p className="mt-1 text-[11px] font-bold text-red-500">Password tidak cocok.</p>}
            </div>
            {pwError && (
              <div className="flex items-start gap-1.5 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" /><span>{pwError}</span>
              </div>
            )}
            <div className="rounded-2xl border border-amber-200/60 bg-amber-50/60 px-4 py-3 dark:border-amber-900/40 dark:bg-amber-950/20">
              <p className="text-[11px] font-bold text-amber-800 dark:text-amber-300 mb-1.5 flex items-center gap-1"><Sparkles className="h-3 w-3" />Tips Password Kuat:</p>
              <ul className="space-y-0.5 text-[11px] text-amber-700 dark:text-amber-400 list-disc list-inside">
                <li>Gunakan minimal 12 karakter</li>
                <li>Kombinasikan huruf besar, angka, dan simbol</li>
                <li>Jangan gunakan tanggal lahir atau nama</li>
              </ul>
            </div>
            <div className="flex justify-end border-t border-[#ebdcc4] pt-4 dark:border-[#45141b]">
              <button type="submit" disabled={changePasswordMutation.isPending || !pwForm.currentPassword || !pwForm.newPassword || pwForm.newPassword !== pwForm.confirmPassword} className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer">
                {changePasswordMutation.isPending ? <RefreshCw className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                {changePasswordMutation.isPending ? 'Menyimpan...' : 'Ubah Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Payment Security / Bank Payout Tab (Owner-Only) */}
      {activeTab === 'payment' && (
        <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-sm dark:border-[#45141b] dark:bg-[#1a0a0d]">
          <div className="border-b border-[#ebdcc4] px-6 py-4 dark:border-[#45141b] flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-black text-[#2c1710] dark:text-[#fff8eb]">Rekening Pencairan & Payout</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-red-500/10 text-red-600 border border-red-500/20">
                  🔒 Owner Only
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Konfigurasi rekening bank resmi untuk pencairan hasil penjualan tiket (Organizer) atau bagi hasil stan (Vendor).
              </p>
            </div>
            {verifiedPin && (
              <button
                type="button"
                onClick={() => {
                  setVerifiedPin(null);
                  setShowPaymentPinModal(true);
                }}
                className="px-3 py-1.5 rounded-xl border border-stone-300 dark:border-white/10 text-xs font-bold text-stone-600 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-white/5"
              >
                Kunci Ulang
              </button>
            )}
          </div>

          {!verifiedPin ? (
            <div className="p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-amber-500/10 text-amber-600 mx-auto flex items-center justify-center">
                <Lock className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-black text-base text-stone-900 dark:text-white">Pengaturan Rekening Terkunci</h3>
                <p className="text-xs text-stone-500 dark:text-slate-400 max-w-sm mx-auto mt-1">
                  Masukkan 6 digit Kode Keamanan Pembayaran akun Anda untuk melihat atau mengubah nomor rekening bank pencairan dana.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentPinModal(true)}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#EC5B13] to-[#DC2626] text-white text-xs font-bold shadow-lg shadow-orange-600/30 hover:brightness-110 active:scale-95 transition-all"
              >
                Buka dengan PIN 6-Digit
              </button>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setPaymentError('');
                setIsSavingPayment(true);
                try {
                  await subscriptionService.updatePaymentConfig({
                    code: verifiedPin,
                    bankName: paymentForm.bankName,
                    bankAccount: paymentForm.bankAccount,
                    accountHolder: paymentForm.accountHolder,
                  });
                  showSuccess('Konfigurasi rekening bank berhasil disimpan!');
                } catch (err: any) {
                  setPaymentError(err?.response?.data?.error?.message || 'Gagal memperbarui rekening bank');
                } finally {
                  setIsSavingPayment(false);
                }
              }}
              className="space-y-4 p-6"
            >
              {paymentError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{paymentError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nama Bank *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: BCA / Mandiri / BRI / BNI"
                    value={paymentForm.bankName}
                    onChange={(e) => setPaymentForm({ ...paymentForm, bankName: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nomor Rekening *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 1234567890"
                    value={paymentForm.bankAccount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, bankAccount: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nama Pemilik Rekening (Sesuai Buku Tabungan) *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: PT Kreasi Ramai Nusantara"
                    value={paymentForm.accountHolder}
                    onChange={(e) => setPaymentForm({ ...paymentForm, accountHolder: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-sm text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end border-t border-[#ebdcc4] pt-4 dark:border-[#45141b]">
                <button
                  type="submit"
                  disabled={isSavingPayment || !paymentForm.bankName || !paymentForm.bankAccount}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-2.5 text-sm font-bold text-white shadow-md hover:brightness-105 active:scale-[0.98] disabled:opacity-50 transition-all cursor-pointer"
                >
                  {isSavingPayment ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {isSavingPayment ? 'Menyimpan...' : 'Simpan Rekening Bank'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Payment Security PIN Modal */}
      <PaymentSecurityModal
        isOpen={showPaymentPinModal}
        onClose={() => setShowPaymentPinModal(false)}
        isConfigured={paymentConfig?.isConfigured ?? false}
        onSuccess={(pin) => {
          setVerifiedPin(pin);
          if (paymentConfig?.bankName) {
            setPaymentForm({
              bankName: paymentConfig.bankName,
              bankAccount: paymentConfig.bankAccount || '',
              accountHolder: paymentConfig.accountHolder || '',
            });
          }
        }}
      />
    </div>
  );
};

const SettingsPage: React.FC = () => {
  const { user } = useAuthStore();
  const [isUnlocked, setIsUnlocked] = useState(() => sessionStorage.getItem('settings_unlocked') === '1');
  const handleUnlock = () => setIsUnlocked(true);
  const handleLock = () => {
    sessionStorage.removeItem('settings_unlocked');
    sessionStorage.removeItem('settings_access_code');
    setIsUnlocked(false);
  };

  if (!isUnlocked) {
    if (user?.role === 'VISITOR') {
      return <VisitorPasswordGuard onUnlock={handleUnlock} />;
    }
    return <AccessCodeGuard onUnlock={handleUnlock} />;
  }
  return <SettingsContent user={user} onLock={handleLock} />;
};

export default SettingsPage;
