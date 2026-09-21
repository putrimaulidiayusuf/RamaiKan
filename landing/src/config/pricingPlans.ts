export type AccountType = 'organizer' | 'vendor';

export interface PricingPlan {
  id: string;
  accountType: AccountType;
  name: string;
  tagline: string;
  monthlyBasePrice: number;
  badge?: string;
  isPopular?: boolean;
  highlightColor: string;
  features: {
    category: string;
    items: string[];
  }[];
  summaryFeatures: string[];
  capacityLabel: string;
  suitableFor: string;
}

export const ORGANIZER_PLANS: PricingPlan[] = [
  {
    id: 'jelata',
    accountType: 'organizer',
    name: 'Jelata',
    tagline: 'Ideal untuk event perorangan, workshop mandiri, & acara skala kecil.',
    monthlyBasePrice: 99999,
    badge: 'Mulai Praktis',
    isPopular: false,
    highlightColor: 'from-blue-500/20 to-cyan-500/20',
    capacityLabel: '1 Event • 100 Tiket/Event',
    suitableFor: 'Event Pemula, Workshop & Komunitas Kecil',
    summaryFeatures: [
      '1 Event Aktif',
      '100 Tiket / Event',
      '2 Akun Gate Staff',
      '1 Gate Pintu Masuk',
      '1 Mitra Vendor / Tenant',
      '1 Master Venue Lokasi',
      'Dynamic Barcode 30s',
      'Basic Event Management',
    ],
    features: [
      {
        category: 'Kapasitas & Fitur',
        items: [
          '1 Event & 100 Tiket per Acara',
          '2 Staf Gate & 1 Pintu Masuk',
          '1 Stan Vendor & 1 Venue',
          'Dynamic Barcode 30s (Anti-Screenshot)',
        ],
      },
    ],
  },
  {
    id: 'basic',
    accountType: 'organizer',
    name: 'Basic',
    tagline: 'Solusi handal untuk komunitas, seminar, panggung indie, & event skala menengah.',
    monthlyBasePrice: 299999,
    badge: 'Pilihan Komunitas',
    isPopular: false,
    highlightColor: 'from-amber-500/20 to-orange-500/20',
    capacityLabel: '5 Event • 500 Tiket/Event',
    suitableFor: 'Komunitas, Seminar, Meetup & Panggung Indie',
    summaryFeatures: [
      '5 Event Aktif',
      '500 Tiket / Event',
      '5 Akun Gate Staff',
      '3 Gate Pintu Masuk',
      '5 Mitra Vendor / Tenant',
      '3 Master Venue Lokasi',
      'Dynamic Barcode 30s',
      'Visual Seat Map Builder',
      'Cashless Digital Wallet',
    ],
    features: [
      {
        category: 'Kapasitas & Fitur',
        items: [
          '5 Event & 500 Tiket per Acara',
          '5 Staf Gate & 3 Pintu Masuk',
          '5 Stan Vendor & 3 Venue',
          'Dynamic Barcode 30s',
          'Denah Kursi Interaktif (Seat Map)',
          'Cashless Digital Wallet',
        ],
      },
    ],
  },
  {
    id: 'pro',
    accountType: 'organizer',
    name: 'Organizer Pro',
    tagline: 'Solusi lengkap konser musik, festival kuliner, & expo profesional dengan waiting room & AI.',
    monthlyBasePrice: 799000,
    badge: 'Paling Populer ⭐',
    isPopular: true,
    highlightColor: 'from-[#EC5B13]/30 to-[#DC2626]/30',
    capacityLabel: '10 Event • 2.500 Tiket/Event',
    suitableFor: 'Konser Musik, Festival Kuliner, Pameran & Expo',
    summaryFeatures: [
      '10 Event Aktif',
      '2.500 Tiket / Event',
      '15 Akun Gate Staff',
      '10 Gate Pintu Masuk',
      '15 Mitra Vendor / Tenant',
      '10 Master Venue Lokasi',
      'Dynamic Barcode 30s',
      'Visual Seat Map Builder',
      'Waiting Room (Anti-Scalp War)',
      'Cashless Digital Wallet',
      'Analytics & Gate Velocity',
      'AI Chatbot Assistant',
    ],
    features: [
      {
        category: 'Kapasitas & Fitur Lengkap',
        items: [
          '10 Event & 2.500 Tiket per Acara',
          '15 Staf Gate & 10 Pintu Masuk',
          '15 Stan Vendor & 10 Venue',
          'Dynamic Barcode 30s',
          'Studio Visual Denah Kursi (Seat Map)',
          'Sistem Antrean Tiket Hold (Waiting Room)',
          'Cashless Digital Wallet',
          'Analitik Gate Traffic & Kecepatan Check-in',
          'AI Event Assistant Chatbot',
        ],
      },
    ],
  },
  {
    id: 'enterprise',
    accountType: 'organizer',
    name: 'Enterprise',
    tagline: 'Dirancang untuk promotor festival akbar nasional, stadium, arena, & multi-stage expo.',
    monthlyBasePrice: 2500000,
    badge: 'Skala Stadion & Promotor',
    isPopular: false,
    highlightColor: 'from-purple-500/25 to-pink-500/25',
    capacityLabel: '25 Event • 10.000 Tiket/Event',
    suitableFor: 'Promotor Festival Nasional, Multi-Stage & Multi-Day',
    summaryFeatures: [
      '25 Event Aktif',
      '10.000 Tiket / Event',
      '30 Akun Gate Staff',
      '20 Gate Pintu Masuk',
      '30 Mitra Vendor / Tenant',
      '20 Master Venue Lokasi',
      'Dynamic Barcode 30s',
      'Visual Seat Map Builder',
      'Waiting Room (Anti-Scalp War)',
      'Cashless Digital Wallet',
      'Analytics & Gate Velocity',
      'AI Chatbot Assistant',
      'Fitur Enterprise & Dedicated Support',
    ],
    features: [
      {
        category: 'Kapasitas & Layanan Enterprise',
        items: [
          '25 Event & 10.000 Tiket per Acara',
          '30 Staf Gate & 20 Pintu Masuk',
          '30 Stan Vendor & 20 Venue',
          'Dynamic Barcode 30s',
          'Visual Seat Map, Waiting Room & Cashless',
          'Analytics & AI Chatbot Assistant',
          'Dedicated Technical Account Manager & SLA 99.9%',
        ],
      },
    ],
  },
];

