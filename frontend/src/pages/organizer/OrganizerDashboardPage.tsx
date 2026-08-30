import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  useOrganizerEvents,
  useCreateEvent,
  useUpdateEvent,
  useVenues,
  useCreateVenue,
  useEventSalesReport,
  useEventAnalytics,
  useCreatePayout,
  useRegisterGate,
  useRegisterVendor,
  useCreateSeatMap,
} from '../../hooks/useOrganizer';
import {
  createEventSchema,
  createVenueSchema,
  createPayoutSchema,
  createSeatMapSchema,
  type CreateEventFormValues,
  type CreateVenueFormValues,
  type CreatePayoutFormValues,
  type CreateSeatMapFormValues,
} from '../../types';
import { formatCurrency } from '../../utils';
import {
  Calendar, Plus, DollarSign, Users, TrendingUp,
  Building2, Shield, Store, Grid3X3, AlertCircle, X,
  ChevronLeft, ChevronRight, LayoutDashboard
} from 'lucide-react';

const getDefaultStartAt = () => new Date(Date.now() + 86400000).toISOString().slice(0, 16);
const getDefaultEndAt = () => new Date(Date.now() + 172800000).toISOString().slice(0, 16);

export const OrganizerDashboardPage = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'events' | 'venues' | 'seats' | 'gates'>('overview');

  // Events pagination
  const [eventPage, setEventPage] = useState(1);
  const [selectedEventId, setSelectedEventId] = useState<string>('');

  // Modals state
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [showCreateVenueModal, setShowCreateVenueModal] = useState(false);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [showSeatMapModal, setShowSeatMapModal] = useState(false);
  const [showGateModal, setShowGateModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);

  // Queries
  const { data: eventsData, isLoading: isEventsLoading } = useOrganizerEvents(eventPage, 10);
  const { data: venuesData, isLoading: isVenuesLoading } = useVenues(1, 20);

  const events = eventsData?.data ?? [];
  const eventsPagination = eventsData?.pagination;
  const venues = venuesData?.data ?? [];

  // Active event ID selection for Analytics & Sales
  const activeEventId = selectedEventId || (events.length > 0 ? events[0].id : '');

  const { data: salesReport } = useEventSalesReport(activeEventId);
  const { data: analytics } = useEventAnalytics(activeEventId);

  // Mutations
  const createEventMutation = useCreateEvent();
  const updateEventMutation = useUpdateEvent();
  const createVenueMutation = useCreateVenue();
  const createPayoutMutation = useCreatePayout();
  const createSeatMapMutation = useCreateSeatMap();
  const registerGateMutation = useRegisterGate();
  const registerVendorMutation = useRegisterVendor();

  // Forms with Zod
  const eventForm = useForm<CreateEventFormValues>({
    resolver: zodResolver(createEventSchema) as any,
    defaultValues: {
      title: '',
      description: '',
      bannerUrl: '',
      venueId: '',
      startAt: getDefaultStartAt(),
      endAt: getDefaultEndAt(),
      status: 'PUBLISHED',
    },
  });

  const venueForm = useForm<CreateVenueFormValues>({
    resolver: zodResolver(createVenueSchema) as any,
    defaultValues: {
      name: '',
      address: '',
      capacity: 1000,
    },
  });

  const payoutForm = useForm<CreatePayoutFormValues>({
    resolver: zodResolver(createPayoutSchema) as any,
    defaultValues: {
      eventId: activeEventId,
      bankCode: 'BCA',
      bankAccountNumber: '',
      amount: 1000000,
    },
  });

  const seatMapForm = useForm<CreateSeatMapFormValues>({
    resolver: zodResolver(createSeatMapSchema) as any,
    defaultValues: {
      venueId: venues.length > 0 ? venues[0].id : '',
      rows: 10,
      cols: 10,
    },
  });

  // Handlers
  const handleCreateEventSubmit = (values: CreateEventFormValues) => {
    createEventMutation.mutate(values, {
      onSuccess: () => {
        setShowCreateEventModal(false);
        eventForm.reset();
      },
    });
  };

  const handleCreateVenueSubmit = (values: CreateVenueFormValues) => {
    createVenueMutation.mutate(values, {
      onSuccess: () => {
        setShowCreateVenueModal(false);
        venueForm.reset();
      },
    });
  };

  const handlePayoutSubmit = (values: CreatePayoutFormValues) => {
    createPayoutMutation.mutate(values, {
      onSuccess: () => {
        setShowPayoutModal(false);
        payoutForm.reset();
      },
    });
  };

  const handleSeatMapSubmit = (values: CreateSeatMapFormValues) => {
    createSeatMapMutation.mutate(values, {
      onSuccess: () => {
        setShowSeatMapModal(false);
        seatMapForm.reset();
      },
    });
  };

  // Gate state
  const [gateName, setGateName] = useState('Gate Utama A');
  const handleGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !gateName.trim()) return;

    registerGateMutation.mutate(
      { eventId: activeEventId, name: gateName.trim() },
      {
        onSuccess: () => {
          setShowGateModal(false);
          setGateName('');
        },
      }
    );
  };

  // Vendor state
  const [vendorName, setVendorName] = useState('Food Vendor Merchant');
  const [vendorEmail, setVendorEmail] = useState('');
  const handleVendorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vendorName.trim() || !vendorEmail.trim()) return;

    registerVendorMutation.mutate(
      { name: vendorName.trim(), ownerEmail: vendorEmail.trim() },
      {
        onSuccess: () => {
          setShowVendorModal(false);
          setVendorName('');
          setVendorEmail('');
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white sm:text-3xl">Portal Manajemen Organizer</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Kelola event, venue, denah kursi, gate staff, vendor tenant, & rekap keuangan sales.
          </p>
        </div>
        <span className="rounded-full bg-purple-100 px-3.5 py-1 text-xs font-bold text-purple-700 dark:bg-purple-950 dark:text-purple-300">
          ROLE: ORGANIZER
        </span>
      </div>

      {/* Tabs */}
      <div className="flex space-x-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'overview', label: 'Ringkasan Analytics', icon: LayoutDashboard },
          { id: 'events', label: 'Daftar Event', icon: Calendar },
          { id: 'venues', label: 'Master Venue', icon: Building2 },
          { id: 'seats', label: 'Denah Kursi', icon: Grid3X3 },
          { id: 'gates', label: 'Gates & Vendors', icon: Shield },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center space-x-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-bold transition-all ${
                activeTab === tab.id
                  ? 'bg-purple-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & ANALYTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Event Selector for Analytics */}
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <label className="text-sm font-bold text-slate-900 dark:text-white">Pilih Event Untuk Analytics:</label>
            <select
              value={activeEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="rounded-xl border border-slate-300 bg-slate-50 p-2 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} ({e.status})
                </option>
              ))}
            </select>
          </div>

          {/* Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Total Ticketing Sales</span>
                <DollarSign className="h-5 w-5 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                {formatCurrency(salesReport?.totalSales ?? 0)}
              </p>
              <p className="text-xs text-slate-500">{salesReport?.ticketsSold ?? 0} tiket terjual</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Tingkat Check-In Gate</span>
                <TrendingUp className="h-5 w-5 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                {(analytics?.checkInPercentage ?? 0).toFixed(1)}%
              </p>
              <p className="text-xs text-slate-500">{analytics?.checkInCount ?? 0} pengunjung hadir</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Gross Revenue Vendor</span>
                <Store className="h-5 w-5 text-purple-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                {formatCurrency(analytics?.vendorGrossRevenue ?? 0)}
              </p>
              <p className="text-xs text-slate-500">Omset cashless booth</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Target Kapasitas</span>
                <Users className="h-5 w-5 text-pink-500" />
              </div>
              <p className="text-2xl font-black text-slate-900 dark:text-white">
                {salesReport?.targetCapacity ?? 0} Seat
              </p>
              <p className="text-xs text-slate-500">Kapasitas total venue</p>
            </div>
          </div>

          {/* Quick Payout Section */}
          <div className="flex items-center justify-between rounded-2xl border border-purple-200 bg-purple-50/50 p-6 dark:border-purple-900/40 dark:bg-purple-950/20">
            <div>
              <h3 className="font-bold text-purple-950 dark:text-purple-200">Penarikan Dana Payout Sales</h3>
              <p className="mt-0.5 text-xs text-purple-700 dark:text-purple-300">
                Cairkan saldo hasil penjualan tiket event ke rekening bank terdaftar Anda.
              </p>
            </div>
            <button
              onClick={() => setShowPayoutModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-purple-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-purple-700"
            >
              <DollarSign className="h-4 w-4" />
              <span>Aju Penarikan Payout</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: EVENTS MANAGEMENT */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white">Daftar Event Acara ({events.length})</h3>
            <button
              onClick={() => setShowCreateEventModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Event Baru</span>
            </button>
          </div>

          {isEventsLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Belum ada event yang dibuat. Klik tombol di atas untuk membuat event pertama Anda!
            </div>
          ) : (
            <div className="grid gap-4">
              {events.map((event) => (
                <div
                  key={event.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <h4 className="font-bold text-slate-900 dark:text-white">{event.title}</h4>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        event.status === 'PUBLISHED'
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}>
                        {event.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      ID: {event.id} · Venue: {event.venue?.name || event.venueId}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    {event.status === 'DRAFT' && (
                      <button
                        onClick={() => updateEventMutation.mutate({ eventId: event.id, payload: { status: 'PUBLISHED' } })}
                        className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-600 hover:bg-emerald-100"
                      >
                        Publish Event
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedEventId(event.id)}
                      className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300"
                    >
                      Pilih Untuk Analytics
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Events Pagination */}
          {eventsPagination && eventsPagination.totalPages > 1 && (
            <div className="flex items-center justify-center space-x-3 pt-4">
              <button
                onClick={() => setEventPage((p) => Math.max(1, p - 1))}
                disabled={eventPage <= 1}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {eventPage} / {eventsPagination.totalPages}
              </span>
              <button
                onClick={() => setEventPage((p) => Math.min(eventsPagination.totalPages, p + 1))}
                disabled={eventPage >= eventsPagination.totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 text-slate-600 disabled:opacity-40 dark:border-slate-700 dark:text-slate-400"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: VENUES & SEAT MAPS */}
      {activeTab === 'venues' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white">Master Venue Acara ({venues.length})</h3>
            <button
              onClick={() => setShowCreateVenueModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Venue Baru</span>
            </button>
          </div>

          {isVenuesLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : venues.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Belum ada venue terdaftar.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {venues.map((v) => (
                <div key={v.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 dark:text-white">{v.name}</h4>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      Cap: {v.capacity.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{v.address}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SEATS MANAGEMENT */}
      {activeTab === 'seats' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 dark:text-white">Denah & Kategori Kursi Event</h3>
            <button
              onClick={() => setShowSeatMapModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Seat Map Template</span>
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 text-sm space-y-3">
            <p className="text-slate-600 dark:text-slate-400">
              Gunakan modul denah kursi untuk mengonfigurasi baris, kolom, dan penetapan harga per kategori tiket untuk venue Anda.
            </p>
          </div>
        </div>
      )}

      {/* TAB 5: GATES & VENDORS */}
      {activeTab === 'gates' && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* Gate Access Management Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center space-x-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <Shield className="h-5 w-5 text-blue-500" />
              <h3 className="font-bold text-slate-900 dark:text-white">Manajemen Entry Gate</h3>
            </div>
            <p className="text-xs text-slate-500">Registrasikan pintu masuk acara untuk pemindaian scanner Gate Staff.</p>
            <button
              onClick={() => setShowGateModal(true)}
              className="flex w-full items-center justify-center space-x-1.5 rounded-xl bg-blue-600 py-3 text-xs font-bold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Daftarkan Gate Baru</span>
            </button>
          </div>

          {/* Vendor Registration Card */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center space-x-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <Store className="h-5 w-5 text-emerald-500" />
              <h3 className="font-bold text-slate-900 dark:text-white">Registrasi Tenant Vendor</h3>
            </div>
            <p className="text-xs text-slate-500">Daftarkan booth tenant merchant yang beroperasi di arena event.</p>
            <button
              onClick={() => setShowVendorModal(true)}
              className="flex w-full items-center justify-center space-x-1.5 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Plus className="h-4 w-4" />
              <span>Daftarkan Vendor Merchant</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal: Create Event */}
      {showCreateEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={eventForm.handleSubmit(handleCreateEventSubmit)}
            className="relative w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowCreateEventModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Buat Event Acara Baru</h3>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Judul Event</label>
              <input
                {...eventForm.register('title')}
                type="text"
                placeholder="Contoh: Konser Musik RamaiKan 2026"
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
              {eventForm.formState.errors.title && (
                <p className="text-[11px] text-red-500">{eventForm.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Deskripsi Event</label>
              <textarea
                {...eventForm.register('description')}
                rows={3}
                placeholder="Penjelasan ringkas acara..."
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Venue Event</label>
              <select
                {...eventForm.register('venueId')}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              >
                <option value="">-- Pilih Venue --</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} (Cap: {v.capacity})</option>
                ))}
              </select>
              {eventForm.formState.errors.venueId && (
                <p className="text-[11px] text-red-500">{eventForm.formState.errors.venueId.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Waktu Mulai</label>
                <input
                  {...eventForm.register('startAt')}
                  type="datetime-local"
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Waktu Selesai</label>
                <input
                  {...eventForm.register('endAt')}
                  type="datetime-local"
                  className="mt-1 w-full rounded-xl border border-slate-300 p-2 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            {createEventMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(createEventMutation.error as Error)?.message || 'Gagal membuat event.'}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={createEventMutation.isPending}
              className="w-full rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {createEventMutation.isPending ? 'Membuat Event...' : 'Simpan & Publikasikan Event →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Create Venue */}
      {showCreateVenueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={venueForm.handleSubmit(handleCreateVenueSubmit)}
            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowCreateVenueModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Tambah Master Venue Baru</h3>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Nama Venue</label>
              <input
                {...venueForm.register('name')}
                type="text"
                placeholder="Contoh: Stadion Utama Senayan"
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Alamat Lengkap</label>
              <input
                {...venueForm.register('address')}
                type="text"
                placeholder="Jl. Jenderal Sudirman No. 1..."
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Kapasitas Maksimal</label>
              <input
                {...venueForm.register('capacity')}
                type="number"
                placeholder="1000"
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={createVenueMutation.isPending}
              className="w-full rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {createVenueMutation.isPending ? 'Menyimpan Venue...' : 'Simpan Venue Baru'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Payout Request */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={payoutForm.handleSubmit(handlePayoutSubmit)}
            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowPayoutModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Pengajuan Payout Sales</h3>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Bank Tujuan</label>
              <select
                {...payoutForm.register('bankCode')}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              >
                <option value="BCA">Bank BCA</option>
                <option value="MANDIRI">Bank Mandiri</option>
                <option value="BNI">Bank BNI</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Nomor Rekening</label>
              <input
                {...payoutForm.register('bankAccountNumber')}
                type="text"
                placeholder="1234567890"
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Nominal Penarikan (Rp)</label>
              <input
                {...payoutForm.register('amount')}
                type="number"
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={createPayoutMutation.isPending}
              className="w-full rounded-xl bg-purple-600 py-3 text-xs font-bold text-white transition-colors hover:bg-purple-700 disabled:opacity-50"
            >
              {createPayoutMutation.isPending ? 'Mengajukan Payout...' : 'Kirim Pengajuan Payout →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Seat Map Form */}
      {showSeatMapModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={seatMapForm.handleSubmit(handleSeatMapSubmit)}
            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowSeatMapModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Buat Seat Map Template</h3>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Venue</label>
              <select
                {...seatMapForm.register('venueId')}
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Jumlah Baris</label>
                <input
                  {...seatMapForm.register('rows')}
                  type="number"
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Jumlah Kolom</label>
                <input
                  {...seatMapForm.register('cols')}
                  type="number"
                  className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={createSeatMapMutation.isPending}
              className="w-full rounded-xl bg-indigo-600 py-3 text-xs font-bold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {createSeatMapMutation.isPending ? 'Membuat Template...' : 'Simpan Seat Map Template'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Gate Modal */}
      {showGateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleGateSubmit}
            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowGateModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrasi Gate Entrance</h3>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Nama Pintu Gate</label>
              <input
                type="text"
                placeholder="Contoh: Gate Utama Utara"
                value={gateName}
                onChange={(e) => setGateName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={registerGateMutation.isPending}
              className="w-full rounded-xl bg-blue-600 py-3 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {registerGateMutation.isPending ? 'Mendaftarkan Gate...' : 'Registrasi Entry Gate →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Vendor Modal */}
      {showVendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleVendorSubmit}
            className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowVendorModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Registrasi Tenant Vendor</h3>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Nama Merchant Booth</label>
              <input
                type="text"
                placeholder="Contoh: Kopi Kenangan Booth A"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">Email Owner Merchant</label>
              <input
                type="email"
                placeholder="owner@vendor.com"
                value={vendorEmail}
                onChange={(e) => setVendorEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={registerVendorMutation.isPending}
              className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {registerVendorMutation.isPending ? 'Mendaftarkan Vendor...' : 'Daftarkan Vendor Merchant →'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default OrganizerDashboardPage;
