import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useCreateOrder, useInitiatePayment, useHoldDetails } from '../../hooks/useTicketing';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatCurrency, loadMidtransSnapScript, openMidtransSnap } from '../../utils';
import {
  Clock, ShieldCheck, CreditCard, Building2, Smartphone,
  AlertCircle, ArrowLeft, Loader2, CheckCircle2, Ticket, Zap
} from 'lucide-react';
import type { Order, PaymentMethod } from '../../types';
import { WarQueueWaitingRoom } from '../../components/visitor/WarQueueWaitingRoom';
import { warQueueService, type WarQueueStatus } from '../../api/warQueueService';
import { ticketingService } from '../../api/ticketingService';

export const CheckoutPage = () => {
  const { holdId = '' } = useParams<{ holdId: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const isNonVisitor = !!(user && user.role !== 'VISITOR');

  const { data: holdDetails } = useHoldDetails(holdId);

  const [order, setOrder] = useState<Order | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('VIRTUAL_ACCOUNT');
  const [timeLeft, setTimeLeft] = useState<number>(600); // 10 minutes default countdown

  // War Ticket Concurrency Queue States
  const [waitingQueue, setWaitingQueue] = useState<WarQueueStatus | null>(null);
  const [isInQueueWaitingRoom, setIsInQueueWaitingRoom] = useState<boolean>(false);
  const [isQueueLoading, setIsQueueLoading] = useState<boolean>(false);
  const [hasActivePaymentSession, setHasActivePaymentSession] = useState<boolean>(false);
  const [paymentTimeLeft, setPaymentTimeLeft] = useState<number>(180); // Strict 3 minutes (180s)

  // War Tiket Attendee Form State (KTP, NIK, Email, Phone, Emergency)
  const [holderName, setHolderName] = useState(user?.name || '');
  const [holderNik, setHolderNik] = useState('');
  const [holderPhone, setHolderPhone] = useState(user?.phone || '');
  const [holderEmail, setHolderEmail] = useState(user?.email || '');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [nikError, setNikError] = useState('');
  const [emailError, setEmailError] = useState('');

  const handleUseMyData = () => {
    if (user) {
      setHolderName(user.name || '');
      setHolderPhone(user.phone || '');
      setHolderEmail(user.email || '');
    }
  };

  const createOrderMutation = useCreateOrder();
  const initiatePaymentMutation = useInitiatePayment();

  // Countdown timer effect
  useEffect(() => {
    if (holdDetails?.expiresAt) {
      const expiresMs = new Date(holdDetails.expiresAt).getTime();
      const nowMs = Date.now();
      const diffSec = Math.max(0, Math.floor((expiresMs - nowMs) / 1000));
      setTimeLeft(diffSec);
    }
  }, [holdDetails?.expiresAt]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Strict 3-Minute (180s) War Ticket Payment Timer
  useEffect(() => {
    if (!hasActivePaymentSession) return;
    const timer = setInterval(() => {
      setPaymentTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [hasActivePaymentSession]);

  const formatCountdown = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const executeCreateOrder = () => {
    const cleanNik = holderNik.trim().replace(/\D/g, '');
    const idempotencyKey = `ord_${holdId}_${Date.now()}`;
    createOrderMutation.mutate(
      {
        payload: {
          holdId,
          paymentMethod: selectedMethod,
          attendees: [
            {
              holderName: holderName.trim(),
              holderNik: cleanNik,
              holderPhone: holderPhone.trim() || undefined,
              holderEmail: holderEmail.trim(),
              emergencyContact: emergencyContact.trim() || undefined,
            },
          ],
        },
        idempotencyKey,
      },
      {
        onSuccess: (newOrder) => {
          setOrder(newOrder);
        },
      }
    );
  };

  // Step 1: Validate details then enter War Concurrency Queue before payment
  const handleCreateOrder = async () => {
    if (!holdId) return;

    if (!holderName.trim()) {
      alert('Nama lengkap penonton sesuai KTP wajib diisi!');
      return;
    }

    const cleanNik = holderNik.trim().replace(/\D/g, '');
    if (cleanNik.length !== 16) {
      setNikError('NIK penonton wajib 16 digit sesuai KTP.');
      return;
    }
    setNikError('');

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!holderEmail.trim() || !emailRegex.test(holderEmail.trim())) {
      setEmailError('Alamat email penonton valid wajib diisi untuk pengiriman detail & e-ticket.');
      return;
    }
    setEmailError('');

    // Check War Concurrency Queue
    setIsQueueLoading(true);
    try {
      const qRes = await warQueueService.enterQueue(holdId, Date.now());
      setIsQueueLoading(false);

      if (qRes.status === 'WAITING') {
        setWaitingQueue(qRes);
        setIsInQueueWaitingRoom(true);
        return;
      }

      // If immediately ACTIVE
      setHasActivePaymentSession(true);
      setPaymentTimeLeft(qRes.remainingSeconds || 180);
      executeCreateOrder();
    } catch {
      setIsQueueLoading(false);
      setHasActivePaymentSession(true);
      executeCreateOrder();
    }
  };

  // Preload Midtrans Snap SDK script
  useEffect(() => {
    loadMidtransSnapScript();
  }, []);

  // Step 2: Initiate Payment
  const handleInitiatePayment = () => {
    if (!order) return;

    const idempotencyKey = `pay_${order.id}_${Date.now()}`;
    initiatePaymentMutation.mutate(
      {
        payload: {
          orderId: order.id,
          paymentMethod: selectedMethod,
        },
        idempotencyKey,
      },
      {
        onSuccess: async (payment) => {
          // Free queue slot
          warQueueService.completeQueue(holdId, order.id).catch(() => {});

          // Manual Simulation Handling (Direct Settlement without Midtrans)
          if (selectedMethod === 'MANUAL_SIMULATION' || payment.paymentMethod === 'MANUAL_SIMULATION') {
            try {
              if (payment.status !== 'SETTLED') {
                await ticketingService.simulateManualPayment(payment.id);
              }
            } catch (simErr) {
              console.warn('Simulasi pembayaran manual note:', simErr);
            }
            navigate(`/tickets?order_id=${order.id}&payment_simulation=success`);
            return;
          }

          if (payment.snapToken) {
            // Open Midtrans Snap UI popup
            await openMidtransSnap(payment.snapToken, {
              onSuccess: async () => {
                try {
                  await ticketingService.syncPaymentStatus(payment.id);
                } catch (e) {
                  console.warn('Auto-sync on success:', e);
                }
                navigate(`/payment/${payment.id}`);
              },
              onPending: () => {
                navigate(`/payment/${payment.id}`);
              },
              onError: () => {
                navigate(`/payment/${payment.id}`);
              },
              onClose: () => {
                navigate(`/payment/${payment.id}`);
              },
            });
          } else {
            navigate(`/payment/${payment.id}`);
          }
        },
      }
    );
  };

  // Render Waiting Room when user is queued
  if (isInQueueWaitingRoom) {
    return (
      <WarQueueWaitingRoom
        holdId={holdId}
        initialQueue={waitingQueue}
        onPromotedToActive={(activeQueue) => {
          setIsInQueueWaitingRoom(false);
          setHasActivePaymentSession(true);
          setPaymentTimeLeft(activeQueue.remainingSeconds || 180);
          executeCreateOrder();
        }}
        onCancel={() => {
          setIsInQueueWaitingRoom(false);
          navigate('/events');
        }}
      />
    );
  }

  // 3-Minute Payment Timer Expired
  if (hasActivePaymentSession && paymentTimeLeft <= 0) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <Clock className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-[#2c1710] dark:text-[#fff8eb]">Waktu Pembayaran Habis (3 Menit)</h2>
        <p className="max-w-md text-sm text-[#7a5c48] dark:text-[#decbaa]">
          Batas waktu pembayaran 3 menit untuk sesi transaksi Anda telah berakhir. Antrean pembayaran telah dialihkan ke pembeli berikutnya.
        </p>
        <Link to="/events" className="rounded-xl bg-gradient-to-r from-red-600 to-amber-600 px-5 py-2.5 text-xs font-bold text-white shadow-md">
          ← Kembali ke Jelajah Acara
        </Link>
      </div>
    );
  }

  if (timeLeft <= 0) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400">
          <Clock className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-[#2c1710] dark:text-[#fff8eb]">Waktu Hold Kursi Habis</h2>
        <p className="max-w-md text-sm text-[#7a5c48] dark:text-[#decbaa]">
          Batas waktu penahanan kursi Anda telah berakhir. Kursi telah dikembalikan ke ketersediaan umum.
        </p>
        <Link to="/events" className="text-sm font-semibold text-red-600 hover:underline dark:text-amber-400">
          ← Pilih event & kursi kembali
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Header & Back */}
      <div className="flex items-center justify-between">
        <Link to="/events" className="inline-flex items-center space-x-1.5 text-sm font-medium text-red-600 hover:underline dark:text-amber-400">
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Events</span>
        </Link>
        <div className="flex items-center space-x-2 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 text-xs font-bold text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
          <Clock className="h-3.5 w-3.5 text-red-500" />
          <span>Sisa Waktu Hold: {formatCountdown(timeLeft)}</span>
        </div>
      </div>

      <div>
        <h1 className="text-2xl font-extrabold text-[#2c1710] dark:text-[#fff8eb] sm:text-3xl">Checkout & Pembayaran</h1>
        <p className="mt-1 text-sm text-[#7a5c48] dark:text-[#decbaa]">
          {!order ? 'Konfirmasi pemesanan kursi Anda.' : 'Pilih metode pembayaran untuk menyelesaikan transaksi.'}
        </p>
      </div>

      {/* Step 1: Hold Info & Create Order */}
      {!order ? (
        <div className="glass-card rounded-3xl p-6 shadow-xs border border-[#ebdcc4] dark:border-[#45141b] space-y-6">
          <div className="flex items-center justify-between border-b border-[#f0e4cf] pb-4 dark:border-[#381015]/80">
            <div className="flex items-center space-x-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
                <Ticket className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#2c1710] dark:text-[#fff8eb]">ID Reservation Hold</h3>
                <p className="text-xs font-mono text-[#7a5c48] dark:text-[#decbaa]">{holdId}</p>
              </div>
            </div>
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              ACTIVE HOLD
            </span>
          </div>

          <div className="rounded-2xl bg-[#f7edd9]/70 p-4 dark:bg-[#200c10]/60 space-y-3 text-sm border border-[#ebdcc4]/60 dark:border-[#45141b]/60">
            {holdDetails ? (
              <>
                <div className="flex justify-between items-start text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Event</span>
                  <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] text-right max-w-[60%]">{holdDetails.eventTitle}</span>
                </div>
                <div className="flex justify-between text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Kategori Tiket</span>
                  <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{holdDetails.categoryName}</span>
                </div>
                <div className="flex justify-between text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Jumlah & Kursi</span>
                  <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">
                    {holdDetails.seatCount} Tiket {holdDetails.seatNumbers?.length ? `(${holdDetails.seatNumbers.join(', ')})` : ''}
                  </span>
                </div>
                <div className="flex justify-between text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Harga Satuan</span>
                  <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{formatCurrency(holdDetails.pricePerSeat)}</span>
                </div>
                <div className="border-t border-[#ebdcc4] pt-2.5 dark:border-[#45141b] flex justify-between text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Subtotal Tiket</span>
                  <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{formatCurrency(holdDetails.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#7a5c48] dark:text-[#decbaa]">
                  <span className="flex items-center gap-1.5">
                    <span>Biaya Penanganan (5%)</span>
                    <span className="text-[10px] rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-700 dark:text-amber-400 font-bold">Platform</span>
                  </span>
                  <span className="font-semibold text-red-600 dark:text-amber-400">+{formatCurrency(holdDetails.taxAmount)}</span>
                </div>
                <div className="border-t border-[#ebdcc4] pt-2.5 dark:border-[#45141b] flex justify-between items-baseline text-base font-extrabold text-[#2c1710] dark:text-[#fff8eb]">
                  <span>Total Pembayaran</span>
                  <span className="text-xl font-black text-red-600 dark:text-amber-400">{formatCurrency(holdDetails.totalAmount)}</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Status Penahanan</span>
                  <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">Telah Terkunci (Redis Lock)</span>
                </div>
                <div className="flex justify-between text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Biaya Penanganan</span>
                  <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">5% Platform Fee</span>
                </div>
              </>
            )}
          </div>

          {/* Identitas Penonton War Tiket (KTP & NIK) */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-3 dark:border-amber-500/20">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                  <span>🎟️ Data Identitas Penonton (Wajib KTP)</span>
                </h4>
                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                  Sesuai ketentuan war tiket konser: Data penonton dicetak di e-voucher dan boleh berbeda dari nama pemilik akun login.
                </p>
              </div>
              <button
                type="button"
                onClick={handleUseMyData}
                className="text-[11px] font-bold text-red-600 hover:underline dark:text-amber-400 cursor-pointer"
              >
                Gunakan Data Saya
              </button>
            </div>

            <div className="space-y-2.5 pt-1">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Nama Lengkap Penonton (Sesuai KTP) *
                </label>
                <input
                  type="text"
                  value={holderName}
                  onChange={(e) => setHolderName(e.target.value)}
                  placeholder="Contoh: Putri Maulidia Yusuf"
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Nomor Induk Kependudukan (NIK - 16 Digit) *
                </label>
                <input
                  type="text"
                  maxLength={16}
                  value={holderNik}
                  onChange={(e) => {
                    setHolderNik(e.target.value.replace(/\D/g, ''));
                    setNikError('');
                  }}
                  placeholder="Contoh: 3171025501980001"
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs font-mono text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                {nikError && (
                  <p className="text-[11px] text-red-500 mt-1">{nikError}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                    Alamat Email Penerima Tiket *
                  </label>
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    📧 E-Ticket Dikirim ke Email Ini
                  </span>
                </div>
                <input
                  type="email"
                  value={holderEmail}
                  onChange={(e) => {
                    setHolderEmail(e.target.value);
                    setEmailError('');
                  }}
                  placeholder="Contoh: putri@example.com"
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                {emailError ? (
                  <p className="text-[11px] text-red-500 mt-1">{emailError}</p>
                ) : (
                  <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
                    Setelah pembayaran berhasil diselesaikan, barcode & detail lengkap e-ticket akan otomatis dikirim ke email ini.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                    Nomor WhatsApp Penonton
                  </label>
                  <input
                    type="tel"
                    value={holderPhone}
                    onChange={(e) => setHolderPhone(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                    Kontak Darurat (Opsional)
                  </label>
                  <input
                    type="tel"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Contoh: 081987654321 (Kerabat)"
                    className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
              </div>
            </div>
          </div>

          {isNonVisitor && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300">
              ⚠️ Pembelian tiket hanya diperuntukkan bagi akun <strong>Pengunjung (VISITOR)</strong>. Anda saat ini login sebagai <strong>{user?.role}</strong>.
            </div>
          )}

          {createOrderMutation.isError && (
            <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{(createOrderMutation.error as Error)?.message || 'Gagal membuat order. Silakan coba lagi.'}</span>
            </div>
          )}

          <button
            onClick={handleCreateOrder}
            disabled={createOrderMutation.isPending || isQueueLoading || isNonVisitor}
            className="flex w-full items-center justify-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3.5 px-4 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-50 shadow-md shadow-red-500/25 cursor-pointer"
          >
            {isQueueLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memeriksa Antrean War Tiket (Fair Concurrency)...</span>
              </>
            ) : createOrderMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Membuat Pesanan...</span>
              </>
            ) : isNonVisitor ? (
              <span>Hanya untuk Akun Visitor</span>
            ) : (
              <span>Lanjut ke Pembayaran War Tiket →</span>
            )}
          </button>
        </div>
      ) : (
        /* Step 2: Order Created & Payment Method Selector */
        <div className="space-y-6">
          {/* Strict 3-Minute Payment Timer Banner */}
          <div className="p-4 rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white shadow-xl shadow-red-600/20 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-5 h-5 animate-pulse" />
                <span className="font-black text-xs sm:text-sm uppercase tracking-wider">
                  Sesi Pembayaran War Tiket Aktif (Batas 3 Menit)
                </span>
              </div>
              <div className="font-mono text-base font-black px-3.5 py-1 rounded-xl bg-black/40 border border-white/20">
                {formatCountdown(paymentTimeLeft)}
              </div>
            </div>
            <div className="w-full bg-black/25 rounded-full h-2 overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 ${
                  paymentTimeLeft <= 60 ? 'bg-red-300 animate-pulse' : 'bg-amber-300'
                }`}
                style={{ width: `${Math.min(100, (paymentTimeLeft / 180) * 100)}%` }}
              />
            </div>
            <p className="text-[11px] text-white/90">
              Selesaikan pembayaran Anda dalam <b>{formatCountdown(paymentTimeLeft)}</b> sebelum sesi kedaluwarsa dan dialihkan ke antrean berikutnya.
            </p>
          </div>

          {/* Order Summary Card */}
          <div className="rounded-3xl border border-amber-300 bg-amber-50/70 p-6 dark:border-amber-900/50 dark:bg-[#200c10]/40 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-amber-900 dark:text-amber-300">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <h3 className="font-bold">Pesanan Berhasil Dibuat</h3>
              </div>
              <span className="font-mono text-xs font-semibold text-[#7a5c48] dark:text-[#decbaa]">Order ID: {order.id.slice(0, 8)}...</span>
            </div>

            <div className="flex justify-between items-center text-sm text-[#5a3825] dark:text-[#decbaa]">
              <span>Jumlah Tiket Dipesan</span>
              <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                {order.items?.length || 1} Tiket
              </span>
            </div>

            {holderEmail && (
              <div className="flex items-center justify-between text-xs rounded-xl bg-emerald-500/10 p-2.5 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                <span className="font-semibold">📧 Email Pengiriman Tiket:</span>
                <span className="font-mono font-bold truncate">{holderEmail}</span>
              </div>
            )}

            {holdDetails && (
              <>
                <div className="flex justify-between items-center text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Subtotal Tiket</span>
                  <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{formatCurrency(holdDetails.subtotal)}</span>
                </div>
                <div className="flex justify-between items-center text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  <span>Biaya Penanganan Platform (5%)</span>
                  <span className="font-semibold text-red-600 dark:text-amber-400">+{formatCurrency(holdDetails.taxAmount)}</span>
                </div>
              </>
            )}

            <div className="flex justify-between items-baseline border-t border-amber-200/60 pt-3 dark:border-amber-900/40">
              <span className="text-sm font-medium text-[#5a3825] dark:text-[#decbaa]">Total Pembayaran</span>
              <span className="text-2xl font-black text-red-600 dark:text-amber-400">
                {formatCurrency(order.totalAmount)}
              </span>
            </div>
          </div>

          {/* Payment Methods */}
          <div className="glass-card rounded-3xl p-6 shadow-xs border border-[#ebdcc4] dark:border-[#45141b] space-y-4">
            <h3 className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Pilih Metode Pembayaran</h3>

            {order.totalAmount <= 0 ? (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center space-x-3">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                <div>
                  <p className="font-black text-sm">Tiket Bebas Biaya (Gratis / Rp 0)</p>
                  <p className="font-normal text-[11px] mt-0.5 text-emerald-700 dark:text-emerald-300">
                    Acara ini tidak memungut biaya masuk. Langsung konfirmasi reservasi Anda di bawah untuk menerbitkan e-ticket resmi dan mengirimkannya ke email Anda.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {/* Manual Simulation Option (Bypasses Midtrans) */}
                <button
                  type="button"
                  onClick={() => setSelectedMethod('MANUAL_SIMULATION')}
                  className={`col-span-full flex items-center justify-between rounded-2xl border p-4 text-left transition-all ${
                    selectedMethod === 'MANUAL_SIMULATION'
                      ? 'border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-300 dark:border-emerald-500 dark:bg-emerald-950/40'
                      : 'border-[#ebdcc4] bg-[#fffdfa] hover:border-emerald-300 dark:border-[#45141b] dark:bg-[#200c10]/60'
                  }`}
                >
                  <div className="flex items-center space-x-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                      <Zap className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-black text-[#2c1710] dark:text-[#fff8eb]">
                          ⚡ Pembayaran Manual / Simulasi Lunas
                        </p>
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white tracking-wider">
                          Tanpa Midtrans
                        </span>
                      </div>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Simulasi pembayaran manual instan langsung terbit tiket resmi dan kirim ke email (bebas gateway).
                      </p>
                    </div>
                  </div>
                  <CheckCircle2
                    className={`h-5 w-5 shrink-0 ${
                      selectedMethod === 'MANUAL_SIMULATION'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-neutral-300 dark:text-neutral-700'
                    }`}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod('VIRTUAL_ACCOUNT')}
                  className={`flex items-center space-x-3 rounded-2xl border p-4 text-left transition-all ${
                    selectedMethod === 'VIRTUAL_ACCOUNT'
                      ? 'border-red-500 bg-red-50/60 ring-2 ring-red-200 dark:border-red-500 dark:bg-red-950/40'
                      : 'border-[#ebdcc4] bg-[#fffdfa] hover:border-red-300 dark:border-[#45141b] dark:bg-[#200c10]/60'
                  }`}
                >
                  <Building2 className="h-6 w-6 text-red-600 dark:text-amber-400" />
                  <div>
                    <p className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb]">Virtual Account (VA)</p>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">BCA, Mandiri, BNI, BRI</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod('QRIS')}
                  className={`flex items-center space-x-3 rounded-2xl border p-4 text-left transition-all ${
                    selectedMethod === 'QRIS'
                      ? 'border-red-500 bg-red-50/60 ring-2 ring-red-200 dark:border-red-500 dark:bg-red-950/40'
                      : 'border-[#ebdcc4] bg-[#fffdfa] hover:border-red-300 dark:border-[#45141b] dark:bg-[#200c10]/60'
                  }`}
                >
                  <Smartphone className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb]">QRIS Instant</p>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">GoPay, OVO, Dana, ShopeePay</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMethod('CREDIT_CARD')}
                  className={`flex items-center space-x-3 rounded-2xl border p-4 text-left transition-all ${
                    selectedMethod === 'CREDIT_CARD'
                      ? 'border-red-500 bg-red-50/60 ring-2 ring-red-200 dark:border-red-500 dark:bg-red-950/40'
                      : 'border-[#ebdcc4] bg-[#fffdfa] hover:border-red-300 dark:border-[#45141b] dark:bg-[#200c10]/60'
                  }`}
                >
                  <CreditCard className="h-6 w-6 text-rose-600 dark:text-rose-400" />
                  <div>
                    <p className="text-sm font-bold text-[#2c1710] dark:text-[#fff8eb]">Kartu Kredit / Debit</p>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Visa, MasterCard, JCB</p>
                  </div>
                </button>
              </div>
            )}

            {initiatePaymentMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(initiatePaymentMutation.error as Error)?.message || 'Gagal menginisiasi pembayaran.'}</span>
              </div>
            )}

            <button
              onClick={handleInitiatePayment}
              disabled={initiatePaymentMutation.isPending}
              className={`flex w-full items-center justify-center space-x-2 rounded-2xl py-3.5 px-4 text-sm font-bold text-white transition-opacity hover:opacity-95 disabled:opacity-50 shadow-md cursor-pointer ${
                selectedMethod === 'MANUAL_SIMULATION'
                  ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 shadow-emerald-500/25'
                  : 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 shadow-red-500/25'
              }`}
            >
              {initiatePaymentMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memproses Reservasi...</span>
                </>
              ) : order.totalAmount <= 0 ? (
                <span>Konfirmasi Tiket Gratis (Rp 0) →</span>
              ) : selectedMethod === 'MANUAL_SIMULATION' ? (
                <span className="flex items-center gap-2">
                  <Zap className="h-4 w-4 fill-current" />
                  <span>⚡ Konfirmasi Bayar Manual (Simulasi Lunas) →</span>
                </span>
              ) : (
                <span>Bayar Sekarang ({selectedMethod}) →</span>
              )}
            </button>

            <div className="flex items-center justify-center space-x-2 text-xs text-[#7a5c48] dark:text-[#decbaa] pt-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Transaksional aman dengan proteksi sistem RamaiKan</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CheckoutPage;
