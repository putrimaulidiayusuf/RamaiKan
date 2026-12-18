import { useState, useMemo } from 'react';
import {
  Megaphone, Search, CheckCircle2, Clock, X, XCircle, Eye,
  Check, ImageIcon, Calendar, MapPin, Sparkles,
  RefreshCw,
} from 'lucide-react';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

const REJECT_PRESETS = [
  'Resolusi gambar terlalu rendah',
  'Rasio poster tidak sesuai 3:4',
  'Konten visual tidak pantas / mengandung unsur SARA',
  'Jadwal event sudah lewat',
  'Informasi promosi tidak lengkap',
];

interface AdminPromotionsTabProps {
  promotionsData: any[] | undefined;
  isPromotionsLoading: boolean;
  refetchPromotions: () => void;
  approvePromotionMutation: any;
  rejectPromotionMutation: any;
}

export const AdminPromotionsTab = ({
  promotionsData,
  isPromotionsLoading,
  refetchPromotions,
  approvePromotionMutation,
  rejectPromotionMutation,
}: AdminPromotionsTabProps) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [previewEvent, setPreviewEvent] = useState<any | null>(null);
  const [rejectEvent, setRejectEvent] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [approveEvent, setApproveEvent] = useState<any | null>(null);
  const [showSimulation, setShowSimulation] = useState(false);

  const events: any[] = promotionsData || [];

  // Filter
  const filtered = useMemo(() => {
    return events.filter((ev: any) => {
      if (statusFilter && ev.promotionStatus !== statusFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const title = (ev.title || '').toLowerCase();
        const org = (ev.organizer?.companyName || '').toLowerCase();
        if (!title.includes(q) && !org.includes(q)) return false;
      }
      return true;
    });
  }, [events, searchQuery, statusFilter]);

  // Stats
  const totalCount = events.length;
  const pendingCount = events.filter((e: any) => e.promotionStatus === 'REQUESTED').length;
  const approvedCount = events.filter((e: any) => e.promotionStatus === 'APPROVED').length;
  const rejectedCount = events.filter((e: any) => e.promotionStatus === 'REJECTED').length;

  const statusFilters = [
    { value: '', label: 'Semua' },
    { value: 'REQUESTED', label: 'Menunggu Review' },
    { value: 'APPROVED', label: 'Disetujui' },
    { value: 'REJECTED', label: 'Ditolak' },
  ];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400">
            <CheckCircle2 className="h-3 w-3" /> Disetujui
          </span>
        );
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[10px] font-extrabold text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-400">
            <XCircle className="h-3 w-3" /> Ditolak
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-extrabold text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
            <Clock className="h-3 w-3 animate-pulse" /> Menunggu Review
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-rose-500" />
            <span>Pengajuan Promosi Acara</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Materi poster rasio 3:4 yang diajukan oleh Organizer untuk tayang di banner featured platform RamaiKan.
          </p>
        </div>
        <button
          onClick={() => refetchPromotions()}
          className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] transition active:scale-95 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isPromotionsLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* ── Metric Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#45141b] dark:bg-[#1a0a0d]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total</span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{totalCount}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-white p-4 shadow-sm dark:border-amber-900/60 dark:bg-[#1a0a0d]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Menunggu Review</span>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-emerald-900/60 dark:bg-[#1a0a0d]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Disetujui</span>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{approvedCount}</p>
        </div>
        <div className="rounded-2xl border border-red-200 bg-white p-4 shadow-sm dark:border-red-900/60 dark:bg-[#1a0a0d]">
          <span className="text-[11px] font-bold uppercase tracking-wider text-red-500 dark:text-red-400">Ditolak</span>
          <p className="text-2xl font-black text-red-500 dark:text-red-400 mt-1">{rejectedCount}</p>
        </div>
      </div>

      {/* ── Search & Filter ── */}
      <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari judul event atau nama organizer..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-white"
          />
        </div>
        <div className="flex gap-1.5">
          {statusFilters.map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                statusFilter === f.value
                  ? 'bg-rose-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Grid ── */}
      {isPromotionsLoading ? (
        <div className="p-12 text-center text-sm text-slate-500">
          <RefreshCw className="mx-auto h-6 w-6 animate-spin mb-2" />
          Memuat pengajuan promosi...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center dark:border-[#381015] dark:bg-[#1a0a0d]">
          <Megaphone className="mx-auto h-12 w-12 text-slate-300 mb-3" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Tidak Ada Pengajuan Promosi</h3>
          <p className="text-xs text-slate-500 mt-1">Belum ada Organizer yang mengajukan materi promosi saat ini.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((ev: any) => (
            <div
              key={ev.id}
              className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d] flex flex-col justify-between group hover:shadow-md transition"
            >
              <div>
                {/* Compact Banner Thumbnail (full 3:4 available in Detail Modal) */}
                {ev.promotionBannerUrl ? (
                  <div className="h-40 w-full overflow-hidden bg-slate-100 dark:bg-[#200c10] relative">
                    <img
                      src={ev.promotionBannerUrl}
                      alt={ev.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />
                    <div className="absolute top-2.5 right-2.5">
                      {getStatusBadge(ev.promotionStatus)}
                    </div>
                    {ev.category && (
                      <span className="absolute bottom-2 left-2.5 rounded-full bg-black/55 backdrop-blur-xs px-2 py-0.5 text-[10px] font-bold text-white uppercase tracking-wider">
                        {ev.category}
                      </span>
                    )}
                    {/* Hover overlay with view button */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
                      <button
                        onClick={() => setPreviewEvent(ev)}
                        className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1.5 rounded-xl bg-white dark:bg-[#200c10] px-3.5 py-2 text-xs font-bold text-[#2c1710] dark:text-[#decbaa] shadow-lg cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Detail & Simulasi</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-40 w-full bg-slate-100 dark:bg-[#200c10] flex items-center justify-center relative">
                    <div className="absolute top-2.5 right-2.5">
                      {getStatusBadge(ev.promotionStatus)}
                    </div>
                    <div className="text-center">
                      <ImageIcon className="mx-auto h-8 w-8 text-slate-300 mb-1.5" />
                      <span className="text-xs text-slate-400">Tidak ada banner</span>
                    </div>
                  </div>
                )}

                {/* Info */}
                <div className="p-4 space-y-1.5">
                  <h4 className="font-black text-slate-900 dark:text-white text-sm line-clamp-1">{ev.title}</h4>
                  <p className="text-[11px] text-slate-500 line-clamp-1">
                    Organizer: <span className="font-semibold text-slate-700 dark:text-[#fff8eb]">{ev.organizer?.companyName || '-'}</span>
                  </p>
                  {ev.promotionDescription && (
                    <p className="text-[11px] text-slate-600 dark:text-[#decbaa] line-clamp-2 italic leading-relaxed">
                      "{ev.promotionDescription}"
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <div className="p-4 pt-0 flex gap-2">
                {ev.promotionStatus === 'REQUESTED' ? (
                  <>
                    <button
                      onClick={() => setApproveEvent(ev)}
                      className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Setujui</span>
                    </button>
                    <button
                      onClick={() => { setRejectEvent(ev); setRejectReason(''); }}
                      className="flex-1 flex items-center justify-center gap-1 rounded-xl border border-rose-200 text-rose-600 py-2.5 text-xs font-bold hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Tolak</span>
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setPreviewEvent(ev)}
                    className="flex-1 flex items-center justify-center gap-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-[#45141b] dark:text-[#decbaa] transition cursor-pointer"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Lihat Detail</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Poster Preview & Simulation Modal ── */}
      {previewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015] my-8 overflow-hidden">
            <button
              onClick={() => { setPreviewEvent(null); setShowSimulation(false); }}
              className="absolute right-4 top-4 z-10 rounded-full p-1.5 bg-white text-slate-500 hover:bg-slate-100 shadow-md cursor-pointer dark:bg-[#200c10] dark:text-[#decbaa]"
            >
              <X className="h-5 w-5" />
            </button>

            {!showSimulation ? (
              /* ── Detail View ── */
              <div className="flex flex-col sm:flex-row">
                {/* Poster */}
                <div className="sm:w-1/2 bg-slate-100 dark:bg-[#200c10]">
                  {previewEvent.promotionBannerUrl ? (
                    <img
                      src={previewEvent.promotionBannerUrl}
                      alt={previewEvent.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="aspect-[3/4] flex items-center justify-center">
                      <ImageIcon className="h-16 w-16 text-slate-300" />
                    </div>
                  )}
                </div>

                {/* Info Panel */}
                <div className="sm:w-1/2 p-6 space-y-4">
                  <div>
                    {getStatusBadge(previewEvent.promotionStatus)}
                    <h3 className="text-lg font-black text-slate-900 dark:text-white mt-3">{previewEvent.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      oleh <strong className="text-slate-700 dark:text-[#fff8eb]">{previewEvent.organizer?.companyName || '-'}</strong>
                    </p>
                  </div>

                  {/* Event Details */}
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-[#45141b] dark:bg-[#200c10]/50">
                    {previewEvent.category && (
                      <div className="flex items-center gap-2 text-xs">
                        <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                        <span className="text-slate-600 dark:text-[#fff8eb]">{previewEvent.category}</span>
                      </div>
                    )}
                    {previewEvent.startAt && (
                      <div className="flex items-center gap-2 text-xs">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span className="text-slate-600 dark:text-[#fff8eb]">{formatDate(previewEvent.startAt)} - {formatDate(previewEvent.endAt)}</span>
                      </div>
                    )}
                    {previewEvent.venue?.name && (
                      <div className="flex items-center gap-2 text-xs">
                        <MapPin className="h-3.5 w-3.5 text-slate-400" />
                        <span className="text-slate-600 dark:text-[#fff8eb]">{previewEvent.venue.name}</span>
                      </div>
                    )}
                  </div>

                  {/* Promotion Description */}
                  {previewEvent.promotionDescription && (
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Deskripsi Promosi</span>
                      <p className="text-xs text-slate-700 dark:text-[#fff8eb] mt-1 leading-relaxed italic">
                        "{previewEvent.promotionDescription}"
                      </p>
                    </div>
                  )}

                  {/* Simulation Toggle */}
                  <button
                    onClick={() => setShowSimulation(true)}
                    className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-rose-300 bg-rose-50 py-3 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-400 transition cursor-pointer"
                  >
                    <Eye className="h-4 w-4" />
                    <span>Simulasi Tampilan di Hero Banner</span>
                  </button>

                  {/* Actions */}
                  {previewEvent.promotionStatus === 'REQUESTED' && (
                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={() => {
                          setApproveEvent(previewEvent);
                          setPreviewEvent(null);
                        }}
                        className="flex-1 flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Setujui</span>
                      </button>
                      <button
                        onClick={() => {
                          setRejectEvent(previewEvent);
                          setRejectReason('');
                          setPreviewEvent(null);
                        }}
                        className="flex-1 flex items-center justify-center gap-1 rounded-xl border border-rose-200 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Tolak</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* ── Simulation View ── */
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-5 w-5 text-rose-500" />
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">Simulasi Hero Banner</h3>
                  </div>
                  <button
                    onClick={() => setShowSimulation(false)}
                    className="text-xs font-bold text-slate-500 hover:text-slate-700 cursor-pointer"
                  >
                    ← Kembali ke Detail
                  </button>
                </div>

                <p className="text-[11px] text-slate-500">
                  Berikut simulasi tampilan poster di beranda platform pengunjung RamaiKan.
                </p>

                {/* Simulated Hero Banner */}
                <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-100 dark:border-[#45141b] dark:bg-[#200c10] p-4 space-y-3">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 text-center">
                    ── Beranda RamaiKan ──
                  </div>
                  <div className="relative rounded-xl overflow-hidden shadow-lg aspect-[16/9] bg-slate-200 dark:bg-[#2d1218]">
                    {previewEvent.promotionBannerUrl ? (
                      <img
                        src={previewEvent.promotionBannerUrl}
                        alt={previewEvent.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <ImageIcon className="h-12 w-12 text-slate-400" />
                      </div>
                    )}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-4">
                      <span className="inline-block rounded-full bg-rose-600 px-2.5 py-0.5 text-[10px] font-bold text-white mb-1.5">
                        FEATURED
                      </span>
                      <h4 className="text-sm font-black text-white line-clamp-1">{previewEvent.title}</h4>
                      {previewEvent.startAt && (
                        <p className="text-[11px] text-white/80">{formatDate(previewEvent.startAt)}</p>
                      )}
                    </div>
                  </div>
                  <div className="text-[10px] text-slate-400 text-center">
                    Simulasi — Tampilan sebenarnya dapat berbeda
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Approve Confirmation Modal ── */}
      {approveEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015] text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 dark:bg-emerald-900/50 mb-4">
              <CheckCircle2 className="h-7 w-7 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Setujui Promosi Event?</h3>
            <p className="text-xs text-slate-500 mt-2">
              Poster promosi <strong className="text-slate-900 dark:text-white">"{approveEvent.title}"</strong> akan tayang di banner featured beranda RamaiKan.
            </p>

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setApproveEvent(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#45141b] dark:text-[#fff8eb] cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  approvePromotionMutation.mutate(approveEvent.id);
                  setApproveEvent(null);
                }}
                disabled={approvePromotionMutation.isPending}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Setujui</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Reject Promotion Modal ── */}
      {rejectEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015]">
            <div className="flex items-center gap-2 mb-1">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-red-100 dark:bg-red-900/50">
                <XCircle className="h-4 w-4 text-red-500" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Tolak Promosi Event</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Event: <strong className="text-slate-900 dark:text-white">"{rejectEvent.title}"</strong>
            </p>

            {/* Quick Reason Chips */}
            <div className="flex flex-wrap gap-1.5 mb-3">
              {REJECT_PRESETS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setRejectReason(reason)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer ${
                    rejectReason === reason
                      ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb] mb-1">Alasan Penolakan</label>
              <textarea
                rows={3}
                placeholder="Tulis alasan penolakan atau pilih dari opsi di atas..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setRejectEvent(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#45141b] dark:text-[#fff8eb] cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={() => {
                  rejectPromotionMutation.mutate({ id: rejectEvent.id, reason: rejectReason });
                  setRejectEvent(null);
                }}
                disabled={rejectPromotionMutation.isPending}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-red-700 cursor-pointer"
              >
                Tolak Pengajuan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
