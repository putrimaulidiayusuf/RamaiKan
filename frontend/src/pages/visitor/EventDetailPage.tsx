import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useEvent, useEventSchedules, useEventSeatMap, useEventSeats } from '../../hooks/useEvents';
import { useCreateHold } from '../../hooks/useTicketing';
import { useAuthStore } from '../../stores/useAuthStore';
import { formatCurrency } from '../../utils';
import {
  Calendar, Clock, MapPin, ArrowLeft, AlertCircle, Users,
  Grid3X3, Ticket, ChevronDown, ChevronUp, Loader2, CheckCircle2
} from 'lucide-react';
import type { Seat, SeatStatus } from '../../types';

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

const seatColor: Record<SeatStatus, string> = {
  AVAILABLE: 'bg-emerald-500 hover:bg-emerald-600 text-white cursor-pointer',
  HELD: 'bg-amber-400 text-amber-900 cursor-not-allowed',
  SOLD: 'bg-slate-400 text-white cursor-not-allowed',
  DISABLED: 'bg-slate-200 text-slate-400 cursor-not-allowed dark:bg-slate-800 dark:text-slate-600',
};

// Group seats by row for rendering the seat grid
function groupByRow(seats: Seat[]): Map<string, Seat[]> {
  const map = new Map<string, Seat[]>();
  for (const s of seats) {
    const arr = map.get(s.row) || [];
    arr.push(s);
    map.set(s.row, arr);
  }
  for (const [, arr] of map) arr.sort((a, b) => a.number - b.number);
  return map;
}