export const VENDOR_PLANS: PricingPlan[] = [
  {
    id: 'basic_vendor',
    accountType: 'vendor',
    name: 'Starter Merchant',
    tagline: 'Ideal untuk stan kuliner, brand lokal, atau tenant pameran mandiri skala perorangan.',
    monthlyBasePrice: 99000,
    badge: 'Mulai Praktis',
    isPopular: false,
    highlightColor: 'from-amber-500/20 to-emerald-500/20',
    capacityLabel: '1 Booth Aktif • 1 Kasir POS • 20 Produk',
    suitableFor: 'Tenant Kuliner, Craft, & Merchandise Mandiri',
    summaryFeatures: [
      'Akses Web Portal Tenant & Vendor RamaiKan',
      '1 Booth Aktif di Event Terdaftar',
      '1 Akun Mobile Kasir POS Android',
      'Katalog hingga 20 Menu / Produk',
      'Pembayaran QRIS & Cashless Wallet RamaiKan',
      '1 Staf Gate Masuk Khusus Tenant',
      'Rekap Transaksi & Penjualan Real-time',
    ],
    features: [
      {
        category: 'Operasional Stan & Kasir',
        items: [
          'Aplikasi Kasir POS Android instan',
          'Mendukung pembayaran Cashless QR & Dompet RamaiKan',
          'Manajemen 20 item produk & varian harga',
          'Struk digital & ringkasan penjualan harian',
        ],
      },
      {
        category: 'Akses & Integrasi Event',
        items: [
          'Pengajuan stan ke event yang bermitra',
          '1 QR Staf Gate untuk akses masuk area venue',
          'Laporan omset harian per booth',
        ],
      },
    ],
  },
  {
    id: 'pro_vendor',
    accountType: 'vendor',
    name: 'Pro Merchant Multi-Booth',
    tagline: 'Solusi terlengkap jaringan F&B, multi-cabang bazaar, dan retail brand festival.',
    monthlyBasePrice: 299000,
    badge: 'Paling Diminati Tenant',
    isPopular: true,
    highlightColor: 'from-[#EC5B13]/30 to-[#DC2626]/30',
    capacityLabel: 'Hingga 5 Booth • 5 Kasir POS • 100 Produk',
    suitableFor: 'Franchise, Food Truck Fleet, & Brand Festival',
    summaryFeatures: [
      'Seluruh kapabilitas Starter Merchant',
      'Hingga 5 Booth aktif di berbagai festival sekaligus',
      '5 Akun Mobile Kasir POS dengan PIN staf terpisah',
      'Katalog hingga 100 Menu & Produk dengan manajemen stok SKU',
      '5 Akun Gate Staff Tenant untuk mobilitas tim',
      'Penetapan harga per-event & promo diskon',
      'Laporan performa per kasir & per lokasi booth',
    ],
    features: [
      {
        category: 'Multi-Booth & Kasir',
        items: [
          'Manajemen hingga 5 booth festival secara bersamaan',
          'Multi-login 5 kasir POS dengan rekap terpisah per staf',
          'Manajemen stok SKU & alert produk habis',
          'Dukungan printer bluetooth thermal struk kasir',
        ],
      },
      {
        category: 'Pelaporan & Analitik',
        items: [
          'Analitik produk terlaris & waktu transaksi puncak',
          'Export laporan transaksi harian & rekap settlement',
          'Bantuan prioritas via WhatsApp',
        ],
      },
    ],
  },
  {
    id: 'enterprise_vendor',
    accountType: 'vendor',
    name: 'Enterprise Food Court / F&B Chain',
    tagline: 'Dirancang untuk pengelola food court, asosiasi kuliner, dan konglomerasi retail festival.',
    monthlyBasePrice: 799000,
    badge: 'Unlimited Scale',
    isPopular: false,
    highlightColor: 'from-purple-500/25 to-pink-500/25',
    capacityLabel: 'Unlimited Booth • Unlimited Kasir • Unlimited Produk',
    suitableFor: 'Pengelola Food Court, Asosiasi Tenant, & Brand Nasional',
    summaryFeatures: [
      'Seluruh kapabilitas Pro Merchant tanpa kuota batas',
      'Booth, Kasir POS, dan Katalog Produk Unlimited',
      'Akses Gate Staff Tenant tak terbatas',
      'Integrasi Rekening Settlement ke Multi-Bank',
      'Audit log transaksi kasir anti-fraud',
      'Dedicated Account Manager 24/7',
    ],
    features: [
      {
        category: 'Skala Tanpa Batas',
        items: [
          'Bebas kuota seluruh booth di semua event di Indonesia',
          'Aplikasi Kasir POS tak terbatas untuk ratusan staf',
          'Katalog inventaris ribuan SKU dengan sinkronisasi multi-gudang',
          'Pencairan dana otomatis terjadwal (Automated Payouts)',
        ],
      },
    ],
  },
];

export const PRICING_PLANS = ORGANIZER_PLANS;

