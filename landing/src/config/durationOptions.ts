export interface DurationOption {
  id: '1m' | '3m' | '6m' | '12m';
  months: number;
  label: string;
  badge: string;
  discountRate: number; // e.g. 0.05 for 5%
  isRecommended?: boolean;
  savingsNote: string;
}

export const DURATION_OPTIONS: DurationOption[] = [
  {
    id: '1m',
    months: 1,
    label: '1 Bulan',
    badge: 'Fleksibel',
    discountRate: 0,
    isRecommended: false,
    savingsNote: 'Cocok untuk satu kali penyelenggaraan event',
  },
  {
    id: '3m',
    months: 3,
    label: '3 Bulan',
    badge: 'Hemat 5%',
    discountRate: 0.05,
    isRecommended: false,
    savingsNote: 'Hemat 5% untuk event musiman / triwulanan',
  },
  {
    id: '6m',
    months: 6,
    label: '6 Bulan',
    badge: 'Paling Populer • Hemat 15%',
    discountRate: 0.15,
    isRecommended: true,
    savingsNote: 'Hemat 15% untuk rangkaian acara semester',
  },
  {
    id: '12m',
    months: 12,
    label: '12 Bulan',
    badge: 'Maksimal Penghematan • Hemat 30%',
    discountRate: 0.30,
    isRecommended: false,
    savingsNote: 'Hemat 30% untuk operasional tahunan penuh',
  },
];

export function calculatePrice(monthlyPrice: number, duration: DurationOption) {
  const normalTotal = monthlyPrice * duration.months;
  const discountAmount = Math.round(normalTotal * duration.discountRate);
  const finalTotal = normalTotal - discountAmount;
  const effectiveMonthlyPrice = Math.round(finalTotal / duration.months);

  return {
    normalTotal,
    discountAmount,
    finalTotal,
    effectiveMonthlyPrice,
    discountPercentage: Math.round(duration.discountRate * 100),
  };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
