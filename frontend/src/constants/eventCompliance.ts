import type { EventScale, EventCategoryType } from '../types/event';

export type ComplianceUploadType = 'URL' | 'FILE' | 'IMAGE';

export interface ComplianceUploadData {
  type: ComplianceUploadType;
  value: string; // URL string or Base64 data URL
  fileName?: string;
  fileSize?: number;
  fileType?: string;
  previewUrl?: string;
  uploadedAt: string;
}

export interface ComplianceRequirement {
  id: string;
  label: string;
  description: string;
  mandatory: boolean;
}

export interface CategoryInfo {
  id: EventCategoryType;
  name: string;
  icon: string;
  description: string;
}

export const EVENT_CATEGORIES: CategoryInfo[] = [
  {
    id: 'CONCERT',
    name: 'Konser & Musik',
    icon: '🎵',
    description: 'Live performance, festival musik, showcase band & pertunjukan orkestra',
  },
  {
    id: 'CULINARY',
    name: 'Kuliner & F&B (Bazaar/Festival)',
    icon: '🍔',
    description: 'Food festival, bazaar kuliner, pasar malam, dan pameran makanan',
  },
  {
    id: 'WORKSHOP',
    name: 'Workshop & Seminar',
    icon: '🎓',
    description: 'Pelatihan praktis, seminar ilmiah, masterclass, dan sharing session',
  },
  {
    id: 'EXHIBITION',
    name: 'Pameran & Ekspo',
    icon: '🏛️',
    description: 'Art expo, pameran dagang, pameran properti/otomotif & pameran kriya',
  },
  {
    id: 'SPORTS',
    name: 'Olahraga & Turnamen',
    icon: '🏆',
    description: 'Kompetisi atletik, e-sports championship, turnamen futsal & marathon',
  },
];

export const EVENT_SCALES = [
  {
    id: 'LARGE' as EventScale,
    title: 'Skala Besar / Komersial',
    icon: '🏟️',
    badge: 'Stadion / Hall Besar',
    description: 'Kapasitas > 1.000 penonton atau bersifat komersial berbayar tiket massal.',
  },
  {
    id: 'SMALL' as EventScale,
    title: 'Skala Kecil / Informal / Komunitas',
    icon: '☕',
    badge: 'Kafe / Intimate Space',
    description: 'Kapasitas < 500 penonton, bersifat santai, komunitas lokal atau sesi mini.',
  },
];

export const COMPLIANCE_RULES: Record<
  EventCategoryType,
  Record<EventScale, ComplianceRequirement[]>