export const EventDetailPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const { data: event, isLoading, isError } = useEvent(id);
  const { data: schedules } = useEventSchedules(id);
  const { data: seatMap } = useEventSeatMap(id);

  const [selectedScheduleId, setSelectedScheduleId] = useState<string | undefined>();
  const [selectedSeat, setSelectedSeat] = useState<Seat | null>(null);
  const [showSeats, setShowSeats] = useState(false);

  const { data: seats } = useEventSeats(id, selectedScheduleId);
  const createHoldMutation = useCreateHold();

  // Loading state
  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-6 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        <div className="space-y-3">
          <div className="h-8 w-3/4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
          <div className="h-5 w-2/3 animate-pulse rounded bg-slate-100 dark:bg-slate-800/60" />
        </div>
      </div>
    );
  }

  // Error state
  if (isError || !event) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center space-y-4 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">Event Tidak Ditemukan</h2>
        <p className="max-w-md text-sm text-slate-600 dark:text-slate-400">
          Event yang Anda cari tidak tersedia atau telah dihapus.
        </p>
        <Link to="/events" className="text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
          ← Kembali ke katalog event
        </Link>
      </div>
    );
  }

  const rowMap = seats ? groupByRow(seats) : new Map<string, Seat[]>();
  const seatStats = seats
    ? {
        available: seats.filter((s) => s.status === 'AVAILABLE').length,
        held: seats.filter((s) => s.status === 'HELD').length,
        sold: seats.filter((s) => s.status === 'SOLD').length,
        total: seats.length,
      }
    : null;

  const handleHoldSeat = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (!selectedScheduleId || !selectedSeat) return;

    createHoldMutation.mutate(
      {
        scheduleId: selectedScheduleId,
        seatId: selectedSeat.id,
      },
      {
        onSuccess: (hold) => {
          navigate(`/checkout/${hold.id}`);
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <Link to="/events" className="inline-flex items-center space-x-1.5 text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
        <ArrowLeft className="h-4 w-4" />
        <span>Kembali ke Events</span>
      </Link>

      {/* Hero Banner */}
      <div className="overflow-hidden rounded-3xl">
        <div className="relative h-56 sm:h-72 md:h-80 bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-600">
          {event.bannerUrl ? (
            <img src={event.bannerUrl} alt={event.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center">
              <span className="text-8xl opacity-20">🎪</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
            <span className="mb-2 inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase text-white backdrop-blur-md">
              {event.status}
            </span>
            <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{event.title}</h1>
          </div>
        </div>
      </div>

      {/* Info Grid */}
      <div className="grid gap-6 md:grid-cols-3">
        {/* Main Info (2 cols) */}
        <div className="space-y-6 md:col-span-2">
          {/* Description */}
          {event.description && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Tentang Event</h2>
              <p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-400">{event.description}</p>
            </div>
          )}

          {/* Schedules */}
          {schedules && schedules.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="flex items-center space-x-2 text-lg font-bold text-slate-900 dark:text-white">
                <Clock className="h-5 w-5 text-purple-500" />
                <span>Jadwal Pertunjukan ({schedules.length})</span>
              </h2>
              <div className="mt-4 space-y-3">
                {schedules.map((sched) => (
                  <button
                    key={sched.id}
                    onClick={() => {
                      setSelectedScheduleId(sched.id);
                      setSelectedSeat(null);
                      setShowSeats(true);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl border p-4 text-left transition-all hover:shadow-sm ${
                      selectedScheduleId === sched.id
                        ? 'border-indigo-500 bg-indigo-50 shadow-sm ring-2 ring-indigo-200 dark:border-indigo-600 dark:bg-indigo-950/40 dark:ring-indigo-900'
                        : 'border-slate-200 bg-slate-50 hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{sched.name}</p>
                      <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                        {fmtTime(sched.startTime)} – {fmtTime(sched.endTime)}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      sched.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}>
                      {sched.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Seat Map & Seats */}
          {seatMap && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <button
                onClick={() => setShowSeats(!showSeats)}
                className="flex w-full items-center justify-between"
              >
                <h2 className="flex items-center space-x-2 text-lg font-bold text-slate-900 dark:text-white">
                  <Grid3X3 className="h-5 w-5 text-indigo-500" />
                  <span>Peta Kursi ({seatMap.rows} × {seatMap.cols})</span>
                </h2>
                {showSeats ? <ChevronUp className="h-5 w-5 text-slate-400" /> : <ChevronDown className="h-5 w-5 text-slate-400" />}
              </button>

              {showSeats && (
                <div className="mt-5 space-y-5">
                  {/* Legend */}
                  <div className="flex flex-wrap gap-4 text-xs font-medium">
                    <span className="flex items-center space-x-1.5"><span className="inline-block h-4 w-4 rounded bg-indigo-600 ring-2 ring-indigo-300" /> <span className="text-slate-600 dark:text-slate-400">Dipilih</span></span>
                    <span className="flex items-center space-x-1.5"><span className="inline-block h-4 w-4 rounded bg-emerald-500" /> <span className="text-slate-600 dark:text-slate-400">Tersedia</span></span>
                    <span className="flex items-center space-x-1.5"><span className="inline-block h-4 w-4 rounded bg-amber-400" /> <span className="text-slate-600 dark:text-slate-400">Di-hold</span></span>
                    <span className="flex items-center space-x-1.5"><span className="inline-block h-4 w-4 rounded bg-slate-400" /> <span className="text-slate-600 dark:text-slate-400">Terjual</span></span>
                  </div>

                  {/* Stats bar */}
                  {seatStats && (
                    <div className="grid grid-cols-3 gap-3">
                      <div className="rounded-xl bg-emerald-50 p-3 text-center dark:bg-emerald-950/40">
                        <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">{seatStats.available}</p>
                        <p className="text-xs text-emerald-600 dark:text-emerald-400">Tersedia</p>
                      </div>
                      <div className="rounded-xl bg-amber-50 p-3 text-center dark:bg-amber-950/40">
                        <p className="text-xl font-bold text-amber-700 dark:text-amber-300">{seatStats.held}</p>
                        <p className="text-xs text-amber-600 dark:text-amber-400">Di-hold</p>
                      </div>
                      <div className="rounded-xl bg-slate-100 p-3 text-center dark:bg-slate-800">
                        <p className="text-xl font-bold text-slate-700 dark:text-slate-300">{seatStats.sold}</p>
                        <p className="text-xs text-slate-600 dark:text-slate-400">Terjual</p>
                      </div>
                    </div>
                  )}

                  {/* Seat Grid */}
                  {seats && seats.length > 0 ? (
                    <div className="overflow-x-auto">
                      <div className="mx-auto mb-4 w-3/4 rounded-lg bg-slate-800 py-1.5 text-center text-xs font-bold uppercase tracking-widest text-white dark:bg-slate-700">
                        Panggung
                      </div>
                      <div className="inline-flex flex-col space-y-1.5">
                        {Array.from(rowMap.entries()).map(([rowLabel, rowSeats]) => (
                          <div key={rowLabel} className="flex items-center space-x-1.5">
                            <span className="w-6 text-center text-xs font-bold text-slate-500">{rowLabel}</span>
                            {rowSeats.map((seat) => {
                              const isSelected = selectedSeat?.id === seat.id;
                              const isAvailable = seat.status === 'AVAILABLE';

                              return (
                                <button
                                  key={seat.id}
                                  type="button"
                                  disabled={!isAvailable}
                                  onClick={() => isAvailable && setSelectedSeat(isSelected ? null : seat)}
                                  title={`${rowLabel}${seat.number} · ${seat.category} · ${formatCurrency(seat.price)} · ${seat.status}`}
                                  className={`flex h-8 w-8 items-center justify-center rounded text-[10px] font-bold transition-all hover:scale-110 ${
                                    isSelected
                                      ? 'bg-indigo-600 text-white ring-2 ring-indigo-400 ring-offset-1 scale-110 shadow-md'
                                      : seatColor[seat.status as SeatStatus] || 'bg-slate-300'
                                  }`}
                                >
                                  {seat.number}
                                </button>
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-center text-sm text-slate-500 dark:text-slate-400">
                      {selectedScheduleId ? 'Tidak ada kursi untuk jadwal ini.' : 'Pilih jadwal di atas untuk melihat ketersediaan kursi.'}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sidebar (1 col) */}
        <div className="space-y-6">
          {/* Event Info Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Detail Event</h2>
            <div className="mt-4 space-y-4">
              <div className="flex items-start space-x-3">
                <Calendar className="mt-0.5 h-5 w-5 text-indigo-500" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{fmtDate(event.startAt)}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {fmtTime(event.startAt)} – {fmtTime(event.endAt)}
                  </p>
                </div>
              </div>

              {event.venue && (
                <div className="flex items-start space-x-3">
                  <MapPin className="mt-0.5 h-5 w-5 text-pink-500" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{event.venue.name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{event.venue.address}</p>
                  </div>
                </div>
              )}

              {event.venue && (
                <div className="flex items-start space-x-3">
                  <Users className="mt-0.5 h-5 w-5 text-purple-500" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Kapasitas Venue</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{event.venue.capacity.toLocaleString('id-ID')} orang</p>
                  </div>
                </div>
              )}

              {seatMap && (
                <div className="flex items-start space-x-3">
                  <Grid3X3 className="mt-0.5 h-5 w-5 text-indigo-500" />
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">Denah Kursi</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{seatMap.rows} baris × {seatMap.cols} kolom</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Ticket Booking CTA */}
          <div className="rounded-2xl border border-indigo-200 bg-white p-6 shadow-sm dark:border-indigo-900/50 dark:bg-slate-900 space-y-4">
            <div className="flex items-center space-x-2">
              <Ticket className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h3 className="font-bold text-slate-900 dark:text-white">Pemesanan Tiket</h3>
            </div>

            {selectedSeat ? (
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 dark:border-indigo-900/40 dark:bg-indigo-950/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">Kursi Terpilih</span>
                  <span className="inline-flex items-center space-x-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Baris {selectedSeat.row} #{selectedSeat.number}</span>
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm text-slate-600 dark:text-slate-400">Kategori: {selectedSeat.category || 'Standard'}</span>
                  <span className="text-base font-bold text-slate-900 dark:text-white">{formatCurrency(selectedSeat.price || 0)}</span>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {!selectedScheduleId
                  ? 'Silakan pilih jadwal pertunjukan terlebih dahulu untuk melihat dan memilih kursi.'
                  : 'Pilih kursi yang berwarna hijau pada denah untuk melanjutkan pemesanan.'}
              </p>
            )}

            {createHoldMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(createHoldMutation.error as Error)?.message || 'Gagal memesan kursi. Silakan coba lagi.'}</span>
              </div>
            )}

            <button
              onClick={handleHoldSeat}
              disabled={!selectedScheduleId || !selectedSeat || createHoldMutation.isPending}
              className="flex w-full items-center justify-center space-x-2 rounded-xl bg-indigo-600 py-3.5 px-4 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500 shadow-md shadow-indigo-600/20"
            >
              {createHoldMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memproses Hold Kursi...</span>
                </>
              ) : (
                <span>{isAuthenticated ? 'Lanjut Checkout →' : 'Login & Lanjut Checkout'}</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetailPage;
