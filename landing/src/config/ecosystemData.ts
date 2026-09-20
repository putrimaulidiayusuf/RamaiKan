export interface EcosystemNode {
  id: string;
  role: string;
  title: string;
  tagline: string;
  description: string;
  iconName: string;
  color: string;
  accentBorder: string;
  connectedTo: string[];
  capabilities: string[];
  badge: string;
}

export const ECOSYSTEM_NODES: EcosystemNode[] = [
  {
    id: 'visitor',
    role: 'PENGUNJUNG (VISITOR)',
    title: 'Pengalaman Tiket & Festival Tanpa Hambatan',
    tagline: 'Dari pemilihan kursi interaktif hingga transaksi jajan tanpa tunai.',
    description: 'Pengunjung dapat menemukan konser & festival terbaik, memilih kursi visual, checkout aman dengan proteksi antrean, menyimpan e-ticket ber-QR dinamis, serta jajan di booth festival menggunakan dompet digital terintegrasi.',
    iconName: 'Compass',
    color: 'from-amber-500 to-orange-500',
    accentBorder: 'border-amber-500/40',
    connectedTo: ['ticket', 'wallet'],
    capabilities: [
      'Interactive Seat Map Selection',
      'Reservasi Tiket Hold Anti-Scalping',
      'E-Ticket Dinamis & Barcode QR Aman',
      'Dompet Digital RamaiKan Cashless',
      'Favorit / Wishlist Acara & Organizer Review',
    ],
    badge: 'Web & Mobile Web',
  },
  {
    id: 'ticket',
    role: 'TIKET DIGITAL (SMART QR)',
    title: 'Tiket Terenkripsi Anti-Pemalsuan & Duplikasi',
    tagline: 'Satu QR code unik per tiket dengan status validasi real-time.',
    description: 'Setiap tiket memiliki nomor kursi atau tier berdiri spesifik, tanda tangan kriptografis, dan riwayat pemindaian. Mendukung tiket berbayar multi-tier maupun tiket gratis (Rp 0).',
    iconName: 'Ticket',
    color: 'from-orange-500 to-red-500',
    accentBorder: 'border-orange-500/40',
    connectedTo: ['gate', 'event'],
    capabilities: [
      'Enkripsi Data Tiket Unik',
      'Tiket Multi-Tier & Kapasitas Pax Riil',
      'Dukungan Tiket Duduk & Berdiri Bebas',
      'Email E-Ticket HTML Otomatis',
    ],
    badge: 'Digital Asset',
  },
  {
    id: 'gate',
    role: 'GATE ACCESS CONTROL',
    title: 'Pemindaian Cepat & Validasi Offline-First',
    tagline: 'Pintu masuk tetap beroperasi lancar meski WiFi venue terputus.',
    description: 'Aplikasi mobile Gate Staff memindai QR dalam hitungan milidetik. Didukung database lokal SQLite untuk validasi tiket offline dan sinkronisasi otomatis 2-arah ke cloud saat internet terhubung kembali.',
    iconName: 'ScanLine',
    color: 'from-emerald-500 to-teal-500',
    accentBorder: 'border-emerald-500/40',
    connectedTo: ['venue', 'organizer'],
    capabilities: [
      'Kecepatan Scan Kamera < 1 Detik',
      'Penyimpanan Lokal SQLite (Offline Mode)',
      'Deteksi Tiket Pernah Dipakai (Duplikasi)',
      'Filter Pintu per Sesi & Jam Operasional',
      'Sinkronisasi Log Dua Arah Otomatis',
    ],
    badge: 'Mobile App (Flutter)',
  },
  {
    id: 'venue',
    role: 'VENUE & DENAH KURSI',
    title: 'Visualisasi Denah & Tata Letak Lokasi',
    tagline: 'Memetakan area panggung, blok tribun, deretan kursi, hingga alur gerbang.',
    description: 'Penyelenggara dapat merancang tata letak denah venue dengan denah kursi fleksibel bernomor atau zona festival berdiri bebas, lengkap dengan alokasi pintu masuk strategis.',
    iconName: 'MapPin',
    color: 'from-blue-500 to-indigo-500',
    accentBorder: 'border-blue-500/40',
    connectedTo: ['vendor', 'organizer'],
    capabilities: [
      'Master Lokasi & Alamat Terverifikasi',
      'Pembuat Denah Kursi Berbasis Grid & Blok',
      'Alokasi Zona Kursi Berdiri vs Bernomor',
      'Kapasitas & Evakuasi Terpantau',
    ],
    badge: 'Core Engine',
  },
  {
    id: 'wallet',
    role: 'CASHLESS WALLET',
    title: 'Ekosistem Pembayaran Non-Tunai Mandiri',
    tagline: 'Top-up instan, saldo aman, dan transaksi kilat di seluruh stan.',
    description: 'Menghilangkan antrean uang tunai di area konser atau festival. Pengunjung mengisi saldo via bank transfer / QRIS, dan cukup menunjukkan barcode pembayaran untuk belanja di stan tenant.',
    iconName: 'Wallet',
    color: 'from-violet-500 to-purple-500',
    accentBorder: 'border-violet-500/40',
    connectedTo: ['cashier'],
    capabilities: [
      'Top-up Instan via Payment Gateway',
      'QR Pembayaran Khusus Pengunjung',
      'Riwayat Mutasi Saldo Transparan',
      'Pengembalian Dana (Refund Balance) Aman',
    ],
    badge: 'Fintech Core',
  },
  {
    id: 'vendor',
    role: 'TENANT & VENDOR ECOSYSTEM',
    title: 'Manajemen Stan Kuliner & Merchandise Terpadu',
    tagline: 'Undang tenant, kelola kuota booth, dan pantau omzet per gerai.',
    description: 'Penyelenggara dapat membuka pendaftaran tenant festival, meninjau berkas produk, mengalokasikan booth di denah acara, dan memonitor pendapatan penjualan produk secara transparan.',
    iconName: 'Store',
    color: 'from-pink-500 to-rose-500',
    accentBorder: 'border-pink-500/40',
    connectedTo: ['cashier', 'organizer'],
    capabilities: [
      'Direktori & Undangan Vendor',
      'Alokasi Multi-Booth per Event',
      'Katalog Produk, SKU & Manajemen Stok',
      'Pendaftaran & Reset Akses Kasir Booth',
      'Laporan Penjualan Harian Stan',
    ],
    badge: 'Web Portal',
  },
  {
    id: 'cashier',
    role: 'CASHIER MOBILE POS',
    title: 'Kasir Pintar di Genggaman Staf Stan',
    tagline: 'Pilih menu, buat pesanan, dan terbitkan QR pembayaran instan.',
    description: 'Aplikasi kasir mobile untuk staf booth festival. Memilih produk, mengatur kuantitas, memunculkan QR dinamis di layar untuk dipindai pembeli, serta memeriksa status pembayaran yang terkonfirmasi secara live.',
    iconName: 'Smartphone',
    color: 'from-[#EC5B13] to-[#DC2626]',
    accentBorder: 'border-[#EC5B13]/40',
    connectedTo: ['organizer'],
    capabilities: [
      'Antarmuka POS Cepat & Responsif',
      'Pembuatan QR Dinamis per Transaksi',
      'Live Polling Status Pembayaran Saldo',
      'Struk Digital & Ringkasan Shift Kasir',
    ],
    badge: 'Mobile App (Flutter)',
  },
  {
    id: 'organizer',
    role: 'ORGANIZER COMMAND CENTER',
    title: 'Pusat Kendali Menyeluruh Seluruh Operasional Acara',
    tagline: 'Satu dasbor untuk tiket, gerbang, tenant, arus kas, dan analitik.',
    description: 'Penyelenggara mengontrol setiap detil acara dari satu layar terpusat: memantau total omzet GMV, kecepatan arus masuk di pintu gate, laporan penjualan booth vendor, hingga pengajuan payout dana hasil penjualan tiket.',
    iconName: 'LayoutDashboard',
    color: 'from-red-600 to-rose-700',
    accentBorder: 'border-red-500/40',
    connectedTo: ['visitor'],
    capabilities: [
      'Dasbor Penjualan Tiket Real-time',
      'Manajemen Penugasan Staf & Pintu Masuk',
      'Kontrol Multi-Tier & Jadwal Rundown',
      'Pengajuan Payout & Riwayat Pencairan',
      'Verifikasi Izin & Kepatuhan Legalitas Acara',
    ],
    badge: 'Web Platform',
  },
];