> = {
  CONCERT: {
    LARGE: [
      {
        id: 'c_large_1',
        label: 'Izin Keramaian Polda/Polres',
        description: 'Wajib mengantongi SKCK panitia, proposal teknis keamanan, dan izin keramaian kepolisian tingkat wilayah.',
        mandatory: true,
      },
      {
        id: 'c_large_2',
        label: 'KBLI 82302 (NIB EO)',
        description: 'Nomor Induk Berusaha kategori Event Organizer resmi terdaftar di sistem OSS RBA.',
        mandatory: true,
      },
      {
        id: 'c_large_3',
        label: 'PBJT (Pajak Hiburan)',
        description: 'Pajak Barang dan Jasa Tertentu sektor kesenian dan hiburan sesuai Perda Bapenda setempat.',
        mandatory: true,
      },
      {
        id: 'c_large_4',
        label: 'Bayar Royalti Lagu ke LMK / LMKN',
        description: 'Pelunasan lisensi hak cipta musik publik performing rights ke Lembaga Manajemen Kolektif Nasional.',
        mandatory: true,
      },
      {
        id: 'c_large_5',
        label: 'Ambulans & Satgas K3 Wajib',
        description: 'Penyediaan minimal 2 unit ambulans siaga, dokter, paramedis, dan posko triage darurat K3.',
        mandatory: true,
      },
    ],
    SMALL: [
      {
        id: 'c_small_1',
        label: 'Surat Pemberitahuan ke Polsek',
        description: 'Surat tembusan pemberitahuan kegiatan akustik/live santai kepada Polsek setempat.',
        mandatory: true,
      },
      {
        id: 'c_small_2',
        label: 'Izin Lingkungan (RT/RW)',
        description: 'Surat persetujuan ketertiban lingkungan sekitar venue agar tidak mengganggu warga setempat.',
        mandatory: true,
      },
      {
        id: 'c_small_3',
        label: 'Koordinasi Sound/Listrik Pemilik Venue',
        description: 'Persetujuan kapasitas daya genset/PLN dan batasan desibel suara maksimal ruang intimate.',
        mandatory: true,
      },
      {
        id: 'c_small_4',
        label: 'Tim Medis Internal (P3K)',
        description: 'Petugas first aid kit terlatih dan perlengkapan kotak pertolongan pertama pada kecelakaan.',
        mandatory: true,
      },
    ],
  },
  CULINARY: {
    LARGE: [
      {
        id: 'cul_large_1',
        label: 'Izin Keramaian & Dinas Pariwisata',
        description: 'Rekomendasi Dinas Pariwisata Kebudayaan dan Izin Keramaian Kepolisian Wilayah.',
        mandatory: true,
      },
      {
        id: 'cul_large_2',
        label: 'Sertifikasi Halal / PIRT Massal',
        description: 'Verifikasi higienitas produk segar, laik hygiene sanitasi jasaboga, dan deklarasi halal mitra tenant.',
        mandatory: true,
      },
      {
        id: 'cul_large_3',
        label: 'Pengolahan Limbah & Damkar',
        description: 'Kerjasama pengelolaan limbah minyak/sampah basah serta inspeksi kesiapan APAR mobil pemadam kebakaran.',
        mandatory: true,
      },
      {
        id: 'cul_large_4',
        label: 'Retribusi Sewa Lahan Komersial',
        description: 'Pembayaran retribusi sewa aset daerah/pengelola kawasan komersial publik.',
        mandatory: true,
      },
    ],
    SMALL: [
      {
        id: 'cul_small_1',
        label: 'Izin Pengelola Tempat & RT/RW',
        description: 'Persetujuan izin penggunaan pelataran kafe/space dan koordinasi parkir RT/RW.',
        mandatory: true,
      },
      {
        id: 'cul_small_2',
        label: 'Protokol Kebersihan & Tong Sampah Mandiri',
        description: 'Penyediaan kantong pemilah sampah organik/anorganik mandiri di setiap booth F&B.',
        mandatory: true,
      },
      {
        id: 'cul_small_3',
        label: 'Pembatasan Zonasi Masak (Gas / Listrik)',
        description: 'Penempatan kompor portable/listrik aman dari kerumunan serta sirkulasi udara bebas.',
        mandatory: true,
      },
    ],
  },
  WORKSHOP: {
    LARGE: [
      {
        id: 'ws_large_1',
        label: 'Izin Kepolisian (Visa Khusus Pembicara Asing)',
        description: 'Pemberitahuan resmi ke Ditintelkam & kewajiban Visa Indeks C312/Visa Kegiatan bagi pembicara luar negeri.',
        mandatory: true,
      },
      {
        id: 'ws_large_2',
        label: 'KBLI Pendidikan / Pelatihan',
        description: 'Legalitas penyelenggara di bidang jasa pendidikan dan pelatihan profesi/keahlian.',
        mandatory: true,
      },
      {
        id: 'ws_large_3',
        label: 'Sertifikasi Resmi bagi Peserta',
        description: 'Validasi akreditasi sertifikat bernomor registrasi resmi atau SKP kompetensi profesi.',
        mandatory: true,
      },
      {
        id: 'ws_large_4',
        label: 'Pajak Penghasilan Pembicara (PPh 21/26)',
        description: 'Pemotongan dan bukti setor pajak honorarium narasumber sesuai ketentuan perpajakan DJP.',
        mandatory: true,
      },
    ],
    SMALL: [
      {
        id: 'ws_small_1',
        label: 'Izin Pengelola Tempat (Co-working / Kafe)',
        description: 'Booking konfirmasi ruang serbaguna, meeting room atau private area co-working.',
        mandatory: true,
      },
      {
        id: 'ws_small_2',
        label: 'Konfirmasi Pembicara & Materi',
        description: 'Persetujuan silabus materi materi presentasi dan kehadiran pembicara utama.',
        mandatory: true,
      },
      {
        id: 'ws_small_3',
        label: 'Fasilitas Dasar (Wi-Fi, Proyektor, Konsumsi)',
        description: 'Kesiapan koneksi internet berkecepatan tinggi, audio visual proyektor, dan coffee break.',
        mandatory: true,
      },
    ],
  },
  EXHIBITION: {
    LARGE: [
      {
        id: 'ex_large_1',
        label: 'Izin Keramaian & Dinas Perdagangan',
        description: 'Pemberitahuan penyelenggaraan pameran dagang resmi ke Kemendag / Disperindag & Mabes/Polda.',
        mandatory: true,
      },
      {
        id: 'ex_large_2',
        label: 'KBLI Pameran (82301)',
        description: 'Aktivitas Penyelenggaraan Pertemuan, Insentif, Konvensi dan Pameran (MICE).',
        mandatory: true,
      },
      {
        id: 'ex_large_3',
        label: 'Asuransi Barang Pameran & Loading Dok',
        description: 'Polis asuransi all-risk pengangkutan dan display properti instalasi peserta pameran.',
        mandatory: true,
      },
      {
        id: 'ex_large_4',
        label: 'Protokol Jalur Evakuasi Ketat',
        description: 'Skema floorplan jalur darurat bebas hambatan, assembly point, dan signage petunjuk evakuasi.',
        mandatory: true,
      },
    ],
    SMALL: [
      {
        id: 'ex_small_1',
        label: 'Izin Internal Tempat (Aula / Galeri)',
        description: 'Perjanjian peminjaman ruang galeri, lobby seni, atau aula mini komunitas.',
        mandatory: true,
      },
      {
        id: 'ex_small_2',
        label: 'Layout Meja / Booth yang Rapi',
        description: 'Penataan meja display tidak menghalangi pintu masuk dan sirkulasi penonton.',
        mandatory: true,
      },
      {
        id: 'ex_small_3',
        label: 'Pengamanan Internal Barang Pajangan',
        description: 'Petugas piket stan dan inventarisasi display karya seni/koleksi.',
        mandatory: true,
      },
    ],
  },
  SPORTS: {
    LARGE: [
      {
        id: 'sp_large_1',
        label: 'Rekomendasi Induk Organisasi (KONI / PB)',
        description: 'Surat rekomendasi federasi resmi cabang olahraga (PSSI, PBSI, Perbasi, dsb).',
        mandatory: true,
      },
      {
        id: 'sp_large_2',
        label: 'Izin Keramaian Kepolisian',
        description: 'Izin keamanan pertandingan terbuka dari Kepolisian Daerah/Resor dengan plot satgas antihuru-hara.',
        mandatory: true,
      },
      {
        id: 'sp_large_3',
        label: 'Tim Medis Lengkap + Ambulans Advanced',
        description: 'Kesiapan dokter spesialis sports medicine, fisioterapis, tandu darurat, dan defibrilator AED.',
        mandatory: true,
      },
      {
        id: 'sp_large_4',
        label: 'Asuransi Cedera Atlet & Official',
        description: 'Proteksi asuransi kecelakaan/cedera saat bertanding (BPJS Ketenagakerjaan / Asuransi swasta).',
        mandatory: true,
      },
    ],
    SMALL: [
      {
        id: 'sp_small_1',
        label: 'Surat Pemberitahuan Polsek / RT / RW',
        description: 'Pemberitahuan kompetisi mini persahabatan kepada aparat kewilayahan setempat.',
        mandatory: true,
      },
      {
        id: 'sp_small_2',
        label: 'Struktur Bagan Pertandingan (Rules & Scoring)',
        description: 'Technical handbook, regulasi turnamen, bagan gugur/setengah kompetisi, dan wasit berlisensi.',
        mandatory: true,
      },
      {
        id: 'sp_small_3',
        label: 'Tim Medis P3K Esensial',
        description: 'Petugas pertolongan pertama, spray dingin etil klorida, perban elastis, dan kompres es.',
        mandatory: true,
      },
      {
        id: 'sp_small_4',
        label: 'Uang Jaminan Sewa Lapangan',
        description: 'Deposit sewa lapangan olahraga/futsal/badminton dan kesepakatan kompensasi kerusakan fasilitas.',
        mandatory: true,
      },
    ],
  },
};
