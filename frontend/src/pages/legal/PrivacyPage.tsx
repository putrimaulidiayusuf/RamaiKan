import { Link } from 'react-router-dom';
import { ShieldCheck, Lock, ArrowLeft, ExternalLink, Calendar, CheckCircle2, UserCheck, Eye, Trash2, Mail } from 'lucide-react';

export const PrivacyPage = () => {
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
          <Link
            to="/terms"
            className="rounded-lg px-2.5 py-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Syarat & Ketentuan
          </Link>
          <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            Kebijakan Privasi
          </span>
        </div>
      </div>

      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-purple-900 via-slate-900 to-indigo-950 p-8 text-white shadow-xl sm:p-10">
        <div className="absolute -right-8 -top-8 h-48 w-48 rounded-full bg-purple-500/20 blur-2xl" />
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center space-x-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-md">
            <ShieldCheck className="h-3.5 w-3.5 text-purple-300" />
            <span>Kerahasiaan & Pelindungan Data Pribadi</span>
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Kebijakan Privasi (Privacy Policy)
          </h1>
          <p className="max-w-2xl text-sm text-purple-200 sm:text-base">
            RamaiKan berkomitmen penuh melindungi hak privasi dan keamanan data pribadi setiap pengunjung, penyelenggara acara, dan mitra platform kami.
          </p>
          <div className="flex items-center space-x-4 pt-2 text-xs text-purple-300">
            <span className="flex items-center space-x-1">
              <Calendar className="h-3.5 w-3.5" />
              <span>Terakhir diperbarui: 1 September 2026</span>
            </span>
            <span>•</span>
            <span className="flex items-center space-x-1">
              <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Kepatuhan UU PDP No. 27/2022</span>
            </span>
          </div>
        </div>
      </div>

      {/* Main Content Sections */}
      <div className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10 dark:border-slate-800 dark:bg-slate-900">
        {/* Section 1 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            1. Pendahuluan
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Kebijakan Privasi ini menjelaskan bagaimana platform <strong className="text-slate-900 dark:text-white">RamaiKan</strong> (&quot;kami&quot;) mengumpulkan, menggunakan, memproses, menyimpan, dan melindungi informasi pribadi Anda saat menggunakan situs web kami, layanan pemesanan tiket, sistem verifikasi tiket QR code, serta dompet digital event.
          </p>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 2 */}
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            2. Informasi yang Kami Kumpulkan
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Kami hanya mengumpulkan informasi yang relevan dan dibutuhkan untuk kelancaran operasional transaksi serta layanan event Anda:
          </p>
          
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <h3 className="flex items-center space-x-2 text-sm font-bold text-slate-900 dark:text-white">
                <UserCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Data Profil & Akun</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Nama lengkap, alamat email, nomor telepon (opsional), dan kata sandi terenkripsi saat mendaftar akun langsung.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <h3 className="flex items-center space-x-2 text-sm font-bold text-slate-900 dark:text-white">
                <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <span>Data Login Pihak Ketiga (OAuth)</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Ketika Anda masuk menggunakan <strong>TikTok, Google, atau Facebook</strong>, kami menerima ID unik publik, nama tampilan, dan alamat email yang Anda izinkan pada penyedia tersebut. Kami <strong>tidak</strong> pernah memiliki akses terhadap kata sandi akun pihak ketiga Anda.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <h3 className="flex items-center space-x-2 text-sm font-bold text-slate-900 dark:text-white">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Data Transaksi & Tiket</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Riwayat pemesanan tiket, status pembayaran, kode QR tiket, mutasi saldo dompet, dan log pemindaian di pintu masuk venue event.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <h3 className="flex items-center space-x-2 text-sm font-bold text-slate-900 dark:text-white">
                <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                <span>Data Teknis & Perangkat</span>
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Alamat IP, tipe browser, perangkat, dan stempel waktu akses yang dikumpulkan otomatis demi keperluan keamanan dan audit anti-penipuan.
              </p>
            </div>
          </div>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 3 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            3. Penggunaan Informasi
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Kami memproses informasi yang dikumpulkan untuk tujuan berikut:
          </p>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start space-x-2">
              <span className="font-bold text-indigo-600 dark:text-indigo-400">✓</span>
              <span>Memverifikasi identitas pengguna dan menyediakan autentikasi akun yang aman.</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="font-bold text-indigo-600 dark:text-indigo-400">✓</span>
              <span>Menerbitkan tiket digital resmi bertanda QR code untuk akses masuk ke venue acara.</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="font-bold text-indigo-600 dark:text-indigo-400">✓</span>
              <span>Memproses transaksi pembayaran tiket dan saldo cashless di tenant/vendor event.</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="font-bold text-indigo-600 dark:text-indigo-400">✓</span>
              <span>Mengirimkan notifikasi tiket, bukti pembayaran, konfirmasi status hold, dan pembaruan jadwal event.</span>
            </li>
            <li className="flex items-start space-x-2">
              <span className="font-bold text-indigo-600 dark:text-indigo-400">✓</span>
              <span>Mencegah penipuan, pembelian tiket bot/scalping ilegal, dan penyalahgunaan sistem keamanan.</span>
            </li>
          </ul>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 4 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            4. Berbagi Informasi & Pihak Ketiga
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            RamaiKan <strong className="text-slate-900 dark:text-white">tidak pernah menjual, menyewakan, atau memperdagangkan</strong> data pribadi Anda kepada pihak ketiga mana pun. Data hanya dapat dibagikan dalam lingkup yang sangat terbatas:
          </p>
          <ul className="list-inside list-disc space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
            <li>
              <strong>Penyelenggara Event (Organizers):</strong> Hanya data tiket terkait (misal nama pemesan dan nomor tiket) untuk keperluan validasi daftar tamu dan gate check-in pada hari acara.
            </li>
            <li>
              <strong>Penyedia Layanan Pembayaran:</strong> Gateway pembayaran resmi yang memproses transaksi secara terenkripsi sesuai standar industri (PCI-DSS).
            </li>
            <li>
              <strong>Kepatuhan Hukum:</strong> Apabila diwajibkan secara sah oleh peraturan perundang-undangan atau putusan instansi penegak hukum yang berwenang di Indonesia.
            </li>
          </ul>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 5 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            5. Keamanan dan Penyimpanan Data
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Kami menerapkan langkah-langkah keamanan teknis dan organisasional berstandar tinggi untuk mencegah kehilangan, pencurian, atau akses data tanpa izin. Ini mencakup enkripsi lalu lintas data (HTTPS/TLS), pengacakan kata sandi satu arah (<em className="italic">salted hashing</em>), serta pembatasan akses berbasis peran (RBAC).
          </p>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 6 - TikTok Developer & User Data Deletion Request */}
        <section className="space-y-4 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5 dark:border-indigo-900/40 dark:bg-indigo-950/20">
          <div className="flex items-center space-x-2 text-indigo-900 dark:text-indigo-300">
            <Trash2 className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-lg font-bold">
              6. Hak Pengguna & Permohonan Penghapusan Data (User Data Deletion)
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Sesuai regulasi privasi dan ketentuan platform pihak ketiga (termasuk TikTok Developer Terms), Anda memiliki hak penuh untuk:
          </p>
          <ul className="list-inside list-disc space-y-1 text-sm text-slate-600 dark:text-slate-300">
            <li>Meminta akses ke data pribadi yang kami simpan tentang Anda.</li>
            <li>Memperbarui atau mengoreksi data profil yang tidak akurat.</li>
            <li>Mencabut otorisasi akses login pihak ketiga kapan saja melalui pengaturan aplikasi TikTok/Google/Facebook Anda.</li>
            <li>Meminta penghapusan permanen akun beserta seluruh data pribadi terkait (<em className="italic">Data Deletion Request</em>).</li>
          </ul>

          <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs space-y-2 dark:border-slate-800 dark:bg-slate-900 text-slate-600 dark:text-slate-300">
            <p className="font-semibold text-slate-900 dark:text-white">
              Cara Mengajukan Penghapusan Data Akun:
            </p>
            <p>
              1. Kirimkan email ke <strong className="text-indigo-600 dark:text-indigo-400 font-mono">privacy@ramaikan.com</strong> atau <strong className="text-indigo-600 dark:text-indigo-400 font-mono">support@ramaikan.com</strong> dengan subjek: <code>Permohonan Penghapusan Akun - [Email Anda]</code>.
            </p>
            <p>
              2. Sertakan informasi email akun terdaftar Anda. Tim kami akan melakukan verifikasi kepemilikan dan menghapus data Anda secara permanen dalam waktu maksimal 7 (tujuh) hari kerja.
            </p>
            <p>
              3. Untuk pengguna yang masuk via TikTok, Anda juga dapat mencabut izin RamaiKan langsung melalui menu <strong>Pengaturan &gt; Keamanan &gt; Kelola Izin Aplikasi</strong> pada aplikasi TikTok Anda.
            </p>
          </div>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 7 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            7. Cookie dan Penyimpanan Sesi
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Kami menggunakan cookie dan penyimpanan lokal (<em className="italic">Local Storage</em>) peramban semata-mata untuk keperluan fungsional, seperti mempertahankan status sesi login Anda dan mengingat preferensi tampilan. Kami tidak menggunakan cookie pelacak pihak ketiga untuk iklan tertarget.
          </p>
        </section>

        <hr className="border-slate-200 dark:border-slate-800" />

        {/* Section 8 */}
        <section className="space-y-3">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            8. Hubungi Kami
          </h2>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Jika Anda memiliki pertanyaan, keluhan, atau permohonan terkait Kebijakan Privasi ini, silakan hubungi Tim Pelindungan Data kami:
          </p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center space-x-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60 flex-1">
              <Mail className="h-5 w-5 text-purple-600 dark:text-purple-400" />
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Email Privasi & Kepatuhan</p>
                <p className="text-sm font-bold text-purple-600 dark:text-purple-400">privacy@ramaikan.com</p>
              </div>
            </div>
            <div className="flex items-center space-x-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/60 flex-1">
              <Lock className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <div>
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Dukungan Umum</p>
                <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">support@ramaikan.com</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Quick Navigation Footer Card */}
      <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 text-center sm:flex-row sm:text-left dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Ingin membaca Syarat & Ketentuan Layanan?
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pelajari aturan pemesanan tiket, sistem dompet, dan hak pengguna di platform RamaiKan.
          </p>
        </div>
        <Link
          to="/terms"
          className="inline-flex items-center space-x-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-purple-700"
        >
          <span>Buka Ketentuan Layanan</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
};

export default PrivacyPage;
