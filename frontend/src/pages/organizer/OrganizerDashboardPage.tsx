import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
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
  useEventAttendees,
  useCreatePayout,
  useOrganizerPayouts,
  useRegisterGate,
  useEventGates,
  useRegisterVendor,
  useOrganizerVendors,
  useCreateSeatMap,
  useVenueSeatMaps,
  useBulkCreateSeats,
  useEventCategories,
  useCreateTicketCategory,
  useDeleteTicketCategory,
  useEventSchedules,
  useCreateEventSchedule,
  useDeleteEventSchedule,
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
  Calendar, Plus, DollarSign, Users,
  Building2, Shield, Store, Grid3X3, AlertCircle, X,
  ChevronLeft, ChevronRight, LayoutDashboard, Ticket, Clock,
  Trash2
} from 'lucide-react';

const getDefaultStartAt = () => new Date(Date.now() + 86400000).toISOString().slice(0, 16);
const getDefaultEndAt = () => new Date(Date.now() + 172800000).toISOString().slice(0, 16);

type OrganizerTab = 'overview' | 'events' | 'tickets' | 'venues' | 'seats' | 'gates' | 'vendors' | 'attendees' | 'payouts';

export const OrganizerDashboardPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as OrganizerTab | null;
  const activeTab: OrganizerTab = (rawTab && [
    'overview', 'events', 'tickets', 'venues', 'seats', 'gates', 'vendors', 'attendees', 'payouts'
  ].includes(rawTab)) ? rawTab : 'overview';

  const setActiveTab = (tab: OrganizerTab) => {
    if (tab === 'overview') {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('tab');
      setSearchParams(nextParams);
    } else {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('tab', tab);
      setSearchParams(nextParams);
    }
  };

  // Events pagination & selection
  const [eventPage, setEventPage] = useState(1);
  const [attendeesPage] = useState(1);
  const [payoutPage] = useState(1);
  const [selectedEventId, setSelectedEventId] = useState<string>('');

  // Modals state
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [showCreateVenueModal, setShowCreateVenueModal] = useState(false);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [showSeatMapModal, setShowSeatMapModal] = useState(false);
  const [showGateModal, setShowGateModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [showCreateScheduleModal, setShowCreateScheduleModal] = useState(false);
  const [showBulkSeatsModal, setShowBulkSeatsModal] = useState(false);

  // Queries
  const { data: eventsData, isLoading: isEventsLoading } = useOrganizerEvents(eventPage, 10);
  const { data: venuesData, isLoading: isVenuesLoading } = useVenues(1, 20);

  const events = eventsData?.data ?? [];
  const eventsPagination = eventsData?.pagination;
  const venues = venuesData?.data ?? [];

  // Active event ID selection for Analytics & Sales
  const activeEventId = selectedEventId || (events.length > 0 ? events[0].id : '');
  const activeEvent = events.find((e) => e.id === activeEventId) || (events.length > 0 ? events[0] : null);

  const { data: salesReport } = useEventSalesReport(activeEventId);
  const { data: analytics } = useEventAnalytics(activeEventId);
  const { data: attendeesData, isLoading: isAttendeesLoading } = useEventAttendees(activeEventId, attendeesPage, 15);
  const { data: categoriesData, isLoading: isCategoriesLoading } = useEventCategories(activeEventId);
  const { data: schedulesData, isLoading: isSchedulesLoading } = useEventSchedules(activeEventId);
  const { data: gatesData, isLoading: isGatesLoading } = useEventGates(activeEventId);
  const { data: vendorsData, isLoading: isVendorsLoading } = useOrganizerVendors();
  const { data: payoutsData, isLoading: isPayoutsLoading } = useOrganizerPayouts(payoutPage, 10);
  const { data: venueSeatMaps } = useVenueSeatMaps(activeEvent?.venueId || (venues.length > 0 ? venues[0].id : ''));

  // Mutations
  const createEventMutation = useCreateEvent();
  const updateEventMutation = useUpdateEvent();
  const createVenueMutation = useCreateVenue();
  const createPayoutMutation = useCreatePayout();
  const createSeatMapMutation = useCreateSeatMap();
  const registerGateMutation = useRegisterGate();
  const registerVendorMutation = useRegisterVendor();
  const createCategoryMutation = useCreateTicketCategory();
  const deleteCategoryMutation = useDeleteTicketCategory();
  const createScheduleMutation = useCreateEventSchedule();
  const deleteScheduleMutation = useDeleteEventSchedule();
  const bulkCreateSeatsMutation = useBulkCreateSeats();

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
      amount: 100000,
    },
  });

  useEffect(() => {
    if (activeEventId) {
      payoutForm.setValue('eventId', activeEventId);
    }
  }, [activeEventId, payoutForm]);

  const seatMapForm = useForm<CreateSeatMapFormValues>({
    resolver: zodResolver(createSeatMapSchema) as any,
    defaultValues: {
      venueId: venues.length > 0 ? venues[0].id : '',
      rows: 10,
      cols: 10,
    },
  });

  // Ticket category form state
  const [catName, setCatName] = useState('VIP Seated');
  const [catDesc, setCatDesc] = useState('Akses baris depan panggung');
  const [catPrice, setCatPrice] = useState(500000);
  const [catCapacity, setCatCapacity] = useState(100);

  // Schedule form state
  const [schedName, setSchedName] = useState('Opening Ceremony');
  const [schedStart, setSchedStart] = useState(getDefaultStartAt());
  const [schedEnd, setSchedEnd] = useState(getDefaultEndAt());

  // Bulk seats state
  const [bulkSeatMapId, setBulkSeatMapId] = useState('');
  const [bulkRow, setBulkRow] = useState('A');
  const [bulkCount, setBulkCount] = useState(10);
  const [bulkCatId, setBulkCatId] = useState('');

  // Gate state
  const [gateName, setGateName] = useState('Gate 1 - Pintu Utama');

  // Vendor state
  const [vendorName, setVendorName] = useState('Food Stall Alpha');
  const [vendorEmail, setVendorEmail] = useState('');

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

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !catName.trim()) return;

    createCategoryMutation.mutate({
      eventId: activeEventId,
      payload: {
        name: catName.trim(),
        description: catDesc.trim(),
        price: Number(catPrice),
        capacity: Number(catCapacity),
      },
    }, {
      onSuccess: () => {
        setShowCreateCategoryModal(false);
        setCatName('');
        setCatDesc('');
      },
    });
  };

  const handleCreateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !schedName.trim()) return;

    createScheduleMutation.mutate({
      eventId: activeEventId,
      payload: {
        name: schedName.trim(),
        startTime: new Date(schedStart).toISOString(),
        endTime: new Date(schedEnd).toISOString(),
      },
    }, {
      onSuccess: () => {
        setShowCreateScheduleModal(false);
        setSchedName('');
      },
    });
  };

  const handleBulkCreateSeats = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !bulkSeatMapId) return;

    const seats = Array.from({ length: Number(bulkCount) }, (_, i) => ({
      row: bulkRow.toUpperCase().trim(),
      number: i + 1,
      categoryId: bulkCatId || undefined,
      status: 'AVAILABLE',
    }));

    bulkCreateSeatsMutation.mutate({
      eventId: activeEventId,
      payload: {
        seatMapId: bulkSeatMapId,
        seats,
      },
    }, {
      onSuccess: () => {
        setShowBulkSeatsModal(false);
      },
    });
  };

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

  // Calculate overall metrics
  const totalSalesOverall = salesReport?.totalSales ?? 0;
  const ticketsSoldOverall = salesReport?.ticketsSold ?? 0;
  const totalAttendeesOverall = analytics?.checkInCount ?? 0;
  const targetCapacityOverall = salesReport?.targetCapacity ?? 0;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8 py-6">
      {/* Organizer Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 p-6 sm:p-8 text-white shadow-xl shadow-red-500/10">
        <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2.5">
              <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-black uppercase tracking-wider backdrop-blur-md">
                🏢 Portal Pengelola Event
              </span>
              <span className="text-xs text-white/80">· Pusat Kontrol Acara Belakang Layar</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              Organizer Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
              Atur seluruh siklus event Anda mulai dari venue, kategori tiket, denah kursi, jadwal sesi, pintu gate, tenant vendor, laporan pengunjung, hingga pencairan saldo (payout).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowCreateEventModal(true)}
              className="flex items-center space-x-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-black text-red-600 shadow-md transition hover:bg-amber-50"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Event Baru</span>
            </button>
            <button
              onClick={() => setShowPayoutModal(true)}
              className="flex items-center space-x-1.5 rounded-2xl bg-red-950/40 px-4 py-2.5 text-xs font-black text-amber-200 backdrop-blur-md transition hover:bg-red-950/60"
            >
              <DollarSign className="h-4 w-4" />
              <span>Ajukan Payout</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Tab Navigation */}
      <div className="flex items-center space-x-2 overflow-x-auto pb-2 scrollbar-none">
        {[
          { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
          { id: 'events', label: 'Event', icon: Calendar },
          { id: 'tickets', label: 'Tiket & Jadwal', icon: Ticket },
          { id: 'venues', label: 'Venue & Denah', icon: Building2 },
          { id: 'seats', label: 'Atur Kursi', icon: Grid3X3 },
          { id: 'gates', label: 'Pintu Gate', icon: Shield },
          { id: 'vendors', label: 'Tenant Vendor', icon: Store },
          { id: 'attendees', label: 'Pengunjung', icon: Users },
          { id: 'payouts', label: 'Pencairan Dana', icon: DollarSign },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as OrganizerTab)}
              className={`flex items-center space-x-2 whitespace-nowrap rounded-2xl px-4 py-2.5 text-xs font-black transition-all ${
                isActive
                  ? 'bg-red-600 text-white shadow-md shadow-red-500/20'
                  : 'border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Global Event Selector (if event exists) */}
      {events.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300">
              <Calendar className="h-5 w-5" />
            </div>
            <div>
              <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] uppercase tracking-wider">
                Event yang Sedang Dikelola:
              </span>
              <p className="text-sm font-black text-[#2c1710] dark:text-[#fff8eb]">
                {activeEvent?.title}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <select
              value={activeEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fff8eb]"
            >
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} ({e.status})
                </option>
              ))}
            </select>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${
              activeEvent?.status === 'PUBLISHED'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300'
                : activeEvent?.status === 'COMPLETED'
                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/90 dark:text-blue-300'
                : activeEvent?.status === 'CANCELLED'
                ? 'bg-red-100 text-red-800 dark:bg-red-950/90 dark:text-red-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/90 dark:text-amber-300'
            }`}>
              {activeEvent?.status}
            </span>
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW / RINGKASAN */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* 4 Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-bold uppercase tracking-wider">Total Event Saya</span>
                <Calendar className="h-5 w-5 text-amber-500" />
              </div>
              <p className="text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                {events.length}
              </p>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Event di bawah akun organizer</p>
            </div>

            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-bold uppercase tracking-wider">Tiket Terjual</span>
                <Ticket className="h-5 w-5 text-rose-500" />
              </div>
              <p className="text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                {ticketsSoldOverall.toLocaleString('id-ID')}
              </p>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Kapasitas: {targetCapacityOverall.toLocaleString('id-ID')} kursi
              </p>
            </div>

            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-bold uppercase tracking-wider">Total Pendapatan Tiket</span>
                <DollarSign className="h-5 w-5 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
                {formatCurrency(totalSalesOverall)}
              </p>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Gross revenue tiket lunas</p>
            </div>

            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-bold uppercase tracking-wider">Pengunjung Hadir</span>
                <Users className="h-5 w-5 text-indigo-500" />
              </div>
              <p className="text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                {totalAttendeesOverall.toLocaleString('id-ID')}
              </p>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Check-in: {(analytics?.checkInPercentage ?? 0).toFixed(1)}%
              </p>
            </div>
          </div>

          {/* Live Active Event Operational Command Panel */}
          {activeEvent && (
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#ebdcc4]/60 dark:border-[#381015] pb-4">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                    Rapor Performa Event Aktif
                  </span>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {activeEvent.title}
                  </h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Venue: {activeEvent.venue?.name || 'Belum dipilih'} · Mulai: {new Date(activeEvent.startAt).toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-black uppercase ${
                    activeEvent.status === 'PUBLISHED'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                      : activeEvent.status === 'COMPLETED'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      : activeEvent.status === 'CANCELLED'
                      ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                  }`}>
                    Status: {activeEvent.status}
                  </span>
                </div>
              </div>

              {/* Progress Indicators */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-2xl border border-[#ebdcc4]/80 bg-[#fffdf8] p-4 dark:border-[#45141b] dark:bg-[#200c10]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#5a3825] dark:text-[#decbaa]">Keterisian Kursi Penonton</span>
                    <span className="font-black text-rose-600 dark:text-rose-400">
                      {targetCapacityOverall > 0 ? ((ticketsSoldOverall / targetCapacityOverall) * 100).toFixed(1) : 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#ebdcc4]/60 dark:bg-[#381015]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-red-600 to-rose-500 transition-all duration-500"
                      style={{
                        width: `${Math.min(targetCapacityOverall > 0 ? (ticketsSoldOverall / targetCapacityOverall) * 100 : 0, 100)}%`
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                    {ticketsSoldOverall} dari {targetCapacityOverall} tiket telah dibeli oleh pengunjung.
                  </p>
                </div>

                <div className="space-y-2 rounded-2xl border border-[#ebdcc4]/80 bg-[#fffdf8] p-4 dark:border-[#45141b] dark:bg-[#200c10]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#5a3825] dark:text-[#decbaa]">Tingkat Check-in Pengunjung di Gate</span>
                    <span className="font-black text-indigo-600 dark:text-indigo-400">
                      {(analytics?.checkInPercentage ?? 0).toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#ebdcc4]/60 dark:bg-[#381015]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-blue-500 transition-all duration-500"
                      style={{
                        width: `${Math.min(analytics?.checkInPercentage ?? 0, 100)}%`
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                    {totalAttendeesOverall} tiket telah divalidasi scanner QR di pintu masuk gate.
                  </p>
                </div>
              </div>

              {/* Sub-Operations Metrics */}
              <div className="grid gap-3 sm:grid-cols-3 text-xs">
                <div className="flex items-center space-x-3 rounded-2xl bg-amber-500/10 p-3.5 dark:bg-amber-500/15">
                  <Store className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7a5c48] dark:text-[#decbaa]">Omset Booth Tenant Vendor</span>
                    <p className="font-black text-[#2c1710] dark:text-[#fff8eb]">{formatCurrency(analytics?.vendorGrossRevenue || 0)}</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 rounded-2xl bg-rose-500/10 p-3.5 dark:bg-rose-500/15">
                  <Shield className="h-5 w-5 text-rose-600 dark:text-rose-400 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7a5c48] dark:text-[#decbaa]">Pintu Masuk (Gate)</span>
                    <p className="font-black text-[#2c1710] dark:text-[#fff8eb]">{(gatesData || []).length} Pintu Terdaftar</p>
                  </div>
                </div>
                <div className="flex items-center space-x-3 rounded-2xl bg-emerald-500/10 p-3.5 dark:bg-emerald-500/15">
                  <Clock className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7a5c48] dark:text-[#decbaa]">Jadwal Rundown Sesi</span>
                    <p className="font-black text-[#2c1710] dark:text-[#fff8eb]">{(schedulesData || []).length} Sesi Terjadwal</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Pusat Kontrol Navigasi Modul Organizer */}
          <div>
            <div className="mb-3">
              <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                Pusat Kerja & Pengelolaan Acara
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Pilih modul kerja untuk mengelola aset, kapasitas, tier tiket, merchant, dan keuangan acara.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <button
                onClick={() => setActiveTab('events')}
                className="group flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 text-left shadow-xs transition hover:border-orange-400 hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d]"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-500/15 text-orange-600">
                    <Calendar className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] group-hover:text-orange-600">
                    1. Kelola Status Event
                  </h4>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                    Daftar seluruh event, ubah status ke DRAFT, PUBLISHED, COMPLETED, atau CANCELLED.
                  </p>
                </div>
                <div className="mt-4 flex items-center space-x-1 text-xs font-bold text-orange-600">
                  <span>Buka Event →</span>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('tickets')}
                className="group flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 text-left shadow-xs transition hover:border-rose-400 hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d]"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-600">
                    <Ticket className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] group-hover:text-rose-600">
                    2. Tier Tiket & Sesi Rundown
                  </h4>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                    Atur tier harga tiket (VIP, Regular, Festival) beserta rundown sesi penampilan konser.
                  </p>
                </div>
                <div className="mt-4 flex items-center space-x-1 text-xs font-bold text-rose-600">
                  <span>Buka Tiket & Sesi →</span>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('venues')}
                className="group flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 text-left shadow-xs transition hover:border-red-400 hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d]"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-red-500/15 text-red-600">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] group-hover:text-red-600">
                    3. Master Venue & Denah Kursi
                  </h4>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                    Kelola data gedung, alamat, kapasitas total, dan template baris/kolom seat map.
                  </p>
                </div>
                <div className="mt-4 flex items-center space-x-1 text-xs font-bold text-red-600">
                  <span>Buka Venue & Denah →</span>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('gates')}
                className="group flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 text-left shadow-xs transition hover:border-blue-400 hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d]"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-500/15 text-blue-600">
                    <Shield className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] group-hover:text-blue-600">
                    4. Pintu Masuk (Gate Access)
                  </h4>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                    Daftarkan gerbang pintu masuk acara untuk scanner QR validasi tiket dan offline sync.
                  </p>
                </div>
                <div className="mt-4 flex items-center space-x-1 text-xs font-bold text-blue-600">
                  <span>Buka Pintu Gate →</span>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('vendors')}
                className="group flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 text-left shadow-xs transition hover:border-amber-400 hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d]"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600">
                    <Store className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] group-hover:text-amber-600">
                    5. Tenant & Merchant Vendor
                  </h4>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                    Daftarkan merchant tenant makanan & cinderamata untuk ekosistem transaksi cashless.
                  </p>
                </div>
                <div className="mt-4 flex items-center space-x-1 text-xs font-bold text-amber-600">
                  <span>Buka Tenant Vendor →</span>
                </div>
              </button>

              <button
                onClick={() => setActiveTab('payouts')}
                className="group flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 text-left shadow-xs transition hover:border-emerald-400 hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d]"
              >
                <div className="space-y-2">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600">
                    <DollarSign className="h-5 w-5" />
                  </div>
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] group-hover:text-emerald-600">
                    6. Pencairan Saldo (Payout)
                  </h4>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                    Cairkan hasil penjualan tiket ke rekening bank terdaftar Anda (minimal Rp100.000).
                  </p>
                </div>
                <div className="mt-4 flex items-center space-x-1 text-xs font-bold text-emerald-600">
                  <span>Buka Payout Dana →</span>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EVENTS MANAGEMENT */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Daftar Event Milik Organizer</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Kelola status publikasi, venue, dan detail acara Anda.</p>
            </div>
            <button
              onClick={() => setShowCreateEventModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
            >
              <Plus className="h-4 w-4" />
              <span>Buat Event Baru</span>
            </button>
          </div>

          {isEventsLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-3xl bg-[#ebdcc4]/40 dark:bg-[#381015]/40" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-12 text-center text-sm text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
              Belum ada event yang dibuat. Klik tombol "Buat Event Baru" di atas untuk mulai membuat konser/acara pertama Anda!
            </div>
          ) : (
            <div className="grid gap-4">
              {events.map((event) => (
                <div
                  key={event.id}
                  className={`flex flex-col gap-4 rounded-3xl border p-5 shadow-xs transition sm:flex-row sm:items-center sm:justify-between ${
                    event.id === activeEventId
                      ? 'border-red-400 bg-rose-50/40 dark:border-red-900 dark:bg-red-950/20'
                      : 'border-[#ebdcc4] bg-[#fffdfa] dark:border-[#381015] dark:bg-[#1a0a0d]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2.5">
                      <h4 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">{event.title}</h4>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                        event.status === 'PUBLISHED'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : event.status === 'COMPLETED'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                          : event.status === 'CANCELLED'
                          ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}>
                        {event.status}
                      </span>
                      {event.id === activeEventId && (
                        <span className="rounded-full bg-red-600 px-2 py-0.5 text-[9px] font-black text-white">
                          AKTIF
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      Venue: {event.venue?.name || event.venueId} · Mulai: {new Date(event.startAt).toLocaleDateString('id-ID')} {new Date(event.startAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    <p className="text-xs text-[#5a3825] dark:text-[#d3bca0] line-clamp-1">
                      {event.description}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Status Toggle Buttons */}
                    {event.status === 'DRAFT' && (
                      <button
                        onClick={() => updateEventMutation.mutate({ eventId: event.id, payload: { status: 'PUBLISHED' } })}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Publikasikan
                      </button>
                    )}
                    {event.status === 'PUBLISHED' && (
                      <button
                        onClick={() => updateEventMutation.mutate({ eventId: event.id, payload: { status: 'COMPLETED' } })}
                        className="rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        Tandai Selesai
                      </button>
                    )}
                    {event.status !== 'CANCELLED' && event.status !== 'COMPLETED' && (
                      <button
                        onClick={() => {
                          if (confirm('Yakin ingin membatalkan event ini?')) {
                            updateEventMutation.mutate({ eventId: event.id, payload: { status: 'CANCELLED' } });
                          }
                        }}
                        className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        Batalkan
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedEventId(event.id)}
                      className="rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-1.5 text-xs font-bold text-[#5a3825] hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
                    >
                      Pilih Event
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
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] text-[#5a3825] disabled:opacity-40 dark:border-[#45141b] dark:text-[#decbaa]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Halaman {eventPage} dari {eventsPagination.totalPages}
              </span>
              <button
                onClick={() => setEventPage((p) => Math.min(eventsPagination.totalPages, p + 1))}
                disabled={eventPage >= eventsPagination.totalPages}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] text-[#5a3825] disabled:opacity-40 dark:border-[#45141b] dark:text-[#decbaa]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TICKETS & SCHEDULES */}
      {activeTab === 'tickets' && (
        <div className="space-y-8">
          {/* Ticket Categories Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Kategori & Tier Tiket ({categoriesData?.length ?? 0})
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Atur nama tier (VIP, Regular, Festival), harga jual, dan kuota tiket untuk event: {activeEvent?.title}.
                </p>
              </div>
              <button
                onClick={() => setShowCreateCategoryModal(true)}
                className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Kategori Tiket</span>
              </button>
            </div>

            {isCategoriesLoading ? (
              <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
            ) : !categoriesData || categoriesData.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                Belum ada tier tiket. Tambahkan kategori seperti VIP atau Regular agar penonton dapat membeli tiket!
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {categoriesData.map((cat: any) => (
                  <div key={cat.id} className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">{cat.name}</h4>
                      <button
                        onClick={() => {
                          if (confirm(`Hapus kategori tiket "${cat.name}"?`)) {
                            deleteCategoryMutation.mutate({ eventId: activeEventId, categoryId: cat.id });
                          }
                        }}
                        title="Hapus Kategori"
                        className="text-red-500 hover:text-red-700 p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(cat.price)}
                    </p>
                    <div className="flex items-center justify-between text-xs text-[#7a5c48] dark:text-[#decbaa] border-t border-[#ebdcc4]/60 dark:border-[#381015] pt-2">
                      <span>Kapasitas: {cat.capacity}</span>
                      <span>Tersedia: {cat.available}</span>
                    </div>
                    {cat.description && (
                      <p className="text-xs text-[#5a3825] dark:text-[#d3bca0]">{cat.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Event Schedules Section */}
          <div className="space-y-4 border-t border-[#ebdcc4] dark:border-[#381015] pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Jadwal Sesi Rundown Acara ({schedulesData?.length ?? 0})
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Atur sesi penampilan panggung konser / multi-session rundown untuk pengunjung.
                </p>
              </div>
              <button
                onClick={() => setShowCreateScheduleModal(true)}
                className="flex items-center space-x-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-amber-700"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Sesi Rundown</span>
              </button>
            </div>

            {isSchedulesLoading ? (
              <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
            ) : !schedulesData || schedulesData.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                Belum ada sesi rundown acara yang diatur.
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {schedulesData.map((sched: any) => (
                  <div key={sched.id} className="flex items-center justify-between rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
                    <div className="space-y-0.5">
                      <div className="flex items-center space-x-2">
                        <Clock className="h-4 w-4 text-amber-600" />
                        <h4 className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">{sched.name}</h4>
                      </div>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        {new Date(sched.startTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} - {new Date(sched.endTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        if (confirm(`Hapus jadwal "${sched.name}"?`)) {
                          deleteScheduleMutation.mutate({ eventId: activeEventId, scheduleId: sched.id });
                        }
                      }}
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: VENUES & SEAT MAPS */}
      {activeTab === 'venues' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Master Venue Acara ({venues.length})</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Daftar lokasi venue fisik tempat event berlangsung beserta kapasitasnya.</p>
            </div>
            <button
              onClick={() => setShowCreateVenueModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Venue Baru</span>
            </button>
          </div>

          {isVenuesLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-24 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ))}
            </div>
          ) : venues.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-12 text-center text-sm text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
              Belum ada venue terdaftar. Silakan tambahkan venue terlebih dahulu.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {venues.map((v) => (
                <div key={v.id} className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">{v.name}</h4>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-black text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                      Kapasitas: {v.capacity.toLocaleString('id-ID')}
                    </span>
                  </div>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">{v.address}</p>
                </div>
              ))}
            </div>
          )}

          {/* Seat Map Template Generator */}
          <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">Template Denah Kursi (Seat Map)</h4>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Buat denah baris dan kolom untuk venue yang Anda kelola.</p>
              </div>
              <button
                onClick={() => setShowSeatMapModal(true)}
                className="flex items-center space-x-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-amber-700"
              >
                <Plus className="h-4 w-4" />
                <span>Buat Template Denah</span>
              </button>
            </div>

            {venueSeatMaps && venueSeatMaps.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {venueSeatMaps.map((sm: any) => (
                  <div key={sm.id} className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-4 text-xs dark:border-[#45141b] dark:bg-[#200c10]">
                    <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Denah {sm.rows} Baris × {sm.cols} Kolom</span>
                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">ID: {sm.id}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Belum ada template denah kursi untuk venue ini.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: SEAT ALLOCATION */}
      {activeTab === 'seats' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                Pengaturan Kursi Event: {activeEvent?.title}
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Generate kursi (misal baris A nomor 1 s/d 10) dan pasangkan dengan Kategori Tiket untuk event ini.
              </p>
            </div>
            <button
              onClick={() => setShowBulkSeatsModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
            >
              <Plus className="h-4 w-4" />
              <span>Bulk Generate Kursi</span>
            </button>
          </div>

          <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
            <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">Struktur Penomoran Kursi</h4>
            <div className="rounded-2xl bg-amber-500/10 p-4 text-xs text-[#5a3825] dark:text-[#decbaa] leading-relaxed">
              <p className="font-bold mb-1">Panduan Pengaturan Kursi Penonton:</p>
              <p>1. Kursi diatur per baris huruf (A, B, C...) dan nomor berurutan (1, 2, 3...).</p>
              <p>2. Hubungkan baris kursi dengan Kategori Tiket (contoh Baris A = VIP, Baris B = Regular).</p>
              <p>3. Visitor nantinya akan memilih kursi ini pada layar denah saat memesan tiket.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: GATES MANAGEMENT */}
      {activeTab === 'gates' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                Manajemen Pintu Masuk (Gate Access Control)
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Daftarkan pintu masuk event. Gate digunakan oleh petugas scanner Gate Staff untuk memvalidasi QR tiket pengunjung.
              </p>
            </div>
            <button
              onClick={() => setShowGateModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
            >
              <Plus className="h-4 w-4" />
              <span>Daftarkan Gate Baru</span>
            </button>
          </div>

          {isGatesLoading ? (
            <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
          ) : !gatesData || gatesData.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
              Belum ada pintu gate terdaftar untuk event ini. Klik tombol di atas untuk mendaftarkan Gate 1, Gate 2, dll.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {gatesData.map((gate: any) => (
                <div key={gate.id} className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Shield className="h-5 w-5 text-red-600" />
                      <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{gate.name}</h4>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      AKTIF
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">ID Gate: {gate.id}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 7: VENDORS MANAGEMENT */}
      {activeTab === 'vendors' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                Tenant Vendor & Booth Merchant ({vendorsData?.length ?? 0})
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Daftarkan merchant penjual makanan, minuman, & cinderamata yang beroperasi di arena event Anda.
              </p>
            </div>
            <button
              onClick={() => setShowVendorModal(true)}
              className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
            >
              <Plus className="h-4 w-4" />
              <span>Daftarkan Vendor Baru</span>
            </button>
          </div>

          {isVendorsLoading ? (
            <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
          ) : !vendorsData || vendorsData.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
              Belum ada vendor terdaftar.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {vendorsData.map((vendor: any) => (
                <div key={vendor.id} className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Store className="h-5 w-5 text-amber-600" />
                      <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{vendor.name}</h4>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                      TERVERIFIKASI
                    </span>
                  </div>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">ID: {vendor.id}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 8: ATTENDEES & SALES REPORT */}
      {activeTab === 'attendees' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
              Daftar Peserta / Pengunjung (Attendees)
            </h3>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
              Data pengunjung yang telah membeli tiket untuk event: {activeEvent?.title}.
            </p>
          </div>

          {isAttendeesLoading ? (
            <div className="h-48 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
          ) : !attendeesData?.data || attendeesData.data.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-12 text-center text-sm text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
              Belum ada tiket yang terjual untuk event ini.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#ebdcc4] bg-amber-500/5 text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                  <tr>
                    <th className="p-4 font-black">ID Tiket</th>
                    <th className="p-4 font-black">Nama Peserta</th>
                    <th className="p-4 font-black">Email</th>
                    <th className="p-4 font-black">Kategori</th>
                    <th className="p-4 font-black">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebdcc4]/60 dark:divide-[#381015]">
                  {attendeesData.data.map((att: any) => (
                    <tr key={att.id} className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10">
                      <td className="p-4 font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">{att.ticketCode || att.id.slice(0, 8)}</td>
                      <td className="p-4 font-bold text-[#2c1710] dark:text-[#fff8eb]">{att.userName || 'Pengunjung'}</td>
                      <td className="p-4 text-[#7a5c48] dark:text-[#decbaa]">{att.userEmail || '-'}</td>
                      <td className="p-4 font-semibold text-[#2c1710] dark:text-[#fff8eb]">{att.categoryName || '-'}</td>
                      <td className="p-4">
                        <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          att.status === 'USED'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        }`}>
                          {att.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 9: PAYOUT SETTLEMENT */}
      {activeTab === 'payouts' && (
        <div className="space-y-6">
          {/* Payout Summary Card */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-emerald-300 bg-emerald-50/50 p-6 shadow-xs dark:border-emerald-900/60 dark:bg-emerald-950/20">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                Saldo Penjualan Event Tersedia
              </span>
              <p className="text-3xl font-black text-emerald-700 dark:text-emerald-400 mt-1">
                {formatCurrency(totalSalesOverall)}
              </p>
              <p className="text-xs text-emerald-600 dark:text-emerald-300 mt-0.5">
                Minimal penarikan dana payout adalah Rp100.000.
              </p>
            </div>
            <button
              onClick={() => setShowPayoutModal(true)}
              className="flex items-center space-x-1.5 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-black text-white shadow-md hover:bg-emerald-700 transition"
            >
              <DollarSign className="h-4 w-4" />
              <span>Aju Penarikan Dana Payout</span>
            </button>
          </div>

          {/* Payout History Table */}
          <div className="space-y-3">
            <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Riwayat Pengajuan Payout</h3>

            {isPayoutsLoading ? (
              <div className="h-32 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
            ) : !payoutsData?.data || payoutsData.data.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                Belum ada permohonan pencairan dana payout.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#ebdcc4] bg-amber-500/5 text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                    <tr>
                      <th className="p-4 font-black">ID Payout</th>
                      <th className="p-4 font-black">Nominal</th>
                      <th className="p-4 font-black">Bank Tujuan</th>
                      <th className="p-4 font-black">Nomor Rekening</th>
                      <th className="p-4 font-black">Status</th>
                      <th className="p-4 font-black">Waktu Pengajuan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebdcc4]/60 dark:divide-[#381015]">
                    {payoutsData.data.map((payout: any) => (
                      <tr key={payout.id}>
                        <td className="p-4 font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">{payout.id.slice(0, 8)}</td>
                        <td className="p-4 font-black text-emerald-600 dark:text-emerald-400">{formatCurrency(payout.amount)}</td>
                        <td className="p-4 font-bold">{payout.destinationBank}</td>
                        <td className="p-4 font-mono">{payout.destinationAccount}</td>
                        <td className="p-4">
                          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                            payout.status === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                              : payout.status === 'FAILED'
                              ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                          }`}>
                            {payout.status}
                          </span>
                        </td>
                        <td className="p-4 text-[#7a5c48] dark:text-[#decbaa]">{new Date(payout.createdAt).toLocaleString('id-ID')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODALS ================= */}

      {/* Modal: Create Event */}
      {showCreateEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={eventForm.handleSubmit(handleCreateEventSubmit)}
            className="relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowCreateEventModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Buat Event Acara Baru</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Judul Event</label>
              <input
                {...eventForm.register('title')}
                type="text"
                placeholder="Contoh: RamaiFest Music 2026"
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
              {eventForm.formState.errors.title && (
                <p className="text-[11px] text-red-500">{eventForm.formState.errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Deskripsi Event</label>
              <textarea
                {...eventForm.register('description')}
                rows={3}
                placeholder="Penjelasan ringkas acara..."
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Pilih Venue</label>
              <select
                {...eventForm.register('venueId')}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="">-- Pilih Venue --</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>{v.name} (Kapasitas: {v.capacity})</option>
                ))}
              </select>
              {eventForm.formState.errors.venueId && (
                <p className="text-[11px] text-red-500">{eventForm.formState.errors.venueId.message}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Waktu Mulai</label>
                <input
                  {...eventForm.register('startAt')}
                  type="datetime-local"
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Waktu Selesai</label>
                <input
                  {...eventForm.register('endAt')}
                  type="datetime-local"
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={createEventMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50"
            >
              {createEventMutation.isPending ? 'Menyimpan Event...' : 'Simpan & Daftarkan Event →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Create Ticket Category */}
      {showCreateCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateCategory}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowCreateCategoryModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tambah Kategori Tiket</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Kategori</label>
              <input
                type="text"
                placeholder="Contoh: VIP Seated / Festival"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Harga Tiket (Rp)</label>
              <input
                type="number"
                value={catPrice}
                onChange={(e) => setCatPrice(Number(e.target.value))}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kuota Kapasitas</label>
              <input
                type="number"
                value={catCapacity}
                onChange={(e) => setCatCapacity(Number(e.target.value))}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Deskripsi / Fasilitas</label>
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Akses baris depan..."
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={createCategoryMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50"
            >
              {createCategoryMutation.isPending ? 'Menyimpan...' : 'Simpan Kategori Tiket →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Create Schedule */}
      {showCreateScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateSchedule}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowCreateScheduleModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tambah Sesi Rundown</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Sesi Acara</label>
              <input
                type="text"
                placeholder="Contoh: Main Concert Session"
                value={schedName}
                onChange={(e) => setSchedName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Mulai Sesi</label>
                <input
                  type="datetime-local"
                  value={schedStart}
                  onChange={(e) => setSchedStart(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Selesai Sesi</label>
                <input
                  type="datetime-local"
                  value={schedEnd}
                  onChange={(e) => setSchedEnd(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={createScheduleMutation.isPending}
              className="w-full rounded-xl bg-amber-600 py-3 text-xs font-black text-white hover:bg-amber-700 transition disabled:opacity-50"
            >
              {createScheduleMutation.isPending ? 'Menyimpan Sesi...' : 'Simpan Sesi Rundown →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Bulk Create Seats */}
      {showBulkSeatsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleBulkCreateSeats}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowBulkSeatsModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Bulk Generate Kursi Event</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Pilih Template Denah</label>
              <select
                value={bulkSeatMapId}
                onChange={(e) => setBulkSeatMapId(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="">-- Pilih Denah Venue --</option>
                {(venueSeatMaps || []).map((sm: any) => (
                  <option key={sm.id} value={sm.id}>Denah ({sm.rows} Baris × {sm.cols} Kolom)</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Label Baris (Huruf)</label>
                <input
                  type="text"
                  placeholder="Contoh: A"
                  value={bulkRow}
                  onChange={(e) => setBulkRow(e.target.value)}
                  required
                  maxLength={2}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jumlah Kursi</label>
                <input
                  type="number"
                  placeholder="10"
                  value={bulkCount}
                  onChange={(e) => setBulkCount(Number(e.target.value))}
                  required
                  min={1}
                  max={50}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kaitkan ke Tier Tiket</label>
              <select
                value={bulkCatId}
                onChange={(e) => setBulkCatId(e.target.value)}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="">-- Tanpa Kategori Tertentu --</option>
                {(categoriesData || []).map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name} ({formatCurrency(c.price)})</option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={bulkCreateSeatsMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50"
            >
              {bulkCreateSeatsMutation.isPending ? 'Membuat Kursi...' : 'Generate Kursi Penonton →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Create Venue */}
      {showCreateVenueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={venueForm.handleSubmit(handleCreateVenueSubmit)}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowCreateVenueModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tambah Master Venue Baru</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Venue</label>
              <input
                {...venueForm.register('name')}
                type="text"
                placeholder="Contoh: Jakarta International Expo"
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Alamat Lokasi</label>
              <input
                {...venueForm.register('address')}
                type="text"
                placeholder="Jl. Benyamin Sueb, Kemayoran..."
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kapasitas Maksimal</label>
              <input
                {...venueForm.register('capacity')}
                type="number"
                placeholder="5000"
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={createVenueMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50"
            >
              {createVenueMutation.isPending ? 'Menyimpan Venue...' : 'Simpan Master Venue →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Seat Map Template */}
      {showSeatMapModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={seatMapForm.handleSubmit(handleSeatMapSubmit)}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowSeatMapModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Buat Template Denah Kursi</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Pilih Venue</label>
              <select
                {...seatMapForm.register('venueId')}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jumlah Baris</label>
                <input
                  {...seatMapForm.register('rows')}
                  type="number"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jumlah Kolom</label>
                <input
                  {...seatMapForm.register('cols')}
                  type="number"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={createSeatMapMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50"
            >
              {createSeatMapMutation.isPending ? 'Membuat Denah...' : 'Simpan Denah Template →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Payout Request */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={payoutForm.handleSubmit(handlePayoutSubmit)}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowPayoutModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Pengajuan Payout Penjualan Event</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Event Terkait</label>
              <select
                {...payoutForm.register('eventId')}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                {events.map((e) => (
                  <option key={e.id} value={e.id}>{e.title}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Bank Tujuan</label>
              <select
                {...payoutForm.register('bankCode')}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="BCA">Bank BCA</option>
                <option value="MANDIRI">Bank Mandiri</option>
                <option value="BRI">Bank BRI</option>
                <option value="BNI">Bank BNI</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nomor Rekening</label>
              <input
                {...payoutForm.register('bankAccountNumber')}
                type="text"
                placeholder="1234567890"
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nominal Penarikan (Min Rp100.000)</label>
              <input
                {...payoutForm.register('amount')}
                type="number"
                min={100000}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            {createPayoutMutation.isError && (
              <div className="rounded-xl bg-red-50 p-3 text-xs text-red-600 dark:bg-red-950/40 dark:text-red-400 flex items-center space-x-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{(createPayoutMutation.error as Error)?.message || 'Gagal mengajukan payout.'}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={createPayoutMutation.isPending}
              className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-black text-white hover:bg-emerald-700 transition disabled:opacity-50"
            >
              {createPayoutMutation.isPending ? 'Mengajukan Payout...' : 'Kirim Permohonan Payout →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Register Gate */}
      {showGateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleGateSubmit}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowGateModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Registrasi Pintu Gate Baru</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Gate</label>
              <input
                type="text"
                placeholder="Contoh: Gate VIP Utara"
                value={gateName}
                onChange={(e) => setGateName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={registerGateMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50"
            >
              {registerGateMutation.isPending ? 'Mendaftarkan Gate...' : 'Registrasi Pintu Gate →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Register Vendor */}
      {showVendorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleVendorSubmit}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowVendorModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Registrasi Tenant Vendor</h3>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Tenant Booth</label>
              <input
                type="text"
                placeholder="Contoh: Kopi Janji Jiwa Booth B"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Email Pemilik Vendor</label>
              <input
                type="email"
                placeholder="vendor@ramai.com"
                value={vendorEmail}
                onChange={(e) => setVendorEmail(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={registerVendorMutation.isPending}
              className="w-full rounded-xl bg-amber-600 py-3 text-xs font-black text-white hover:bg-amber-700 transition disabled:opacity-50"
            >
              {registerVendorMutation.isPending ? 'Mendaftarkan Vendor...' : 'Daftarkan Tenant Vendor →'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default OrganizerDashboardPage;
