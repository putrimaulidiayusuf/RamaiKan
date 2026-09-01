import { Link } from 'react-router-dom';
import { ShieldCheck, FileText, ArrowLeft, ExternalLink, Calendar, CheckCircle2, Lock } from 'lucide-react';

export const TermsPage = () => {
  return (
    <div className="mx-auto max-w-4xl space-y-8 pb-16 pt-4">
      {/* Breadcrumb & Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
        <Link
          to="/"
          className="inline-flex items-center space-x-2 text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Kembali ke Beranda</span>
        </Link>
        <div className="flex items-center space-x-2 text-xs font-semibold">
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            Syarat & Ketentuan
          </span>
          <Link
            to="/privacy"
            className="rounded-lg px-2.5 py-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Kebijakan Privasi
          </Link>
        </div>
      </div>

      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 p-8 text-white shadow-xl sm:p-10">
        <div className="absolute -right-8 -top-8 h-48 w-48 rounded-full bg-indigo-500/20 blur-2xl" />
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center space-x-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <FileText className="h-3.5 w-3.5 text-indigo-300" />
            <span>Dokumen Resmi Platform RamaiKan</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Ketentuan Layanan (Terms of Service)
          </h1>
          <p className="max-w-2xl text-sm text-indigo-200 sm:text-base">
            Harap baca ketentuan penggunaan layanan platform ticketing dan transaksi event RamaiKan secara saksama sebelum menggunakan platform kami.
          </p>
          <div className="flex items-center space-x-4 pt-2 text-xs text-indigo-300">
            <span className="flex items-center space-x-1">
              <Calendar className="h-3.5 w-3.5" />
              <span>Terakhir diperbarui: 1 September 2026</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Berlaku untuk seluruh pengguna</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Sections */}
      <div className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10 dark:border-slate-800 dark:bg-slate-900">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            1. Penerimaan Ketentuan Layanan
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Dengan mengakses situs, membuat akun, atau menggunakan layanan pada platform{' '}
            <strong className="text-slate-900 dark:text-white">RamaiKan</strong>, Anda menyatakan bahwa Anda telah membaca, memahami, dan menyetujui untuk terikat dengan Ketentuan Layanan ini. Jika Anda tidak menyetujui bagian mana pun dari ketentuan ini, Anda dipersilakan untuk tidak menggunakan platform RamaiKan.
          </p>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 2 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            2. Deskripsi Layanan RamaiKan
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            RamaiKan adalah platform Software-as-a-Service (SaaS) manajemen event yang memfasilitasi:
          </p>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start space-x-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <span>Penyediaan etalase pemesanan tiket online untuk pengunjung (Visitor).</span>
            </li>
            <li className="flex items-start space-x-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <span>Penerbitan e-ticket dengan kode QR dinamis untuk verifikasi akses pintu (Gate Staff).</span>
            </li>
            <li className="flex items-start space-x-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <span>Sistem dompet digital (wallet) tertutup untuk transaksi belanja cashless di booth vendor event.</span>
            </li>
            <li className="flex items-start space-x-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
              <span>Dashboard analitik dan manajemen kuota tiket bagi penyelenggara (Organizer).</span>
            </li>
          </ul>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            3. Pendaftaran Akun dan Autentikasi Pihak Ketiga
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Untuk menikmati seluruh fitur pemesanan tiket dan dompet, Anda harus membuat akun terdaftar di RamaiKan.
          </p>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white mb-1">
              Login dengan Pihak Ketiga (OAuth Google, Facebook, TikTok)
            </p>
            <p>
              RamaiKan menyediakan opsi autentikasi masuk cepat melalui penyedia pihak ketiga seperti Google, Facebook, dan TikTok. Dengan memilih opsi masuk ini, Anda memberikan otorisasi kepada RamaiKan untuk menerima informasi profil dasar (seperti nama, email, dan identitas publik) sesuai izin yang Anda setujui di penyedia terkait.
            </p>
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Anda bertanggung jawab penuh menjaga kerahasiaan kata sandi dan aktivitas yang terjadi di bawah akun Anda. Segera hubungi tim RamaiKan apabila mendapati indikasi akses tidak sah pada akun Anda.
          </p>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            4. Pemesanan Tiket, Pembayaran, dan Kode QR
          </h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start space-x-2">
              <span className="font-semibold text-slate-900 dark:text-white">•</span>
              <span><strong>Pemesanan & Kuota:</strong> Seluruh pemesanan tiket tunduk pada ketersediaan kuota real-time yang ditentukan oleh Organizer.</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="font-semibold text-slate-900 dark:text-white">•</span>
              <span><strong>Tiket QR:</strong> Setiap tiket digital memuat kode QR unik. Tiket hanya dapat diverifikasi dan dipindai 1 (satu) kali saat check-in di gate venue, kecuali ditentukan berbeda oleh Organizer. Penggandaan tiket adalah tindakan ilegal.</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="font-semibold text-slate-900 dark:text-white">•</span>
              <span><strong>Pembayaran:</strong> Pembayaran dilakukan melalui gateway pembayaran mitra resmi. Transaksi dinyatakan berhasil setelah sistem menerima konfirmasi pembayaran.</span>
            </li>
          </ul>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            5. Kebijakan Pembatalan, Perubahan Jadwal, dan Refund
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Tiket yang telah dibeli pada prinsipnya bersifat final dan tidak dapat dibatalkan atau dikembalikan uangnya (<em className="italic">non-refundable</em>), kecuali dinyatakan lain secara tertulis oleh Penyelenggara Event terkait.
          </p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Apabila suatu event dibatalkan atau dijadwalkan ulang oleh Penyelenggara, kebijakan pengembalian dana sepenuhnya merupakan tanggung jawab Penyelenggara. RamaiKan bertindak sebagai penyedia teknologi dan sistem ticketing perantara.
          </p>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 6 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            6. Larangan Penggunaan Platform
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Pengguna dilarang keras untuk:
          </p>
          <ul className="list-inside list-disc space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            <li>Menggunakan bot, script, scraping otomatis, atau manipulasi antrean tiket.</li>
            <li>Memperjualbelikan tiket secara ilegal di luar ketentuan platform (calo tiket / scalping ilegal).</li>
            <li>Melakukan tindakan yang merusak integritas server, API, atau keamanan basis data platform.</li>
            <li>Menggunakan informasi atau akun milik orang lain tanpa izin resmi.</li>
          </ul>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 7 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            7. Batasan Tanggung Jawab & Hukum yang Berlaku
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Layanan disediakan sebagaimana adanya (&quot;as is&quot;). RamaiKan berupaya maksimal menjaga ketersediaan sistem, namun tidak menjamin layanan bebas dari gangguan teknis tak terduga atau kejadian <em className="italic">force majeure</em>.
          </p>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Ketentuan Layanan ini diatur dan ditafsirkan sesuai dengan hukum Negara Republik Indonesia. Segala perselisihan yang timbul akan diselesaikan secara musyawarah mufakat atau melalui yurisdiksi pengadilan di Indonesia.
          </p>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 8 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            8. Kontak dan Bantuan
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Jika Anda memiliki pertanyaan seputar Ketentuan Layanan ini, silakan hubungi tim dukungan kami melalui email:
          </p>
          <div className="flex items-center space-x-3 rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 dark:border-indigo-900/40 dark:bg-indigo-950/30">
            <Lock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Tim Dukungan Resmi RamaiKan</p>
              <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">support@ramaikan.com</p>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Navigation Footer Card */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-center sm:flex-row sm:text-left dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Ingin mempelajari bagaimana kami mengelola data Anda?
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Baca Kebijakan Privasi kami untuk mengetahui perlakuan data pribadi Anda.
          </p>
        </div>
        <Link
          to="/privacy"
          className="inline-flex items-center space-x-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <span>Buka Kebijakan Privasi</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
};

export default TermsPage;
