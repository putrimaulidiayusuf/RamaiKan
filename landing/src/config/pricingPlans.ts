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
    id: 'basic',
    accountType: 'organizer',
    name: 'Basic Organizer',
    tagline: 'Ideal untuk komunitas, seminar, panggung independen, dan event berkapasitas sedang.',
    monthlyBasePrice: 499000,
    badge: 'Mulai Cepat',
    isPopular: false,
    highlightColor: 'from-amber-500/20 to-orange-500/20',
    capacityLabel: 'Hingga 1.000 Pengunjung / Event',
    suitableFor: 'Komunitas, Seminar, Meetup & Panggung Indie',
    summaryFeatures: [
      'Akses Web Portal Organizer RamaiKan',
      'Kapasitas hingga 1.000 tiket per acara',
      'Multi-tier tiket (VIP, Regular, Presale)',
      'Aplikasi Gate Staff (hingga 2 pintu masuk)',
      'Pembayaran otomatis via Midtrans Snap (QRIS, VA, Kartu)',
      'E-Ticket instan dengan Dynamic QR Code',
      'Pelaporan penjualan dan kehadiran dasar',
    ],
    features: [
      {
        category: 'Manajemen Acara & Tiket',
        items: [
          'Pembuatan dan publikasi event cepat',
          'Rundown acara & jadwal multi-sesi',
          'Kategori tiket multi-tier dinamis',
          'Email konfirmasi & e-ticket otomatis',
        ],
      },
      {
        category: 'Akses Masuk (Gate)',
        items: [
          'Aplikasi mobile Gate Staff (Android/iOS)',
          'Hingga 2 pintu masuk aktif bersamaan',
          'Pemindaian kamera QR real-time',
          'Deteksi tiket terpakai (Anti-Duplicate)',
        ],
      },
      {
        category: 'Keuangan & Laporan',
        items: [
          'Payment gateway Midtrans terintegrasi',
          'Laporan rekap penjualan dan GMV dasar',
          'Dukungan bantuan via email & komunitas',
        ],
      },
    ],
  },
  {
    id: 'pro',
    accountType: 'organizer',
    name: 'Pro Event Ecosystem',
    tagline: 'Solusi lengkap ekosistem acara: gate offline, stan vendor festival, & mobile kasir POS.',
    monthlyBasePrice: 1299000,
    badge: 'Paling Populer • Rekomendasi Ekosistem',
    isPopular: true,
    highlightColor: 'from-[#EC5B13]/30 to-[#DC2626]/30',
    capacityLabel: 'Hingga 15.000 Pengunjung / Event',
    suitableFor: 'Konser Musik, Festival Kuliner, Pameran & Expo',
    summaryFeatures: [
      'Seluruh kapabilitas paket Basic',
      'Kapasitas hingga 15.000 tiket per acara',
      'Gate Staff App Unlimited + Validasi Offline SQLite',
      'Studio Denah Kursi Interaktif (Visual Seat Map)',
      'Ekosistem Vendor & Stan Kuliner/Merchandise',
      'Aplikasi Mobile Cashier POS untuk stan booth',
      'Dompet Digital RamaiKan Cashless Wallet terintegrasi',
      'Proteksi Antrean Tiket Hold (Redis Distributed Lock)',
      'Analitik gate traffic & check-in velocity live',
      'Prioritas bantuan teknis 24/7',
    ],
    features: [
      {
        category: 'Manajemen Acara & Tiket',
        items: [
          'Kapasitas skala besar hingga 15.000 pax',
          'Studio Visual Denah Kursi (Seat Map Builder)',
          'Sistem reservasi kursi hold anti-scalping (Redis Lock)',
          'Manajemen promosi & voucher diskon tiket',
        ],
      },
      {
        category: 'Gate Staff & Akses Lapangan',
        items: [
          'Pintu masuk & akun staf gate tak terbatas',
          'Validasi offline-first SQLite saat sinyal venue drop',
          'Sinkronisasi otomatis 2-arah saat koneksi pulih',
          'Tampilan jam & tanggal scan detail WIB',
        ],
      },
      {
        category: 'Vendor & Cashier POS Ekosistem',
        items: [
          'Manajemen direktori tenant & peninjauan berkas booth',
          'Aplikasi Kasir POS Android untuk seluruh tenant',
          'Dompet Digital RamaiKan Cashless Wallet (QR payment)',
          'Manajemen stok produk, SKU, & varian menu tenant',
        ],
      },
      {
        category: 'Analitik & Operasional',
        items: [
          'Laporan keuangan & simulasi payout real-time',
          'Grafik kecepatan check-in per gerbang (Gate velocity)',
          'Dukungan teknis prioritas 24/7',
        ],
      },
    ],
  },
  {
    id: 'entrepreneur',
    accountType: 'organizer',
    name: 'Enterprise Festival',
    tagline: 'Dirancang untuk promotor festival akbar, pengelola stadium/arena, dan multi-stage expo.',
    monthlyBasePrice: 2999000,
    badge: 'Skala Stadion & Multi-Stage',
    isPopular: false,
    highlightColor: 'from-purple-500/25 to-pink-500/25',
    capacityLabel: 'Kapasitas Tanpa Batas (Unlimited Pax)',
    suitableFor: 'Promotor Festival Nasional, Multi-Stage & Multi-Day',
    summaryFeatures: [
      'Seluruh kapabilitas paket Pro tanpa batasan',
      'Kapasitas tiket pengunjung tanpa batas (Unlimited)',
      'Multi-event & multi-venue simultan dalam satu akun',
      'Kustomisasi denah venue 3D bernomor tingkat lanjut',
      'Sistem pembagian hasil otomatis (Automated Split Payouts)',
      'Modul kepatuhan izin acara (Legal Compliance Review)',
      'Dedicated Account Manager & Tim On-Site Standby',
      'Akses API RESTful & Webhook kustom',
      'SLA jaminan ketersediaan server 99.9%',
    ],
    features: [
      {
        category: 'Skalabilitas & Infrastruktur',
        items: [
          'Arsitektur dedicated node konkurensi ultra-tinggi',
          'Bebas kuota pengunjung, tiket, gate, dan booth',
          'Multi-stage & multi-day festival scheduling',
          'Jaminan SLA ketersediaan sistem 99.9%',
        ],
      },
      {
        category: 'Fitur Khusus Enterprise',
        items: [
          'Modul kepatuhan izin keramaian kepolisian & venue',
          'Automated split payouts langsung ke rekening bank vendor',
          'Audit trail log aktivitas staf dan kasir lengkap',
          'Akses REST API & Webhook untuk integrasi pihak ketiga',
        ],
      },
      {
        category: 'Layanan Eksklusif',
        items: [
          'Dedicated Technical Account Manager',
          'Konsultasi setup denah kursi dan alur gate masuk',
          'Opsi tim pendamping teknis langsung di lokasi acara',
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

