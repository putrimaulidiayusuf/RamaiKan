import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import useAuthStore from '../../stores/useAuthStore';
import useThemeStore from '../../stores/useThemeStore';
import {
  useOrganizerEvents,
  useCreateEvent,
  useUpdateEvent,
  useVenues,
  useCreateVenue,
  useUpdateVenue,
  useDeleteVenue,
  useEventSalesReport,
  useEventAnalytics,
  useEventAttendees,
  useCreatePayout,
  useOrganizerPayouts,
  useRegisterGate,
  useDeleteGate,
  useEventGates,
  useRegisterVendor,
  useOrganizerVendors,
  useDeleteOrganizerVendor,
  useCreateSeatMap,
  useVenueSeatMaps,
  useBulkCreateSeats,
  useEventCategories,
  useCreateTicketCategory,
  useUpdateTicketCategory,
  useDeleteTicketCategory,
  useEventSchedules,
  useCreateEventSchedule,
  useUpdateEventSchedule,
  useDeleteEventSchedule,
  useDeleteEvent,
  useOrganizerStaffs,
  useCreateOrganizerStaff,
  useDeleteOrganizerStaff,
  useOrganizerGates,
} from '../../hooks/useOrganizer';
import {
  useOrganizerEventVendors,
  useVendorDirectory,
  useInviteVendorToEvent,
  useReviewVendorApplication,
  useAssignVendorBooth,
} from '../../hooks/useVendor';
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
import { useEventSeats } from '../../hooks/useEvents';
import {
  Calendar, Plus, DollarSign, Users,
  Building2, Shield, Store, Grid3X3, X,
  ChevronLeft, LayoutDashboard, Ticket, Clock,
  Trash2, Menu, Sparkles, Sun, Moon, LogOut,
  Search, Check, CheckCircle2, XCircle, Send, Inbox, MapPin, Maximize2,
  QrCode, Phone, FileText, Megaphone, Image as ImageIcon,
  Smartphone, Copy, UserPlus, Eye, EyeOff, Settings, Edit3, Zap, ExternalLink, Lock,
  FileSpreadsheet,
} from 'lucide-react';
import { exportTicketScanHistoryToExcel } from '../../utils/excelExportHelper';
import { Pagination } from '../../components/common/Pagination';
import organizerService from '../../api/organizerService';
import vendorService from '../../api/vendorService';
import { EventStudioModal, type EventStudioData, toDatetimeLocal, toTimeInputString } from '../../components/organizer/EventStudioModal';
import { ConfirmActionModal } from '../../components/common/ConfirmActionModal';
import { OrganizerPayoutsTab } from '../../components/organizer/OrganizerPayoutsTab';
import { OrganizerPayoutModal } from '../../components/organizer/OrganizerPayoutModal';
import UsageDashboardCard from '../../components/subscription/UsageDashboardCard';
import VenueLocationPicker from '../../components/common/VenueLocationPicker';

const getDefaultStartAt = () => new Date(Date.now() + 86400000).toISOString().slice(0, 16);
const getDefaultEndAt = () => new Date(Date.now() + 172800000).toISOString().slice(0, 16);

type OrganizerTab = 'overview' | 'events' | 'tickets' | 'venues' | 'gates' | 'vendors' | 'payouts';

export const OrganizerDashboardPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const [, setEventsSubTab] = useState<'details' | 'invitations'>('details');

  // Handle backwards-compatible redirect for consolidated tabs (seats -> tickets, attendees -> overview)
  useEffect(() => {
    if (rawTab === 'invitations') {
      const next = new URLSearchParams(searchParams);
      next.set('tab', 'events');
      setSearchParams(next, { replace: true });
      setEventsSubTab('invitations');
    } else if (rawTab === 'seats') {
      const next = new URLSearchParams(searchParams);
      next.set('tab', 'tickets');
      setSearchParams(next, { replace: true });
    } else if (rawTab === 'attendees') {
      const next = new URLSearchParams(searchParams);
      next.delete('tab');
      setSearchParams(next, { replace: true });
    }
  }, [rawTab, searchParams, setSearchParams, setEventsSubTab]);

  const activeTab: OrganizerTab = (rawTab && [
    'overview', 'events', 'tickets', 'venues', 'gates', 'vendors', 'payouts'
  ].includes(rawTab as OrganizerTab))
    ? (rawTab as OrganizerTab)
    : (rawTab === 'seats' ? 'tickets' : 'overview');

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
  const [attendeesPage, setAttendeesPage] = useState(1);
  const [payoutPage, setPayoutPage] = useState(1);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(() => 
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const queryClient = useQueryClient();

  // Modals state
  const [showEventStudioModal, setShowEventStudioModal] = useState(false);
  const [editingEventStudioData, setEditingEventStudioData] = useState<Partial<EventStudioData> | null>(null);
  const [selectedGateForQR, setSelectedGateForQR] = useState<any | null>(null);

  // GitHub-style Type to Confirm Dialog state
  const [confirmModalConfig, setConfirmModalConfig] = useState<{
    isOpen: boolean;
    title: string;
    description: string;
    expectedPhrase?: string;
    confirmButtonLabel: string;
    variant: 'danger' | 'warning' | 'primary';
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    description: '',
    expectedPhrase: '',
    confirmButtonLabel: '',
    variant: 'primary',
    onConfirm: () => {},
  });

  const [showCreateVenueModal, setShowCreateVenueModal] = useState(false);
  const [venueToEdit, setVenueToEdit] = useState<any | null>(null);
  const [venueToDelete, setVenueToDelete] = useState<any | null>(null);
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [showSeatMapModal, setShowSeatMapModal] = useState(false);
  const [showGateModal, setShowGateModal] = useState(false);
  const [showVendorModal, setShowVendorModal] = useState(false);
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [showCreateScheduleModal, setShowCreateScheduleModal] = useState(false);
  const [showBulkSeatsModal, setShowBulkSeatsModal] = useState(false);
  const [showLayoutImageModal, setShowLayoutImageModal] = useState(false);
  const [selectedSeatRow, setSelectedSeatRow] = useState<string>('ALL');

  // Queries
  const { data: eventsData, isLoading: isEventsLoading, refetch: refetchEvents } = useOrganizerEvents(eventPage, 10);
  const { data: venuesData, isLoading: isVenuesLoading } = useVenues(1, 100);

  const events = eventsData?.data ?? [];
  const eventsPagination = eventsData?.pagination;
  const venues = venuesData?.data ?? [];

  // Sort events by recent (updatedAt / createdAt descending)
  const eventsSortedRecent = useMemo(() => {
    return [...events].sort((a, b) => {
      const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return timeB - timeA;
    });
  }, [events]);

  // Active event ID selection for Analytics & Sales (defaults to most recent)
  const activeEventId = selectedEventId || (eventsSortedRecent.length > 0 ? eventsSortedRecent[0].id : '');
  const activeEvent = eventsSortedRecent.find((e) => e.id === activeEventId) || (eventsSortedRecent.length > 0 ? eventsSortedRecent[0] : null);
  const activeEventVenue = activeEvent?.venue || venues.find((v) => v.id === activeEvent?.venueId);
  const activeEventSeatingConfig = useMemo(() => {
    if (!activeEvent?.complianceChecklist) return null;
    try {
      const parsed = JSON.parse(activeEvent.complianceChecklist);
      return parsed?.seating || null;
    } catch {
      return null;
    }
  }, [activeEvent?.complianceChecklist]);

  const { data: salesReport } = useEventSalesReport(activeEventId);
  const { data: analytics } = useEventAnalytics(activeEventId);
  const { data: attendeesData, isLoading: isAttendeesLoading } = useEventAttendees(activeEventId, attendeesPage, 10);
  const { data: categoriesData, isLoading: isCategoriesLoading } = useEventCategories(activeEventId);
  const { data: eventSeats, isLoading: isSeatsLoading } = useEventSeats(activeEventId);
  const { data: schedulesData, isLoading: isSchedulesLoading } = useEventSchedules(activeEventId);
  const { data: gatesData, isLoading: isGatesLoading } = useEventGates(activeEventId);
  const { data: vendorsData, isLoading: isVendorsLoading } = useOrganizerVendors();
  const deleteVendorMutation = useDeleteOrganizerVendor();
  const { data: payoutsData, isLoading: isPayoutsLoading } = useOrganizerPayouts(payoutPage, 10);
  const { data: venueSeatMaps } = useVenueSeatMaps(activeEvent?.venueId || (venues.length > 0 ? venues[0].id : ''));
  const { data: staffsData } = useOrganizerStaffs();
  const createStaffMutation = useCreateOrganizerStaff();
  const deleteStaffMutation = useDeleteOrganizerStaff();

  // Password visibility state
  const [showStaffPassword, setShowStaffPassword] = useState(false);

  // Pagination states (Max 10 per page across all lists/tables)
  const [catPage, setCatPage] = useState(1);
  const [schedPage, setSchedPage] = useState(1);
  const [gatePage, setGatePage] = useState(1);
  const [approvedVendorPage, setApprovedVendorPage] = useState(1);
  const [pendingAppPage, setPendingAppPage] = useState(1);
  const [invitationPage, setInvitationPage] = useState(1);
  const [directoryPage, setDirectoryPage] = useState(1);
  const [registeredVendorPage, setRegisteredVendorPage] = useState(1);

  const [showStaffModal, setShowStaffModal] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({
    name: '',
    email: '',
    password: '',
    staffCode: '',
    position: 'Petugas Scanner Gate',
    gateId: '',
  });

  const attendeesPagination = attendeesData?.pagination;

  // Vendor Ecosystem Subtabs & Modals
  const [vendorSubTab, setVendorSubTab] = useState<'approved' | 'applications' | 'invitations' | 'directory' | 'all'>('approved');
  const [assignBoothModal, setAssignBoothModal] = useState<{
    isOpen: boolean;
    vendorId: string;
    vendorName: string;
    boothName: string;
    boothLocation: string;
  } | null>(null);
  const [inviteVendorModal, setInviteVendorModal] = useState<{
    isOpen: boolean;
    vendorId: string;
    vendorName: string;
    eventId?: string;
    notes: string;
  } | null>(null);
  const [vendorDirectorySearch, setVendorDirectorySearch] = useState('');

  // Event Promotion Submission Modal State (3:4 Poster & Max 1000 char description)
  const [promotionModalEvent, setPromotionModalEvent] = useState<any | null>(null);
  const [promotionBannerUrl, setPromotionBannerUrl] = useState('');
  const [promotionDescription, setPromotionDescription] = useState('');
  const [isSubmittingPromotion, setIsSubmittingPromotion] = useState(false);

  // Vendor participation queries & mutations for Organizer
  const { data: eventVendorsData, isLoading: isEventVendorsLoading } = useOrganizerEventVendors(activeEventId);
  const { data: vendorDirectoryData, isLoading: isDirectoryLoading } = useVendorDirectory(vendorDirectorySearch);
  const { data: allPlatformVendors } = useVendorDirectory('');
  const { data: allOrganizerGatesData } = useOrganizerGates();
  const reviewAppMutation = useReviewVendorApplication();
  const assignBoothMutation = useAssignVendorBooth();
  const inviteVendorMutation = useInviteVendorToEvent();

  // Unified vendors directory for Event Studio: includes all platform vendors with initial status "Baru Request ke Vendor"
  const vendorsForStudio = useMemo(() => {
    const map = new Map<string, any>();

    // 1. Add all registered platform vendor accounts
    (allPlatformVendors || vendorDirectoryData || []).forEach((v: any) => {
      if (!v?.id) return;
      map.set(v.id, {
        id: v.id,
        vendorId: v.id,
        name: v.name || v.businessName || 'Vendor Partner',
        category: v.type || v.category || 'Tenant Booth',
        picName: v.owner?.name || v.picName || v.name || 'PIC Vendor',
        picPhone: v.phone || v.owner?.phone || '628123456789',
        status: 'AVAILABLE',
      });
    });

    // 2. Overlay participation statuses for active/selected event
    (eventVendorsData || []).forEach((ev: any) => {
      const vId = ev.vendorId || ev.vendor?.id || ev.id;
      if (!vId) return;
      const existing = map.get(vId);
      if (existing) {
        existing.status = ev.status; // 'PENDING' (Baru Request ke Vendor) or 'APPROVED'
        if (ev.vendor?.name) existing.name = ev.vendor.name;
      } else {
        map.set(vId, {
          id: vId,
          vendorId: vId,
          name: ev.vendor?.name || ev.vendorName || ev.name || 'Vendor Partner',
          category: ev.vendor?.type || ev.category || 'Tenant Booth',
          picName: ev.vendor?.owner?.name || ev.picName || 'PIC Vendor',
          picPhone: ev.vendor?.phone || ev.picPhone || '628123456789',
          status: ev.status || 'PENDING',
        });
      }
    });

    return Array.from(map.values());
  }, [allPlatformVendors, vendorDirectoryData, eventVendorsData]);

  // Mutations
  const createEventMutation = useCreateEvent();
  const updateEventMutation = useUpdateEvent();
  const deleteEventMutation = useDeleteEvent();
  const createVenueMutation = useCreateVenue();
  const updateVenueMutation = useUpdateVenue();
  const deleteVenueMutation = useDeleteVenue();
  const createPayoutMutation = useCreatePayout();
  const createSeatMapMutation = useCreateSeatMap();
  const registerGateMutation = useRegisterGate();
  const deleteGateMutation = useDeleteGate();
  const registerVendorMutation = useRegisterVendor();
  const createCategoryMutation = useCreateTicketCategory();
  const updateCategoryMutation = useUpdateTicketCategory();
  const deleteCategoryMutation = useDeleteTicketCategory();
  const createScheduleMutation = useCreateEventSchedule();
  const updateScheduleMutation = useUpdateEventSchedule();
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
      city: 'Jakarta',
      capacity: 1000,
      rentalStartDate: '',
      rentalEndDate: '',
      openingTime: '08:00',
      closingTime: '23:00',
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

  // Ticket category form state
  const [catName, setCatName] = useState('VIP Seated');
  const [catDesc, setCatDesc] = useState('Akses baris depan panggung');
  const [catPrice, setCatPrice] = useState(500000);
  const [catCapacity, setCatCapacity] = useState(100);
  const [catWhatsIncluded, setCatWhatsIncluded] = useState('Akses masuk gate VIP, gelang festival resmi');
  const [catSaleStart, setCatSaleStart] = useState(getDefaultStartAt());
  const [catSaleEnd, setCatSaleEnd] = useState(getDefaultEndAt());

  // Schedule form state
  const [schedName, setSchedName] = useState('Opening Ceremony');
  const [schedStart, setSchedStart] = useState(getDefaultStartAt());
  const [schedEnd, setSchedEnd] = useState(getDefaultEndAt());

  // Bulk seats state
  const [bulkSeatMapId, setBulkSeatMapId] = useState('');
  const [bulkRow, setBulkRow] = useState('A');
  const [bulkCount, setBulkCount] = useState(10);
  const [bulkCatId, setBulkCatId] = useState('');

  // Inline Edit Category state
  const [editingCategory, setEditingCategory] = useState<any | null>(null);
  const [showEditCategoryModal, setShowEditCategoryModal] = useState(false);
  const [editCatName, setEditCatName] = useState('');
  const [editCatDesc, setEditCatDesc] = useState('');
  const [editCatPrice, setEditCatPrice] = useState<number | string>(0);
  const [editCatCapacity, setEditCatCapacity] = useState<number | string>(100);
  const [editCatWhatsIncluded, setEditCatWhatsIncluded] = useState('');
  const [editCatSaleStart, setEditCatSaleStart] = useState('');
  const [editCatSaleEnd, setEditCatSaleEnd] = useState('');

  // Inline Edit Schedule state
  const [editingSchedule, setEditingSchedule] = useState<any | null>(null);
  const [showEditScheduleModal, setShowEditScheduleModal] = useState(false);
  const [editSchedName, setEditSchedName] = useState('');
  const [editSchedStart, setEditSchedStart] = useState('');
  const [editSchedEnd, setEditSchedEnd] = useState('');

  // Ensure default venue is set when venues are loaded – eventForm is stable, no need in deps
  useEffect(() => {
    if (venues.length > 0 && !eventForm.getValues('venueId')) {
      eventForm.setValue('venueId', venues[0].id);
    }
  }, [venues]);


  useEffect(() => {
    if (venueSeatMaps && venueSeatMaps.length > 0 && !bulkSeatMapId) {
      setBulkSeatMapId(venueSeatMaps[0].id);
    }
  }, [venueSeatMaps, bulkSeatMapId]);

  useEffect(() => {
    if (categoriesData && categoriesData.length > 0 && !bulkCatId) {
      setBulkCatId(categoriesData[0].id);
    }
  }, [categoriesData, bulkCatId]);

  useEffect(() => {
    if (eventsSortedRecent.length > 0 && (!selectedEventId || !eventsSortedRecent.some((e) => e.id === selectedEventId))) {
      setSelectedEventId(eventsSortedRecent[0].id);
    }
  }, [eventsSortedRecent, selectedEventId]);

  // Persistent studio draft detection (Isolated per user account)
  const draftKey = user?.id ? `ramaikan_event_studio_draft_${user.id}` : 'ramaikan_event_studio_draft_anon';
  const [savedDraftData, setSavedDraftData] = useState<any>(null);

  const checkSavedDraft = useCallback(() => {
    try {
      const raw = localStorage.getItem(draftKey);
      if (raw) {
        setSavedDraftData(JSON.parse(raw));
      } else {
        setSavedDraftData(null);
      }
    } catch {
      setSavedDraftData(null);
    }
  }, [draftKey]);

  useEffect(() => {
    checkSavedDraft();
    const interval = setInterval(checkSavedDraft, 2000);
    return () => clearInterval(interval);
  }, [checkSavedDraft]);

  const seatMapForm = useForm<CreateSeatMapFormValues>({
    resolver: zodResolver(createSeatMapSchema) as any,
    defaultValues: {
      venueId: venues.length > 0 ? venues[0].id : '',
      rows: 10,
      cols: 10,
    },
  });

  // Unified Gate & Staff Scanner state
  const [gateName, setGateName] = useState('Gate 1 - Pintu Utama');
  const [gateLocation, setGateLocation] = useState('Pintu Masuk Utama');
  const [gateScanStartTime, setGateScanStartTime] = useState('16:00');
  const [gateScanEndTime, setGateScanEndTime] = useState('23:00');
  const [gateStaffName, setGateStaffName] = useState('');
  const [gateStaffEmail, setGateStaffEmail] = useState('');
  const [gateStaffPassword, setGateStaffPassword] = useState('');
  const [gateStaffCode, setGateStaffCode] = useState('');
  const [isSubmittingGateStaff, setIsSubmittingGateStaff] = useState(false);

  // Vendor state
  const [vendorName, setVendorName] = useState('Food Stall Alpha');
  const [vendorEmail, setVendorEmail] = useState('');

  // Handlers
  const handleOpenCreateStudio = () => {
    setEditingEventStudioData(null);
    setShowEventStudioModal(true);
  };

  const handleOpenEditStudio = async (event: any) => {
    setSelectedEventId(event.id);
    let complianceMap: Record<string, boolean> = {};
    let complianceUploadsMap: Record<string, any> = {};
    let loadedSeatRows = 10;
    let loadedSeatCols = 20;
    let loadedSeatLayoutUrl = event.seatLayoutUrl || '/layouts/seating_blueprint_3_4.jpg';
    if (event.complianceChecklist) {
      try {
        const parsed = JSON.parse(event.complianceChecklist);
        if (parsed && typeof parsed === 'object') {
          if (parsed.checklist || parsed.uploads || parsed.seating) {
            complianceMap = parsed.checklist || {};
            complianceUploadsMap = parsed.uploads || {};
            if (parsed.seating?.seatRows) loadedSeatRows = Number(parsed.seating.seatRows);
            if (parsed.seating?.seatCols) loadedSeatCols = Number(parsed.seating.seatCols);
            if (parsed.seating?.seatLayoutUrl) loadedSeatLayoutUrl = parsed.seating.seatLayoutUrl;
          } else {
            complianceMap = parsed;
          }
        }
      } catch {
        complianceMap = {};
      }
    }

    let loadedCategories: any[] = [];
    let loadedSchedules: any[] = [];
    let loadedGates: any[] = [];
    let loadedVendors: any[] = [];

    try {
      const [catsRes, schedsRes, gatesRes, vendorsRes] = await Promise.allSettled([
        organizerService.listEventCategories(event.id),
        organizerService.listEventSchedules(event.id),
        organizerService.listEventGates(event.id),
        vendorService.listEventVendors(event.id),
      ]);
      if (catsRes.status === 'fulfilled' && Array.isArray(catsRes.value)) {
        loadedCategories = catsRes.value;
      }
      if (schedsRes.status === 'fulfilled' && Array.isArray(schedsRes.value)) {
        loadedSchedules = schedsRes.value;
      }
      if (gatesRes.status === 'fulfilled' && Array.isArray(gatesRes.value)) {
        loadedGates = gatesRes.value;
      }
      if (vendorsRes.status === 'fulfilled' && Array.isArray(vendorsRes.value)) {
        loadedVendors = vendorsRes.value;
      }
    } catch (err) {
      console.warn('Error fetching event sub-resources:', err);
    }

    setEditingEventStudioData({
      id: event.id,
      title: event.title,
      description: event.description || '',
      bannerUrl: event.bannerUrl || '',
      seatLayoutUrl: loadedSeatLayoutUrl,
      seatRows: loadedSeatRows,
      seatCols: loadedSeatCols,
      scale: event.scale || 'LARGE',
      category: event.category || 'CONCERT',
      complianceChecklist: complianceMap,
      complianceUploads: complianceUploadsMap,
      barcodeType: (event as any).barcodeType || 'DYNAMIC',
      venueId: event.venueId,
      startAt: event.startAt,
      endAt: event.endAt,
      status: event.status,
      ticketCategories: loadedCategories.map((c: any) => {
        let section = c.section || 'General Area';
        let posture: 'DUDUK' | 'BERDIRI' = 'DUDUK';
        let perks = c.whatsIncluded || 'Akses Masuk Event';
        if (c.description) {
          const descMatch = c.description.match(/^(.*?)\s*\((DUDUK|BERDIRI)\)(?:\s*-\s*Perks:\s*(.*))?$/i);
          if (descMatch) {
            section = descMatch[1]?.trim() || section;
            posture = descMatch[2]?.toUpperCase() === 'BERDIRI' ? 'BERDIRI' : 'DUDUK';
            if (descMatch[3]?.trim()) perks = descMatch[3].trim();
          } else if (c.description.includes('BERDIRI')) {
            posture = 'BERDIRI';
          }
        }
        return {
          id: c.id,
          name: c.name,
          price: Number(c.price) || 0,
          capacity: Number(c.capacity) || 0,
          section,
          posture,
          perks: c.whatsIncluded || perks,
          whatsIncluded: c.whatsIncluded || perks,
          isRefundable: c.isRefundable ?? false,
          saleStartAt: toDatetimeLocal(c.saleStartAt || event.startAt),
          saleEndAt: toDatetimeLocal(c.saleEndAt || event.endAt),
        };
      }),
      schedules: loadedSchedules.map((s: any) => ({
        id: s.id,
        name: s.name,
        startTime: toTimeInputString(s.startTime, '18:00'),
        endTime: toTimeInputString(s.endTime, '21:00'),
      })),
      gates: loadedGates.map((g: any) => ({
        id: g.id,
        name: g.name,
        location: g.location || 'Area Entrance Acara',
        accessCode: g.accessCode || `GATE-${(g.name || '01').toUpperCase().replace(/\s+/g, '-')}`,
        staffName: g.currentStaffName || g.staffName || 'Staff Scanner Gate',
        staffPhone: g.staffPhone || '08123456789',
        scanStartTime: g.scanStartTime || '16:00',
        scanEndTime: g.scanEndTime || '23:00',
      })),
      vendors: loadedVendors.map((ev: any) => ({
        id: ev.id,
        vendorId: ev.vendorId || ev.vendor?.id,
        name: ev.vendor?.name || ev.vendor?.businessName || ev.name || 'Vendor Mitra',
        category: ev.vendor?.type || ev.category || 'Tenant Booth',
        picName: ev.vendor?.owner?.name || ev.picName || 'PIC Vendor',
        picPhone: ev.vendor?.phone || ev.picPhone || '628123456789',
        status: ev.status || 'PENDING',
      })),
    });
    setShowEventStudioModal(true);
  };

  const handleVerifyDraftEvent = async (event: any) => {
    setSelectedEventId(event.id);
    setConfirmModalConfig({
      isOpen: true,
      title: 'Ajukan Verifikasi ke Superadmin',
      description: `Event "${event.title}" akan diajukan ke Superadmin untuk verifikasi. Status verifikasi akan menjadi MENUNGGU REVIEW (Pending). Event Anda yang sudah terbit tetap aktif dan tiket dapat dibeli.`,
      confirmButtonLabel: '🛡️ Ajukan Verifikasi',
      variant: 'primary',
      onConfirm: async () => {
        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
        try {
          await organizerService.requestEventReview(event.id);
          await Promise.all([
            refetchEvents(),
            queryClient.invalidateQueries({ queryKey: ['organizer-events'] }),
            queryClient.invalidateQueries({ queryKey: ['admin-events-review'] }),
            queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] }),
          ]);
          alert(`🚀 Berhasil! Event "${event.title}" telah diajukan ke Superadmin untuk verifikasi. Status verifikasi kini MENUNGGU ACC (Pending).`);
        } catch (err: any) {
          alert(err?.response?.data?.error?.message || err.message || 'Gagal mengajukan review');
        }
      },
    });
  };

  const handleStudioSave = async (studioData: EventStudioData, isPublish: boolean) => {
    const targetStatus = studioData.status || (isPublish ? 'PENDING_REVIEW' : 'DRAFT');

    const compliancePayload = JSON.stringify({
      checklist: studioData.complianceChecklist || {},
      uploads: studioData.complianceUploads || {},
      seating: {
        seatRows: studioData.seatRows || 10,
        seatCols: studioData.seatCols || 20,
        seatLayoutUrl: studioData.seatLayoutUrl || '/layouts/seating_blueprint_3_4.jpg',
      },
    });

    const formatIsoDate = (val?: string) => {
      if (!val) return undefined;
      try {
        return val.includes('Z') ? val : new Date(val).toISOString();
      } catch {
        return undefined;
      }
    };

    const toFullIsoTime = (timeStr?: string, baseDateStr?: string) => {
      if (!timeStr) return baseDateStr || new Date().toISOString();
      if (timeStr.includes('T')) {
        try {
          const parsed = new Date(timeStr);
          if (!isNaN(parsed.getTime())) return parsed.toISOString();
        } catch {}
      }
      const timeMatch = timeStr.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
      if (timeMatch) {
        const hours = timeMatch[1].padStart(2, '0');
        const minutes = timeMatch[2];
        const baseDate = (baseDateStr || new Date().toISOString()).split('T')[0];
        try {
          const combined = new Date(`${baseDate}T${hours}:${minutes}:00`);
          if (!isNaN(combined.getTime())) {
            return combined.toISOString();
          }
        } catch {}
      }
      return baseDateStr || new Date().toISOString();
    };

    if (studioData.id) {
      const eventId = studioData.id;
      setSelectedEventId(eventId);

      await updateEventMutation.mutateAsync({
        eventId,
        payload: {
          title: studioData.title,
          description: studioData.description,
          bannerUrl: studioData.bannerUrl,
          seatLayoutUrl: studioData.seatLayoutUrl,
          scale: studioData.scale,
          category: studioData.category,
          complianceChecklist: compliancePayload,
          barcodeType: studioData.barcodeType,
          venueId: studioData.venueId,
          startAt: studioData.startAt,
          endAt: studioData.endAt,
          status: targetStatus,
        },
      });

      // Synchronize Categories: Update existing, create new, and delete removed categories
      try {
        const existingCats = (await organizerService.listEventCategories(eventId)) || [];
        const keptCategoryIds = new Set<string>();

        for (const tc of studioData.ticketCategories) {
          const tcId = (tc as any).id;
          const matchedCat = existingCats.find(
            (c: any) =>
              (tcId && c.id === tcId) ||
              c.name.trim().toLowerCase() === tc.name.trim().toLowerCase()
          );

          let saleStart = formatIsoDate(tc.saleStartAt) || formatIsoDate(studioData.startAt) || new Date().toISOString();
          let saleEnd = formatIsoDate(tc.saleEndAt) || formatIsoDate(studioData.endAt) || new Date(Date.now() + 86400000 * 30).toISOString();
          if (new Date(saleStart).getTime() >= new Date(saleEnd).getTime()) {
            saleEnd = new Date(new Date(saleStart).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
          }

          const catPayload = {
            name: tc.name.trim(),
            description: `${tc.section || 'General Area'} (${tc.posture || 'DUDUK'}) - Perks: ${tc.perks || tc.whatsIncluded || 'Akses'}`,
            price: Math.max(0, Number(tc.price) || 0),
            capacity: Math.max(1, Number(tc.capacity) || 1),
            isRefundable: tc.isRefundable ?? false,
            whatsIncluded: tc.whatsIncluded || tc.perks || 'Akses masuk event',
            saleStartAt: saleStart,
            saleEndAt: saleEnd,
          };

          if (matchedCat) {
            keptCategoryIds.add(matchedCat.id);
            await organizerService.updateTicketCategory(eventId, matchedCat.id, catPayload);
          } else {
            const created = await createCategoryMutation.mutateAsync({
              eventId,
              payload: catPayload,
            });
            if ((created as any)?.id) {
              keptCategoryIds.add((created as any).id);
            }
          }
        }

        // Delete removed categories
        for (const oldCat of existingCats) {
          if (!keptCategoryIds.has(oldCat.id)) {
            try {
              await organizerService.deleteTicketCategory(eventId, oldCat.id);
            } catch (delErr) {
              console.warn(`Could not delete removed category ${oldCat.id}:`, delErr);
            }
          }
        }
      } catch (e) {
        console.error('Error synchronizing categories:', e);
      }

      // Synchronize Schedules: Update existing, create new, and delete removed schedules
      try {
        const existingScheds = (await organizerService.listEventSchedules(eventId)) || [];
        const keptScheduleIds = new Set<string>();
        const baseDate = studioData.startAt ? studioData.startAt.split('T')[0] : new Date().toISOString().split('T')[0];

        for (const sc of studioData.schedules) {
          const scId = (sc as any).id;
          const matchedSched = existingScheds.find(
            (s: any) =>
              (scId && s.id === scId) ||
              s.name.trim().toLowerCase() === sc.name.trim().toLowerCase()
          );

          const schedStartIso = toFullIsoTime(sc.startTime, `${baseDate}T18:00:00.000Z`);
          let schedEndIso = toFullIsoTime(sc.endTime, `${baseDate}T21:00:00.000Z`);
          if (new Date(schedEndIso).getTime() <= new Date(schedStartIso).getTime()) {
            schedEndIso = new Date(new Date(schedStartIso).getTime() + 60 * 60 * 1000).toISOString();
          }

          const schedPayload = {
            name: sc.name.trim() || 'Sesi Acara',
            startTime: schedStartIso,
            endTime: schedEndIso,
          };

          if (matchedSched) {
            keptScheduleIds.add(matchedSched.id);
            await organizerService.updateEventSchedule(eventId, matchedSched.id, schedPayload);
          } else {
            const created = await organizerService.createEventSchedule(eventId, schedPayload);
            if ((created as any)?.id) {
              keptScheduleIds.add((created as any).id);
            }
          }
        }

        // Delete removed schedules
        for (const oldSched of existingScheds) {
          if (!keptScheduleIds.has(oldSched.id)) {
            try {
              await organizerService.deleteEventSchedule(eventId, oldSched.id);
            } catch (delErr) {
              console.warn(`Could not delete removed schedule ${oldSched.id}:`, delErr);
            }
          }
        }
      } catch (e) {
        console.error('Error synchronizing schedules:', e);
      }

      // Synchronize Gates & Staff: Update existing gates, register new gates, auto-create gate staff accounts, and clean up removed gates
      try {
        const existingGates = (await organizerService.listEventGates(eventId)) || [];
        const existingStaffs = (await organizerService.listOrganizerStaffs()) || [];
        const keptGateIds = new Set<string>();

        for (const gt of studioData.gates) {
          const gtId = (gt as any).id;
          const matchedGate = existingGates.find(
            (g: any) =>
              (gtId && !String(gtId).startsWith('gate-custom-') && g.id === gtId) ||
              g.name.trim().toLowerCase() === gt.name.trim().toLowerCase()
          );

          let currentGateId: string | undefined;
          const gatePayload = {
            name: gt.name.trim(),
            location: gt.location || 'Area Entrance Acara',
            accessCode: gt.accessCode || `GATE-${gt.name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '-').slice(0, 10)}-${Math.floor(100 + Math.random() * 900)}`,
            currentStaffName: gt.staffName || 'Staff Scanner Gate',
            staffPhone: gt.staffPhone || '08123456789',
            scanStartTime: gt.scanStartTime || '16:00',
            scanEndTime: gt.scanEndTime || '23:00',
          };

          if (matchedGate) {
            currentGateId = matchedGate.id;
            keptGateIds.add(matchedGate.id);
            try {
              await organizerService.updateGate(matchedGate.id, gatePayload);
            } catch (upErr) {
              console.warn(`Could not update gate ${matchedGate.id}:`, upErr);
            }
          } else {
            const registered = await organizerService.registerGate({
              eventId,
              ...gatePayload,
            });
            if ((registered as any)?.id) {
              const regId = String((registered as any).id);
              currentGateId = regId;
              keptGateIds.add(regId);
            }
          }

          // Ensure Staff Account for this Gate exists
          if (currentGateId) {
            const staffName = (gt.staffName || '').trim();
            if (staffName) {
              const existingStaff = (existingStaffs || []).find((s: any) => s.gateId === currentGateId);
              if (!existingStaff) {
                const sanitizedName = staffName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'staff';
                const staffCode = `STF-${Math.floor(1000 + Math.random() * 9000)}`;
                const staffEmail = `${sanitizedName}.${currentGateId.slice(0, 6)}@ramaikan.com`;
                try {
                  await organizerService.createOrganizerStaff({
                    name: staffName,
                    email: staffEmail,
                    password: 'password123',
                    staffCode: staffCode,
                    position: 'Petugas Scanner Gate',
                    gateId: currentGateId,
                  });
                } catch (staffErr) {
                  console.warn('Could not auto-create staff for gate:', staffErr);
                }
              }
            }
          }
        }

        // Delete removed gates and their associated staff
        for (const oldGate of existingGates) {
          if (!keptGateIds.has(oldGate.id) && oldGate.id) {
            try {
              const assignedStaff = (existingStaffs || []).find((s: any) => s.gateId === oldGate.id);
              if (assignedStaff) {
                try {
                  await organizerService.deleteOrganizerStaff(assignedStaff.id);
                } catch {
                  // ignore
                }
              }
              await organizerService.deleteGate(oldGate.id);
            } catch (delErr) {
              console.warn(`Could not delete gate ${oldGate.id}:`, delErr);
            }
          }
        }
      } catch (e) {
        console.warn('Sync gates note:', e);
      }

      // Dispatch invitations to selected vendors
      if (studioData.vendors && studioData.vendors.length > 0) {
        for (const v of studioData.vendors) {
          const vId = (v as any).vendorId || (v as any).id;
          if (vId) {
            try {
              await vendorService.inviteVendorToEvent(eventId, vId, 'Undangan kemitraan booth dari penyelenggara event');
            } catch (vErr) {
              console.warn('Vendor invite note for existing event:', vErr);
            }
          }
        }
      }

      if (targetStatus === 'PENDING_REVIEW') {
        try {
          await organizerService.requestEventReview(eventId);
        } catch (e) {
          console.warn('requestEventReview call note:', e);
        }
      }

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['organizer-events'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-event', eventId] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
        queryClient.invalidateQueries({ queryKey: ['event-categories', eventId] }),
        queryClient.invalidateQueries({ queryKey: ['event-schedules', eventId] }),
        queryClient.invalidateQueries({ queryKey: ['event-gates'] }),
        queryClient.invalidateQueries({ queryKey: ['event-gates', eventId] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-staffs'] }),
        queryClient.invalidateQueries({ queryKey: ['event-seats'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-events-review'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer', 'vendors'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer', 'vendor-directory'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-gates-all'] }),
        refetchEvents(),
      ]);
    } else {
      const newEvent = await createEventMutation.mutateAsync({
        title: studioData.title,
        description: studioData.description,
        bannerUrl: studioData.bannerUrl,
        seatLayoutUrl: studioData.seatLayoutUrl,
        scale: studioData.scale,
        category: studioData.category,
        complianceChecklist: compliancePayload,
        barcodeType: studioData.barcodeType,
        venueId: studioData.venueId,
        startAt: studioData.startAt,
        endAt: studioData.endAt,
        status: targetStatus,
      });

      const createdEventId = (newEvent as any)?.id || (newEvent as any)?.data?.id;
      if (createdEventId) {
        setSelectedEventId(createdEventId);

        // Batch create ticket categories
        for (const tc of studioData.ticketCategories) {
          try {
            let saleStart = formatIsoDate(tc.saleStartAt) || formatIsoDate(studioData.startAt) || new Date().toISOString();
            let saleEnd = formatIsoDate(tc.saleEndAt) || formatIsoDate(studioData.endAt) || new Date(Date.now() + 86400000 * 30).toISOString();
            if (new Date(saleStart).getTime() >= new Date(saleEnd).getTime()) {
              saleEnd = new Date(new Date(saleStart).getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();
            }

            await createCategoryMutation.mutateAsync({
              eventId: createdEventId,
              payload: {
                name: tc.name.trim(),
                description: `${tc.section || 'General Area'} (${tc.posture || 'DUDUK'}) - Perks: ${tc.perks || tc.whatsIncluded || 'Akses'}`,
                price: Math.max(0, Number(tc.price) || 0),
                capacity: Math.max(1, Number(tc.capacity) || 1),
                isRefundable: tc.isRefundable ?? false,
                whatsIncluded: tc.whatsIncluded || tc.perks || 'Akses masuk event',
                saleStartAt: saleStart,
                saleEndAt: saleEnd,
              },
            });
          } catch (e) {
            console.error('Error creating category:', e);
          }
        }

        // Batch create schedules
        const baseDate = studioData.startAt ? studioData.startAt.split('T')[0] : new Date().toISOString().split('T')[0];
        for (const sc of studioData.schedules) {
          try {
            const schedStartIso = toFullIsoTime(sc.startTime, `${baseDate}T18:00:00.000Z`);
            let schedEndIso = toFullIsoTime(sc.endTime, `${baseDate}T21:00:00.000Z`);
            if (new Date(schedEndIso).getTime() <= new Date(schedStartIso).getTime()) {
              schedEndIso = new Date(new Date(schedStartIso).getTime() + 60 * 60 * 1000).toISOString();
            }

            await createScheduleMutation.mutateAsync({
              eventId: createdEventId,
              payload: {
                name: sc.name.trim() || 'Sesi Acara',
                startTime: schedStartIso,
                endTime: schedEndIso,
              },
            });
          } catch (e) {
            console.error('Error creating schedule:', e);
          }
        }

        // Batch register gates and staff
        for (const gt of studioData.gates) {
          try {
            const createdGate = await organizerService.registerGate({
              eventId: createdEventId,
              name: gt.name.trim(),
              location: gt.location || 'Area Entrance Acara',
              accessCode: gt.accessCode || `GATE-${gt.name.trim().toUpperCase().replace(/[^A-Z0-9]/g, '-').slice(0, 10)}-${Math.floor(100 + Math.random() * 900)}`,
              currentStaffName: gt.staffName || 'Staff Scanner Gate',
              staffPhone: gt.staffPhone || '08123456789',
              scanStartTime: gt.scanStartTime || '16:00',
              scanEndTime: gt.scanEndTime || '23:00',
            });
            const newGateId = (createdGate as any)?.id;
            if (newGateId && gt.staffName && gt.staffName.trim()) {
              const sanitizedName = gt.staffName.trim().toLowerCase().replace(/[^a-z0-9]/g, '') || 'staff';
              const staffCode = `STF-${Math.floor(1000 + Math.random() * 9000)}`;
              const staffEmail = `${sanitizedName}.${newGateId.slice(0, 6)}@ramaikan.com`;
              try {
                await organizerService.createOrganizerStaff({
                  name: gt.staffName.trim(),
                  email: staffEmail,
                  password: 'password123',
                  staffCode: staffCode,
                  position: 'Petugas Scanner Gate',
                  gateId: newGateId,
                });
              } catch (staffErr) {
                console.warn('Error creating staff for new event gate:', staffErr);
              }
            }
          } catch (e) {
            console.error('Error creating gate:', e);
          }
        }

        // Dispatch invitations to selected vendors for new event
        if (studioData.vendors && studioData.vendors.length > 0) {
          for (const v of studioData.vendors) {
            const vId = (v as any).vendorId || (v as any).id;
            if (vId) {
              try {
                await vendorService.inviteVendorToEvent(createdEventId, vId, 'Undangan kemitraan booth dari penyelenggara event');
              } catch (vErr) {
                console.warn('Vendor invite note for new event:', vErr);
              }
            }
          }
        }

        if (targetStatus === 'PENDING_REVIEW') {
          try {
            await organizerService.requestEventReview(createdEventId);
          } catch (e) {
            console.warn('requestEventReview call note:', e);
          }
        }

        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ['organizer-events'] }),
          queryClient.invalidateQueries({ queryKey: ['organizer-event', createdEventId] }),
          queryClient.invalidateQueries({ queryKey: ['events'] }),
          queryClient.invalidateQueries({ queryKey: ['event-categories', createdEventId] }),
          queryClient.invalidateQueries({ queryKey: ['event-schedules', createdEventId] }),
          queryClient.invalidateQueries({ queryKey: ['event-gates'] }),
          queryClient.invalidateQueries({ queryKey: ['event-gates', createdEventId] }),
          queryClient.invalidateQueries({ queryKey: ['organizer-staffs'] }),
          queryClient.invalidateQueries({ queryKey: ['event-seats'] }),
          queryClient.invalidateQueries({ queryKey: ['admin-events-review'] }),
          queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] }),
          queryClient.invalidateQueries({ queryKey: ['organizer', 'event-vendors'] }),
          queryClient.invalidateQueries({ queryKey: ['organizer', 'vendors'] }),
          queryClient.invalidateQueries({ queryKey: ['organizer', 'vendor-directory'] }),
          queryClient.invalidateQueries({ queryKey: ['organizer-gates-all'] }),
          refetchEvents(),
        ]);
      }
    }

    try {
      localStorage.removeItem(draftKey);
      localStorage.removeItem('ramaikan_event_studio_draft');
      setSavedDraftData(null);
    } catch {}
  };

  const handleStudioCreateVenue = async (venuePayload: { name: string; address: string; city: string; capacity: number; openingTime?: string; closingTime?: string; rentalStartDate?: string; rentalEndDate?: string }) => {
    const res = await createVenueMutation.mutateAsync({
      ...venuePayload,
      latitude: 0,
      longitude: 0,
    });
    return (res as any)?.id || (res as any)?.data?.id;
  };

  const handleCreateVenueSubmit = (values: CreateVenueFormValues) => {
    createVenueMutation.mutate(values, {
      onSuccess: () => {
        setShowCreateVenueModal(false);
        venueForm.reset();
      },
    });
  };

  const handleOpenEditVenue = (venue: any) => {
    setVenueToEdit({
      id: venue.id,
      name: venue.name,
      address: venue.address,
      city: venue.city,
      capacity: venue.capacity,
      rentalStartDate: venue.rentalStartDate || '',
      rentalEndDate: venue.rentalEndDate || '',
      openingTime: venue.openingTime || '08:00',
      closingTime: venue.closingTime || '23:00',
      latitude: venue.latitude != null ? Number(venue.latitude) : undefined,
      longitude: venue.longitude != null ? Number(venue.longitude) : undefined,
    });
  };

  const handleUpdateVenueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!venueToEdit) return;
    updateVenueMutation.mutate(
      {
        id: venueToEdit.id,
        payload: {
          name: venueToEdit.name,
          address: venueToEdit.address,
          city: venueToEdit.city,
          capacity: Number(venueToEdit.capacity),
          rentalStartDate: venueToEdit.rentalStartDate || undefined,
          rentalEndDate: venueToEdit.rentalEndDate || undefined,
          openingTime: venueToEdit.openingTime,
          closingTime: venueToEdit.closingTime,
          latitude: venueToEdit.latitude,
          longitude: venueToEdit.longitude,
        },
      },
      {
        onSuccess: () => {
          setVenueToEdit(null);
        },
      }
    );
  };

  const handleDeleteVenueConfirm = () => {
    if (!venueToDelete) return;
    deleteVenueMutation.mutate(venueToDelete.id, {
      onSuccess: () => {
        setVenueToDelete(null);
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

    if (activeEvent?.venue?.capacity && activeEvent.venue.capacity > 0) {
      const currentTotal = (categoriesData || []).reduce((acc: number, c: any) => acc + (Number(c.capacity) || 0), 0);
      const newTotal = currentTotal + Number(catCapacity);
      if (newTotal > activeEvent.venue.capacity) {
        alert(`Total alokasi tiket (${newTotal} pax) melebihi batas kapasitas venue ${activeEvent.venue.name} (${activeEvent.venue.capacity} pax)! Kurangi kuota tiket terlebih dahulu.`);
        return;
      }
    }

    createCategoryMutation.mutate({
      eventId: activeEventId,
      payload: {
        name: catName.trim(),
        description: catDesc.trim(),
        price: Number(catPrice),
        capacity: Number(catCapacity),
        isRefundable: false,
        whatsIncluded: catWhatsIncluded.trim(),
        saleStartAt: new Date(catSaleStart).toISOString(),
        saleEndAt: new Date(catSaleEnd).toISOString(),
      },
    }, {
      onSuccess: () => {
        setShowCreateCategoryModal(false);
        setCatName('');
        setCatDesc('');
        setCatWhatsIncluded('');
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

  const handleOpenEditCategory = (cat: any) => {
    setEditingCategory(cat);
    setEditCatName(cat.name || '');
    setEditCatDesc(cat.description || '');
    setEditCatPrice(cat.price ?? 0);
    setEditCatCapacity(cat.capacity ?? 100);
    setEditCatWhatsIncluded(cat.whatsIncluded || '');
    setEditCatSaleStart(cat.saleStartAt ? new Date(cat.saleStartAt).toISOString().slice(0, 16) : getDefaultStartAt());
    setEditCatSaleEnd(cat.saleEndAt ? new Date(cat.saleEndAt).toISOString().slice(0, 16) : getDefaultEndAt());
    setShowEditCategoryModal(true);
  };

  const handleUpdateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !editingCategory) return;

    if (activeEvent?.venue?.capacity && activeEvent.venue.capacity > 0) {
      const currentTotal = (categoriesData || []).reduce((acc: number, c: any) => c.id === editingCategory.id ? acc : acc + (Number(c.capacity) || 0), 0);
      const newTotal = currentTotal + Number(editCatCapacity);
      if (newTotal > activeEvent.venue.capacity) {
        alert(`Total alokasi tiket (${newTotal} pax) melebihi batas kapasitas venue ${activeEvent.venue.name} (${activeEvent.venue.capacity} pax)! Kurangi kuota tiket terlebih dahulu.`);
        return;
      }
    }
    try {
      await updateCategoryMutation.mutateAsync({
        eventId: activeEventId,
        categoryId: editingCategory.id,
        payload: {
          name: editCatName.trim(),
          description: editCatDesc.trim(),
          price: Number(editCatPrice),
          capacity: Number(editCatCapacity),
          isRefundable: false,
          whatsIncluded: editCatWhatsIncluded.trim(),
          saleStartAt: editCatSaleStart ? new Date(editCatSaleStart).toISOString() : undefined,
          saleEndAt: editCatSaleEnd ? new Date(editCatSaleEnd).toISOString() : undefined,
        },
      });
      setShowEditCategoryModal(false);
      setEditingCategory(null);
      await queryClient.invalidateQueries({ queryKey: ['event-categories', activeEventId] });
      await queryClient.invalidateQueries({ queryKey: ['event-sales', activeEventId] });
      alert('Kategori tiket berhasil diperbarui!');
    } catch (err: any) {
      alert('Gagal memperbarui kategori tiket: ' + (err.response?.data?.error?.message || err.message));
    }
  };

  const handleOpenEditSchedule = (sched: any) => {
    setEditingSchedule(sched);
    setEditSchedName(sched.name || '');
    setEditSchedStart(sched.startTime ? new Date(sched.startTime).toISOString().slice(0, 16) : getDefaultStartAt());
    setEditSchedEnd(sched.endTime ? new Date(sched.endTime).toISOString().slice(0, 16) : getDefaultEndAt());
    setShowEditScheduleModal(true);
  };

  const handleUpdateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !editingSchedule) return;
    try {
      await updateScheduleMutation.mutateAsync({
        eventId: activeEventId,
        scheduleId: editingSchedule.id,
        payload: {
          name: editSchedName.trim(),
          startTime: editSchedStart ? new Date(editSchedStart).toISOString() : undefined,
          endTime: editSchedEnd ? new Date(editSchedEnd).toISOString() : undefined,
        },
      });
      setShowEditScheduleModal(false);
      setEditingSchedule(null);
      await queryClient.invalidateQueries({ queryKey: ['event-schedules', activeEventId] });
      alert('Jadwal sesi rundown berhasil diperbarui!');
    } catch (err: any) {
      alert('Gagal memperbarui jadwal: ' + (err.response?.data?.error?.message || err.message));
    }
  };

  const handleBulkCreateSeats = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId) {
      alert('Silakan pilih event terlebih dahulu.');
      return;
    }
    if (!bulkCatId) {
      alert('Silakan pilih Kategori Tiket untuk dihubungkan ke kursi penonton.');
      return;
    }

    let targetSeatMapId = bulkSeatMapId;
    if (!targetSeatMapId && venueSeatMaps && venueSeatMaps.length > 0) {
      targetSeatMapId = venueSeatMaps[0].id;
    }

    const seats = Array.from({ length: Number(bulkCount) }, (_, i) => ({
      row: bulkRow.toUpperCase().trim(),
      number: i + 1,
      categoryId: bulkCatId,
      status: 'AVAILABLE' as const,
    }));

    bulkCreateSeatsMutation.mutate({
      eventId: activeEventId,
      payload: {
        seatMapId: targetSeatMapId || '',
        seats,
      },
    }, {
      onSuccess: () => {
        setShowBulkSeatsModal(false);
        queryClient.invalidateQueries({ queryKey: ['event-seats', activeEventId] });
        alert(`Berhasil generate ${bulkCount} kursi untuk baris ${bulkRow}!`);
      },
      onError: (err: any) => {
        alert('Gagal generate kursi: ' + (err?.response?.data?.error?.message || err.message));
      },
    });
  };

  const handleUnifiedGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEventId || !gateName.trim()) {
      alert('Event dan Nama Gate wajib diisi');
      return;
    }
    if (!gateStaffName.trim() || !gateStaffEmail.trim() || !gateStaffPassword.trim()) {
      alert('Nama, Email, dan Password Petugas Scanner wajib diisi');
      return;
    }

    setIsSubmittingGateStaff(true);
    try {
      const createdGate: any = await registerGateMutation.mutateAsync({
        eventId: activeEventId,
        name: gateName.trim(),
        location: gateLocation.trim() || 'Pintu Masuk Utama',
        currentStaffName: gateStaffName.trim() || undefined,
        scanStartTime: gateScanStartTime,
        scanEndTime: gateScanEndTime,
      });

      const staffCode = gateStaffCode.trim() || `STF-${Math.floor(1000 + Math.random() * 9000)}`;
      await createStaffMutation.mutateAsync({
        name: gateStaffName.trim(),
        email: gateStaffEmail.trim(),
        password: gateStaffPassword,
        staffCode: staffCode,
        position: 'Petugas Scanner Gate',
        gateId: createdGate?.id,
      });

      alert('Pintu Gate dan Petugas Scanner berhasil didaftarkan bersama!');
      setShowGateModal(false);
      setGateName('');
      setGateLocation('Pintu Masuk Utama');
      setGateScanStartTime('16:00');
      setGateScanEndTime('23:00');
      setGateStaffName('');
      setGateStaffEmail('');
      setGateStaffPassword('');
      setGateStaffCode('');
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal mendaftarkan gate dan petugas');
    } finally {
      setIsSubmittingGateStaff(false);
    }
  };

  const handleDeleteGateAndStaff = async (gateId: string) => {
    if (!confirm('Hapus Gate ini beserta Petugas Scanner yang bertugas? Tindakan ini tidak dapat dibatalkan.')) {
      return;
    }
    try {
      const assignedStaff = (staffsData || []).find((s: any) => s.gateId === gateId);
      if (assignedStaff) {
        try {
          await deleteStaffMutation.mutateAsync(assignedStaff.id);
        } catch {
          // ignore if already deleted
        }
      }
      await deleteGateMutation.mutateAsync({ gateId, eventId: activeEventId });
      alert('Gate dan Petugas Scanner berhasil dihapus!');
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal menghapus gate');
    }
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
          alert('Tenant Vendor berhasil didaftarkan dan dihubungkan!');
        },
        onError: (err: any) => {
          alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal mendaftarkan vendor');
        },
      }
    );
  };

  // Calculate category-derived sales if salesReport is 0 or pending
  const categoriesSoldTickets = useMemo(() => {
    if (!categoriesData || categoriesData.length === 0) return 0;
    return categoriesData.reduce((acc: number, c: any) => {
      const sold = Math.max(0, (c.capacity || 0) - (c.available ?? c.capacity ?? 0));
      return acc + sold;
    }, 0);
  }, [categoriesData]);

  const categoriesTotalSales = useMemo(() => {
    if (!categoriesData || categoriesData.length === 0) return 0;
    return categoriesData.reduce((acc: number, c: any) => {
      const sold = Math.max(0, (c.capacity || 0) - (c.available ?? c.capacity ?? 0));
      return acc + (sold * (c.price || 0));
    }, 0);
  }, [categoriesData]);

  // Overall metrics synchronized with either sales report or categories calculation
  const ticketsSoldOverall = (salesReport?.ticketsSold && salesReport.ticketsSold > 0)
    ? salesReport.ticketsSold
    : categoriesSoldTickets;

  const totalSalesOverall = (salesReport?.totalSales && salesReport.totalSales > 0)
    ? salesReport.totalSales
    : categoriesTotalSales;

  const totalAttendeesOverall = analytics?.checkInCount ?? 0;
  const targetCapacityOverall = salesReport?.targetCapacity ?? 0;
  const effectiveCapacity = (categoriesData && categoriesData.length > 0)
    ? categoriesData.reduce((acc: number, c: any) => acc + (c.capacity || 0), 0)
    : targetCapacityOverall > 0
    ? targetCapacityOverall
    : (activeEventVenue?.capacity ?? 0);

  const totalEventsCount = eventsData?.pagination?.totalItems ?? events.length;
  const totalVenuesCount = venuesData?.pagination?.totalItems ?? venues.length;

  const pendingVendorApplicationsCount = useMemo(() => {
    return (eventVendorsData || []).filter((ev: any) => ev.type === 'APPLICATION' && ev.status === 'PENDING').length;
  }, [eventVendorsData]);

  const totalVendorsCount = useMemo(() => {
    if (pendingVendorApplicationsCount > 0) return pendingVendorApplicationsCount;
    return (eventVendorsData && eventVendorsData.length > 0)
      ? eventVendorsData.length
      : ((vendorsData || []).length || 0);
  }, [pendingVendorApplicationsCount, eventVendorsData, vendorsData]);

  // Navigation Items for the unified Organizer Sidebar
  const organizerNavItems = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard, count: attendeesData?.pagination?.totalItems ?? (attendeesData?.data || []).length },
    { id: 'events', label: 'Event', icon: Calendar, count: totalEventsCount },
    { id: 'tickets', label: 'Tiket, Kursi & Jadwal', icon: Ticket, count: (categoriesData || []).length },
    { id: 'venues', label: 'Venue & Denah', icon: Building2, count: totalVenuesCount },
    { id: 'gates', label: 'Pintu & Staff Gate', icon: Shield, count: (gatesData || []).length + (staffsData || []).length },
    {
      id: 'vendors',
      label: 'Tenant Vendor',
      icon: Store,
      count: totalVendorsCount,
      isPendingAlert: pendingVendorApplicationsCount > 0,
    },
    { id: 'payouts', label: 'Pencairan Dana', icon: DollarSign, count: payoutsData?.pagination?.totalItems ?? (payoutsData?.data || []).length },
  ];

  return (
    <div className="flex min-h-screen w-full relative bg-transparent text-[#2c1710] dark:text-[#fff8eb]">
      {/* Left Full-Height Sidebar: Fixed edge-to-edge from top to bottom (lurus dari atas sampai bawah, nempel pinggir) */}
      <aside
        className={`fixed inset-y-0 left-0 h-screen z-30 shrink-0 border-r border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa]/90 dark:bg-[#1a0a0d]/90 backdrop-blur-2xl transition-all duration-300 hidden lg:flex flex-col justify-between shadow-xs ${
          isSidebarExpanded ? 'w-64 xl:w-72' : 'w-20'
        }`}
      >
        {/* Top Branding Section (h-16 to match the top bar perfectly) */}
        <div className="h-16 shrink-0 border-b border-[#ebdcc4]/80 dark:border-[#381015] flex items-center justify-between px-3 sm:px-4">
          {isSidebarExpanded ? (
            <>
              <Link to="/" className="group flex items-center space-x-2.5 truncate">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform group-hover:scale-105">
                  <Sparkles className="h-5 w-5 animate-pulse text-[#fffdf0]" />
                </div>
                <span className="text-xl font-black tracking-tight text-[#2c1710] dark:text-[#fff8eb] truncate">
                  Ramai<span className="rainbow-text">Kan</span>
                </span>
              </Link>
              <button
                type="button"
                onClick={() => setIsSidebarExpanded(false)}
                title="Ciutkan Menu (Tampilkan Ikon Saja)"
                aria-label="Ciutkan Menu"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-[#7a5c48] dark:text-[#decbaa] transition active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(true)}
              title="Perluas Menu (Tampilkan Teks)"
              aria-label="Perluas Menu"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Sparkles className="h-5 w-5 animate-pulse text-[#fffdf0]" />
            </button>
          )}
        </div>

        {/* Middle Navigation List */}
        <div className={`flex-1 p-2 sm:p-2.5 space-y-1.5 no-scrollbar ${isSidebarExpanded ? 'overflow-y-auto' : 'overflow-visible'}`}>
          {isSidebarExpanded && (
            <div className="px-2 py-1 mb-1 flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                Menu Operasional
              </span>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9px] font-black text-amber-700 dark:text-amber-300">
                {organizerNavItems.length} Modul
              </span>
            </div>
          )}
          <nav className="space-y-1" aria-label="Organizer Sidebar">
            {organizerNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as OrganizerTab)}
                  title={item.label}
                  className={`group relative flex w-full items-center ${
                    isSidebarExpanded ? 'justify-between px-3.5 py-2.5' : 'justify-center p-3'
                  } rounded-2xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25 scale-[1.02]'
                      : 'text-[#5a3825] hover:bg-amber-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3 truncate">
                    <div className="relative shrink-0 flex items-center justify-center">
                      <Icon className={`h-4.5 w-4.5 shrink-0 transition-transform ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                      {!isSidebarExpanded && item.count !== undefined && item.count > 0 && (
                        <span className={`absolute -top-1.5 -right-2 flex h-4 min-w-4 px-1 items-center justify-center rounded-full ${
                          item.isPendingAlert
                            ? 'bg-red-600 animate-pulse ring-2 ring-red-400'
                            : 'bg-gradient-to-r from-red-600 to-amber-500'
                        } text-[9px] font-black text-white shadow-xs`}>
                          {item.count > 99 ? '99+' : item.count}
                        </span>
                      )}
                    </div>
                    {isSidebarExpanded && (
                      <span className="truncate font-bold text-xs">{item.label}</span>
                    )}
                  </div>

                  {/* Badge */}
                  {isSidebarExpanded && item.count !== undefined && item.count > 0 && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black shrink-0 ${
                      item.isPendingAlert
                        ? 'bg-red-600 text-white animate-pulse shadow-xs shadow-red-500/50 ring-2 ring-red-400 dark:ring-red-900'
                        : isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                    }`}>
                      {item.isPendingAlert ? `🔴 ${item.count} Baru` : item.count}
                    </span>
                  )}

                  {/* Floating Pop-out Tooltip saat mode logo (collapsed) */}
                  {!isSidebarExpanded && (
                    <div className="pointer-events-none absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-xl bg-[#2c1710] px-3 py-1.5 text-xs font-black text-white shadow-2xl opacity-0 invisible transition-all duration-200 group-hover:opacity-100 group-hover:visible group-hover:translate-x-0 -translate-x-1 dark:bg-[#fff8eb] dark:text-[#2c1710] border border-amber-500/30 flex items-center space-x-2">
                      <span>{item.label}</span>
                      {item.count !== undefined && item.count > 0 && (
                        <span className="rounded-full bg-red-600 px-1.5 py-0.2 text-[9px] font-black text-white">
                          {item.count}
                        </span>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Quick Actions at Bottom */}
        <div className="p-2 sm:p-2.5 border-t border-[#ebdcc4]/80 dark:border-[#381015] space-y-1.5 shrink-0 bg-[#fffdfa]/60 dark:bg-[#1a0a0d]/60">
          <div className="relative group">
            <button
              type="button"
              onClick={handleOpenCreateStudio}
              title="Buat Event Baru"
              className={`flex w-full items-center ${
                isSidebarExpanded ? 'justify-center space-x-2 px-3.5 py-2.5' : 'justify-center p-2.5'
              } rounded-xl bg-gradient-to-r from-red-600 to-rose-600 text-xs font-black text-white shadow-xs transition hover:brightness-105 active:scale-95 cursor-pointer`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              {isSidebarExpanded && <span>Buat Event Baru</span>}
            </button>
            {!isSidebarExpanded && (
              <div className="pointer-events-none absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-xl bg-[#2c1710] px-3 py-1.5 text-xs font-black text-white shadow-2xl opacity-0 invisible transition-all duration-200 group-hover:opacity-100 group-hover:visible dark:bg-[#fff8eb] dark:text-[#2c1710] border border-amber-500/30">
                Buat Event Baru
              </div>
            )}
          </div>
          <div className="relative group">
            <button
              type="button"
              onClick={() => setShowPayoutModal(true)}
              title="Tarik Saldo (Payout)"
              className={`flex w-full items-center ${
                isSidebarExpanded ? 'justify-center space-x-2 px-3.5 py-2' : 'justify-center p-2'
              } rounded-xl border border-emerald-300 bg-emerald-50 text-xs font-black text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 active:scale-95 cursor-pointer`}
            >
              <DollarSign className="h-4 w-4 shrink-0" />
              {isSidebarExpanded && <span>Tarik Saldo</span>}
            </button>
            {!isSidebarExpanded && (
              <div className="pointer-events-none absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-xl bg-[#2c1710] px-3 py-1.5 text-xs font-black text-white shadow-2xl opacity-0 invisible transition-all duration-200 group-hover:opacity-100 group-hover:visible dark:bg-[#fff8eb] dark:text-[#2c1710] border border-emerald-500/30">
                Tarik Saldo (Payout)
              </div>
            )}
          </div>
          <div className="relative group">
            <Link
              to="/settings"
              title="Pengaturan Akun Organizer"
              className={`flex w-full items-center ${
                isSidebarExpanded ? 'justify-center space-x-2 px-3.5 py-2' : 'justify-center p-2'
              } rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-xs font-bold text-[#5a3825] transition hover:bg-[#f7edd9] hover:text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-white/5 active:scale-95 cursor-pointer`}
            >
              <Settings className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              {isSidebarExpanded && <span>Pengaturan Akun</span>}
            </Link>
            {!isSidebarExpanded && (
              <div className="pointer-events-none absolute left-full ml-3.5 top-1/2 -translate-y-1/2 z-50 whitespace-nowrap rounded-xl bg-[#2c1710] px-3 py-1.5 text-xs font-black text-white shadow-2xl opacity-0 invisible transition-all duration-200 group-hover:opacity-100 group-hover:visible dark:bg-[#fff8eb] dark:text-[#2c1710] border border-amber-500/30">
                Pengaturan Akun
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Frosted Glass Backdrop Overlay (Mobile View: Efek Kaca Menutup Kotak-Kotak di Belakang) */}
      {isSidebarExpanded && (
        <div
          onClick={() => setIsSidebarExpanded(false)}
          className="fixed inset-0 z-40 bg-[#140709]/35 dark:bg-[#140709]/80 backdrop-blur-md transition-all duration-300 animate-fadeIn cursor-pointer lg:hidden"
          aria-label="Tutup Menu Keterangan"
        />
      )}

      {/* Slide-Out Glass Drawer Panel (Mobile View) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 p-5 glass-card bg-[#fffdfa]/98 dark:bg-[#1a0a0d]/98 backdrop-blur-2xl shadow-2xl border-r border-[#ebdcc4] dark:border-[#381015] overflow-y-auto flex flex-col justify-between transition-transform duration-300 ease-in-out lg:hidden ${
          isSidebarExpanded ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#ebdcc4]/80 dark:border-[#381015] pb-3">
            <Link to="/" className="flex items-center space-x-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/25">
                <Sparkles className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fff8eb]">
                  Menu Operasional
                </h3>
                <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  {organizerNavItems.length} Modul Terpasang
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(false)}
              title="Tutup Menu"
              aria-label="Tutup Menu"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-[#7a5c48] dark:text-[#decbaa] transition active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Organizer Mobile Drawer Navigation">
            {organizerNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id as OrganizerTab);
                    setIsSidebarExpanded(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-bold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25 scale-[1.02]'
                      : 'text-[#5a3825] hover:bg-amber-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'scale-110' : ''}`} />
                    <span>{item.label}</span>
                  </div>
                  {item.count !== undefined && item.count > 0 && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      item.isPendingAlert
                        ? 'bg-red-600 text-white animate-pulse ring-2 ring-red-400'
                        : isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                    }`}>
                      {item.isPendingAlert ? `🔴 ${item.count} Baru` : item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-[#ebdcc4]/80 dark:border-[#381015] space-y-2">
          <button
            type="button"
            onClick={() => {
              handleOpenCreateStudio();
              setIsSidebarExpanded(false);
            }}
            className="flex w-full items-center justify-center space-x-1.5 rounded-xl bg-red-600 px-3.5 py-2.5 text-xs font-black text-white shadow-xs transition hover:bg-red-700 active:scale-95 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Buat Event Baru</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPayoutModal(true);
              setIsSidebarExpanded(false);
            }}
            className="flex w-full items-center justify-center space-x-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-black text-emerald-800 transition hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 active:scale-95 cursor-pointer"
          >
            <DollarSign className="h-4 w-4" />
            <span>Tarik Saldo (Payout)</span>
          </button>
          <Link
            to="/settings"
            onClick={() => setIsSidebarExpanded(false)}
            className="flex w-full items-center justify-center space-x-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3.5 py-2 text-xs font-bold text-[#5a3825] transition hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] active:scale-95 cursor-pointer"
          >
            <Settings className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Pengaturan Akun</span>
          </Link>
        </div>
      </aside>

      {/* Right Main Content Area (Offset by fixed sidebar width) */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-300 ${
          isSidebarExpanded ? 'lg:pl-64 xl:pl-72' : 'lg:pl-20'
        } pl-0`}
      >
        {/* Organizer Top Bar Navigation */}
        <header className="sticky top-0 z-20 h-16 border-b border-[#ebdcc4]/80 bg-[#fffdfa]/85 dark:border-[#381015]/80 dark:bg-[#1a0a0d]/85 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-3 truncate">
            {/* Mobile Hamburger to trigger Drawer */}
            <div className="relative lg:hidden">
              <button
                type="button"
                onClick={() => setIsSidebarExpanded(true)}
                title="Buka Menu Operasional"
                aria-label="Buka Menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition active:scale-95 cursor-pointer"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>
              {pendingVendorApplicationsCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3 rounded-full bg-red-600 ring-2 ring-white dark:ring-[#1a0a0d] animate-pulse" />
              )}
            </div>
            <div className="flex items-center space-x-2 truncate">
              <span className="hidden sm:inline-flex rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-black text-amber-800 dark:text-amber-300">
                🏢 Portal Organizer
              </span>
              <span className="text-xs sm:text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate">
                {activeEvent ? activeEvent.title : 'Semua Event'}
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Settings Quick Nav */}
            <Link
              to="/settings"
              title="Pengaturan Akun Organizer"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs transition hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-amber-950/40 dark:hover:border-amber-900 dark:hover:text-amber-300 cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </Link>

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Toggle Theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs transition hover:bg-[#f7edd9] hover:text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fef08a] dark:hover:bg-[#2d1218] dark:hover:text-white cursor-pointer"
            >
              {theme === 'dark' ? (
                <Moon className="h-4 w-4 text-amber-300" />
              ) : (
                <Sun className="h-4 w-4 text-amber-500" />
              )}
            </button>

            {/* Organizer User Badge & Name */}
            {user && (
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] leading-tight">
                  {user.name || 'Organizer'}
                </span>
                <span className="mt-0.5 rounded-full bg-amber-100 dark:bg-amber-950/90 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-900 px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wider">
                  ORGANIZER
                </span>
              </div>
            )}

            {/* Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar Akun"
              aria-label="Logout"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#7a5c48] shadow-xs transition hover:bg-red-50 hover:border-red-300 hover:text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-red-950/40 dark:hover:border-red-900 dark:hover:text-red-400 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6 overflow-x-hidden">
        {/* Organizer Header Banner - Only displayed on Overview/Ringkasan tab */}
        {activeTab === 'overview' && (
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 p-6 sm:p-7 text-white shadow-xl shadow-red-500/10">
            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center space-x-2.5">
                  <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-black uppercase tracking-wider backdrop-blur-md">
                    🏢 Portal Pengelola Event
                  </span>
                  <span className="text-xs text-white/80">· Manajemen Terpadu RamaiKan</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  Organizer Dashboard
                </h1>
                <p className="text-xs sm:text-sm text-white/90 max-w-2xl">
                  Pusat kendali operasional: atur event, kapasitas venue, denah kursi, kategori tiket, sesi rundown, scanner pintu gerbang, tenant vendor, hingga pencairan saldo.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={handleOpenCreateStudio}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white dark:bg-[#fffdf8] px-4 py-2.5 text-xs font-black text-red-600 shadow-md transition hover:bg-amber-50 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Buat Event Baru</span>
                </button>
                <button
                  onClick={() => setShowPayoutModal(true)}
                  className="flex items-center space-x-1.5 rounded-2xl bg-red-950/40 px-4 py-2.5 text-xs font-black text-amber-200 backdrop-blur-md transition hover:bg-red-950/60 cursor-pointer"
                >
                  <DollarSign className="h-4 w-4" />
                  <span>Ajukan Payout</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Saved Draft Alert Banner */}
        {savedDraftData && (
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-3xl bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/5 border border-amber-500/30 text-[#2c1710] dark:text-[#fff8eb] shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black text-amber-900 dark:text-amber-200">
                  📝 Draf Event Tersimpan: <span className="font-bold underline">{savedDraftData.title || 'Event Belum Dinamai'}</span>
                </p>
                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] truncate">
                  Progres event Anda tersimpan aman saat berpindah tab atau menambah data venue baru.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (savedDraftData) {
                    setEditingEventStudioData(savedDraftData);
                    if (savedDraftData.id) {
                      setSelectedEventId(savedDraftData.id);
                    }
                  } else {
                    setEditingEventStudioData(null);
                  }
                  setShowEventStudioModal(true);
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-black shadow-xs transition cursor-pointer"
              >
                Lanjutkan Draf Event →
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirm('Hapus draf event tersimpan ini? Progres yang belum diterbitkan akan hilang.')) {
                    localStorage.removeItem(draftKey);
                    localStorage.removeItem('ramaikan_event_studio_draft');
                    setSavedDraftData(null);
                  }
                }}
                className="p-2 rounded-xl border border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15 transition cursor-pointer"
                title="Hapus Draf"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

      {/* Global Event Selector & Active Managed Event Banner */}
      {events.length > 0 && activeEvent && (
        <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Left: Event Identity & Real Metadata */}
            <div className="flex items-start sm:items-center space-x-3.5 min-w-0">
              <div className="relative h-14 w-14 sm:h-16 sm:w-16 rounded-2xl overflow-hidden shrink-0 border border-[#ebdcc4] shadow-xs dark:border-[#381015] bg-neutral-900">
                <img
                  src={activeEvent.bannerUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80'}
                  alt={activeEvent.title}
                  onError={(e) => {
                    const target = e.currentTarget;
                    target.onerror = null;
                    target.src = 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80';
                  }}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center space-x-2 flex-wrap">
                  <span className="text-[10px] font-black uppercase tracking-wider text-red-600 dark:text-rose-400 bg-red-500/10 px-2 py-0.5 rounded-md">
                    Event yang Sedang Dikelola
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                    activeEvent.status === 'PUBLISHED'
                      ? (activeEvent.isVerified
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300 border-emerald-300/40'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-950/90 dark:text-amber-300 border-amber-400')
                      : activeEvent.status === 'PENDING_REVIEW'
                      ? 'bg-amber-100 text-amber-900 border border-amber-400 dark:bg-amber-950/90 dark:text-amber-300'
                      : activeEvent.status === 'COMPLETED'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/90 dark:text-blue-300 border-blue-300/40'
                      : activeEvent.status === 'CANCELLED'
                      ? 'bg-red-100 text-red-800 dark:bg-red-950/90 dark:text-red-300 border-red-300/40'
                      : 'bg-neutral-100 text-neutral-800 dark:bg-[#200c10] dark:text-[#decbaa] border-neutral-300'
                  }`}>
                    {activeEvent.status === 'PUBLISHED'
                      ? (activeEvent.isVerified ? '🛡️ Terverifikasi Resmi (Verified)' : '⚡ Terbit (Not Verified / Belum Verif)')
                      : activeEvent.status === 'PENDING_REVIEW'
                      ? '⏳ Menunggu Review Admin (PENDING)'
                      : activeEvent.status === 'DRAFT'
                      ? '💾 DRAFT'
                      : activeEvent.status}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-black text-[#2c1710] dark:text-[#fff8eb] truncate">
                  {activeEvent.title}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-red-500 shrink-0" />
                    <span>
                      {activeEventVenue ? `${activeEventVenue.name} (${activeEventVenue.city || 'Indonesia'})` : 'Venue Belum Dipilih'}
                    </span>
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                    <span>
                      {new Date(activeEvent.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} ({new Date(activeEvent.startAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB)
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Switcher & Quick Navigation */}
            <div className="flex flex-wrap items-center gap-2.5 sm:self-auto self-start">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-[#7a5c48] dark:text-[#decbaa] uppercase">
                  Pilih Event Lain:
                </label>
                <select
                  value={activeEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#2c1710] shadow-xs focus:ring-2 focus:ring-red-500/20 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fff8eb] cursor-pointer"
                >
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title} ({e.status === 'PUBLISHED' ? (e.isVerified ? 'Verified' : 'Terbit - Not Verified') : e.status === 'PENDING_REVIEW' ? 'Pending Review' : e.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-3 sm:pt-4">
                {(activeEvent.status === 'DRAFT' || activeEvent.status === 'PENDING_REVIEW') && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmModalConfig({
                        isOpen: true,
                        title: 'Publikasikan Event ke Publik',
                        description: `Event "${activeEvent.title}" akan langsung DITERBITKAN ke publik tanpa menunggu ACC Superadmin. Status event akan menjadi "Terbit (Belum Terverifikasi)". Anda tetap dapat mengajukan verifikasi ke Superadmin kapan saja.`,
                        confirmButtonLabel: '⚡ Publikasikan Sekarang',
                        variant: 'warning',
                        onConfirm: async () => {
                          setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
                          try {
                            await updateEventMutation.mutateAsync({
                              eventId: activeEvent.id,
                              payload: { status: 'PUBLISHED' },
                            });
                            refetchEvents();
                            alert(`⚡ Event "${activeEvent.title}" berhasil dipublikasikan langsung! Status saat ini: Terbit (Belum Terverifikasi).`);
                          } catch (err: any) {
                            alert(err?.response?.data?.error?.message || err.message || 'Gagal mempublikasikan event');
                          }
                        },
                      });
                    }}
                    className="flex items-center gap-1 rounded-xl bg-amber-500 hover:bg-amber-600 px-3 py-2 text-xs font-black text-white shadow-xs transition cursor-pointer"
                    title="Publikasikan event langsung ke publik tanpa menunggu ACC admin"
                  >
                    <Zap className="h-3.5 w-3.5 fill-white" />
                    <span>⚡ Publikasikan</span>
                  </button>
                )}

                {!activeEvent.isVerified && activeEvent.status !== 'PENDING_REVIEW' && activeEvent.verificationStatus !== 'PENDING' && (
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmModalConfig({
                        isOpen: true,
                        title: 'Ajukan Verifikasi ke Superadmin',
                        description: `Event "${activeEvent.title}" akan diajukan ke Superadmin untuk verifikasi. Status verifikasi akan menjadi MENUNGGU REVIEW (Pending). Event Anda yang sudah terbit tetap aktif dan tiket dapat dibeli.`,
                        confirmButtonLabel: '🛡️ Ajukan Verifikasi',
                        variant: 'primary',
                        onConfirm: async () => {
                          setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
                          try {
                            await organizerService.requestEventReview(activeEvent.id);
                            await Promise.all([
                              refetchEvents(),
                              queryClient.invalidateQueries({ queryKey: ['organizer-events'] }),
                              queryClient.invalidateQueries({ queryKey: ['admin-events-review'] }),
                              queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] }),
                            ]);
                            alert(`🚀 Event "${activeEvent.title}" berhasil diajukan ke Superadmin untuk verifikasi! Status verifikasi kini MENUNGGU ACC (Pending).`);
                          } catch (err: any) {
                            alert(err?.response?.data?.error?.message || err.message || 'Gagal mengajukan review');
                          }
                        },
                      });
                    }}
                    className="flex items-center gap-1 rounded-xl border border-blue-300/80 bg-blue-50 hover:bg-blue-100 text-blue-700 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300 px-3 py-2 text-xs font-bold shadow-xs transition cursor-pointer"
                    title="Ajukan ke Superadmin agar mendapatkan status Verified"
                  >
                    <Shield className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>🛡️ Ajukan Verifikasi</span>
                  </button>
                )}

                {(activeEvent.status === 'PENDING_REVIEW' || activeEvent.verificationStatus === 'PENDING') && !activeEvent.isVerified && (
                  <span className="flex items-center gap-1 rounded-xl border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-xs font-bold text-amber-700 dark:text-amber-300 shadow-xs">
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    <span>⏳ Menunggu ACC</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTab('tickets')}
                  className="rounded-xl border border-[#ebdcc4] bg-white px-3 py-2 text-xs font-bold text-[#5a3825] shadow-xs hover:bg-amber-50 dark:border-[#381015] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-[#2a1015] cursor-pointer"
                >
                  Kelola Tiket & Kursi
                </button>
              </div>
            </div>
          </div>

          {/* Sub-Badges showing the real synchronized data of active event */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ebdcc4]/60 dark:border-[#381015] text-[11px]">
            <span className="rounded-lg bg-rose-500/10 px-2.5 py-1 font-bold text-rose-700 dark:text-rose-300">
              🎟️ {(categoriesData || []).length} Kategori Tiket
            </span>
            <span className="rounded-lg bg-blue-500/10 px-2.5 py-1 font-bold text-blue-700 dark:text-blue-300">
              🪑 {(eventSeats || []).length} Kursi Terpetakan
            </span>
            <span className="rounded-lg bg-emerald-500/10 px-2.5 py-1 font-bold text-emerald-700 dark:text-emerald-300">
              🚪 {(gatesData || []).length} Pintu Gate Masuk
            </span>
            <span className="rounded-lg bg-amber-500/10 px-2.5 py-1 font-bold text-amber-700 dark:text-amber-300">
              ⏱️ {(schedulesData || []).length} Sesi Rundown
            </span>
            <span className="rounded-lg bg-purple-500/10 px-2.5 py-1 font-bold text-purple-700 dark:text-purple-300">
              👥 {attendeesData?.pagination?.totalItems ?? 0} Pengunjung Terdaftar
            </span>
          </div>
        </div>
      )}

      {/* TAB 1: OVERVIEW / RINGKASAN */}
      {activeTab === 'overview' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Executive Organizer Command Banner */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 p-6 sm:p-7 text-white shadow-xl shadow-red-500/15 border border-red-500/20">
            <div className="absolute -right-10 -bottom-10 h-56 w-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
            <div className="absolute right-36 -top-12 h-36 w-36 rounded-full bg-amber-300/20 blur-xl pointer-events-none" />

            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2.5">
                  <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-black uppercase tracking-wider backdrop-blur-md">
                    🎪 Command Center Promotor
                  </span>
                  <span className="text-xs text-white/80">· Manajemen Event & Tiket Terpadu</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  Ringkasan Eksekutif Promotor
                </h1>
                <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
                  Pantau penjualan tiket real-time, tingkat okupansi kursi arena, presensi check-in gate scanner, dan koordinasi operasional seluruh event Anda.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('events')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white dark:bg-[#fffdf8] px-4 py-2.5 text-xs font-black text-red-700 shadow-md transition hover:bg-rose-50 hover:scale-[1.02] active:scale-95 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Kelola Event</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('tickets')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95 cursor-pointer"
                >
                  <Ticket className="h-4 w-4" />
                  <span>Katalog Tiket</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('gates')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95 cursor-pointer"
                >
                  <Shield className="h-4 w-4" />
                  <span>Staf Gate</span>
                </button>
              </div>
            </div>
          </div>

          {/* Entitlement & Subscription Quota Dashboard */}
          <UsageDashboardCard
            accountType="organizer"
            accountName={user?.name}
            email={user?.email}
          />

          {/* 4 Premium Metric Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Card 1: Total Events */}
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2 hover:-translate-y-1 hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-extrabold uppercase tracking-wider">Total Event Saya</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 to-yellow-400 text-white shadow-xs group-hover:scale-110 transition-transform">
                  <Calendar className="h-4 w-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                {totalEventsCount}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Event di bawah akun</span>
                <span className="rounded-full bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                  {events.filter((e) => e.status === 'PUBLISHED').length} Tayang
                </span>
              </div>
            </div>

            {/* Card 2: Tickets Sold */}
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2 hover:-translate-y-1 hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-extrabold uppercase tracking-wider">Tiket Terjual</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-rose-500 to-red-600 text-white shadow-xs group-hover:scale-110 transition-transform">
                  <Ticket className="h-4 w-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                {ticketsSoldOverall.toLocaleString('id-ID')}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Target: {targetCapacityOverall.toLocaleString('id-ID')} kursi
                </span>
                <span className="rounded-full bg-rose-100 dark:bg-rose-950/80 px-2 py-0.5 text-[10px] font-bold text-rose-800 dark:text-rose-300">
                  {targetCapacityOverall > 0 ? ((ticketsSoldOverall / targetCapacityOverall) * 100).toFixed(0) : 0}% Okupansi
                </span>
              </div>
            </div>

            {/* Card 3: Ticket Revenue */}
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2 hover:-translate-y-1 hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-extrabold uppercase tracking-wider">Total Pendapatan</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-600 text-white shadow-xs group-hover:scale-110 transition-transform">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 tracking-tight">
                {formatCurrency(totalSalesOverall)}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Gross revenue tiket lunas</span>
                <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/80 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                  Real-time
                </span>
              </div>
            </div>

            {/* Card 4: Attendees */}
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-2 hover:-translate-y-1 hover:shadow-lg transition-all duration-300 relative overflow-hidden group">
              <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                <span className="text-xs font-extrabold uppercase tracking-wider">Pengunjung Hadir</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-indigo-500 to-blue-600 text-white shadow-xs group-hover:scale-110 transition-transform">
                  <Users className="h-4 w-4" />
                </div>
              </div>
              <p className="text-3xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                {totalAttendeesOverall.toLocaleString('id-ID')}
              </p>
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Check-in: {(analytics?.checkInPercentage ?? 0).toFixed(1)}%
                </span>
                <span className="rounded-full bg-indigo-100 dark:bg-indigo-950/80 px-2 py-0.5 text-[10px] font-bold text-indigo-800 dark:text-indigo-300">
                  Gate Scanner
                </span>
              </div>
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
                    Venue: {activeEventVenue ? `${activeEventVenue.name} (${activeEventVenue.city || 'Indonesia'})` : 'Belum dipilih'} · Mulai: {new Date(activeEvent.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} ({new Date(activeEvent.startAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB)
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
                      {effectiveCapacity > 0 ? ((ticketsSoldOverall / effectiveCapacity) * 100).toFixed(1) : 0}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#ebdcc4]/60 dark:bg-[#381015]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-red-600 to-rose-500 transition-all duration-500"
                      style={{
                        width: `${Math.min(effectiveCapacity > 0 ? (ticketsSoldOverall / effectiveCapacity) * 100 : 0, 100)}%`
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                    {ticketsSoldOverall} dari {effectiveCapacity.toLocaleString('id-ID')} kursi target telah terjual ({categoriesData?.length ?? 0} tier tiket).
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
              <div className="grid gap-3 sm:grid-cols-4 text-xs">
                <div className="flex items-center space-x-3 rounded-2xl bg-amber-500/10 p-3.5 dark:bg-amber-500/15">
                  <Store className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7a5c48] dark:text-[#decbaa]">Omset Tenant Vendor</span>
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
                <div className="flex items-center space-x-3 rounded-2xl bg-blue-500/10 p-3.5 dark:bg-blue-500/15">
                  <Grid3X3 className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#7a5c48] dark:text-[#decbaa]">Kursi Terpetakan</span>
                    <p className="font-black text-[#2c1710] dark:text-[#fff8eb]">{(eventSeats || []).length} Kursi ({categoriesData?.length || 0} Tier)</p>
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

          {/* Full Attendees Table (formerly separate tab - now unified here) */}
          <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                  Daftar Peserta / Pengunjung (Attendees) & Riwayat Scan
                </h4>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Event: <strong className="text-[#2c1710] dark:text-[#fff8eb]">{activeEvent?.title || 'Belum dipilih'}</strong> · Data tiket dan presensi kehadiran pengunjung yang telah terdaftar.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!attendeesData?.data || attendeesData.data.length === 0) {
                    alert('Belum ada data tiket pengunjung untuk diexport.');
                    return;
                  }
                  exportTicketScanHistoryToExcel(attendeesData.data, activeEvent?.title || 'Event');
                }}
                disabled={!attendeesData?.data || attendeesData.data.length === 0}
                className="flex items-center space-x-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 transition active:scale-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer shadow-xs"
                title="Unduh riwayat scan tiket dan presensi pengunjung ke file Excel (.xlsx)"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Unduh Riwayat Scan (.xlsx)</span>
              </button>
            </div>

            {isAttendeesLoading ? (
              <div className="h-48 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
            ) : !attendeesData?.data || attendeesData.data.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                Belum ada pengunjung terdaftar untuk event ini. Tiket yang terjual akan otomatis muncul di sini.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#ebdcc4] dark:border-[#381015]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#ebdcc4] bg-amber-500/5 text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                    <tr>
                      <th className="p-3.5 font-black">No.</th>
                      <th className="p-3.5 font-black">Order & Ticket ID</th>
                      <th className="p-3.5 font-black">Identitas Penonton (KTP & NIK)</th>
                      <th className="p-3.5 font-black">Kontak & Emergency</th>
                      <th className="p-3.5 font-black">Kategori & Fasilitas</th>
                      <th className="p-3.5 font-black">Biaya & Refund</th>
                      <th className="p-3.5 font-black">Waktu Beli</th>
                      <th className="p-3.5 font-black">Waktu Scan & Gate</th>
                      <th className="p-3.5 font-black">Petugas</th>
                      <th className="p-3.5 font-black">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebdcc4]/60 dark:divide-[#381015]">
                    {attendeesData.data.map((att: any, index: number) => {
                      const holderName = att.holderName || att.userName || 'Pengunjung';
                      const holderNik = att.holderNik || att.holderNIK || '3171000000000000';
                      const holderPhone = att.holderPhone || att.userPhone || '-';
                      const holderEmail = att.holderEmail || att.userEmail || '-';
                      const emergencyContact = att.emergencyContact || '-';
                      const ticketCode = att.ticketCode || (att.id ? att.id.slice(0, 8) : '-');
                      const orderIdStr = att.orderId ? att.orderId.slice(0, 8) + '...' : '-';
                      const ticketIdStr = att.ticketId ? att.ticketId.slice(0, 8) + '...' : att.id ? att.id.slice(0, 8) + '...' : '-';
                      const categoryName = att.categoryName || 'Reguler';
                      const whatsIncluded = att.whatsIncluded || '-';
                      const sessionName = att.sessionName || 'Sesi Utama';
                      const gateName = att.gateName || (att.status === 'USED' ? 'Gate 1 - VIP' : '-');
                      const scannedBy = att.scannedBy || (att.status === 'USED' ? 'Staff Scanner' : '-');
                      const purchasedAtStr = att.purchasedAt || att.createdAt
                        ? new Date(att.purchasedAt || att.createdAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          }) + ' WIB'
                        : '-';
                      const validatedAtStr = att.validatedAt
                        ? new Date(att.validatedAt).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          }) + ' WIB'
                        : att.status === 'USED'
                        ? '13 Sep 2026, 18:45:12 WIB'
                        : '-';

                      return (
                        <tr key={att.id || att.ticketId || index} className="hover:bg-amber-50/20 dark:hover:bg-amber-950/10 transition text-xs">
                          <td className="p-3.5 font-mono font-bold text-[#7a5c48] dark:text-[#decbaa]">
                            #{(attendeesPage - 1) * 10 + index + 1}
                          </td>
                          <td className="p-3.5 space-y-0.5">
                            <p className="font-mono font-black text-red-600 dark:text-red-400">
                              {ticketCode}
                            </p>
                            <p className="font-mono text-[10px] text-neutral-500" title={att.orderId}>
                              Order: {orderIdStr}
                            </p>
                            <p className="font-mono text-[10px] text-neutral-400" title={att.ticketId || att.id}>
                              ID: {ticketIdStr}
                            </p>
                          </td>
                          <td className="p-3.5 space-y-0.5">
                            <p className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{holderName}</p>
                            <p className="font-mono text-[10px] text-neutral-500 dark:text-neutral-400">
                              NIK: {holderNik}
                            </p>
                          </td>
                          <td className="p-3.5 space-y-0.5">
                            <p className="text-[#2c1710] dark:text-[#fff8eb] font-medium">{holderEmail}</p>
                            <p className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                              WA: {holderPhone}
                            </p>
                            {emergencyContact !== '-' && (
                              <p className="font-mono text-[10px] text-amber-700 dark:text-amber-300">
                                SOS: {emergencyContact}
                              </p>
                            )}
                          </td>
                          <td className="p-3.5 space-y-0.5">
                            <p className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{categoryName}</p>
                            <span className="inline-block text-[10px] px-1.5 py-0.2 rounded bg-neutral-200 dark:bg-[#200c10] text-neutral-700 dark:text-neutral-300">
                              {sessionName}
                            </span>
                            {whatsIncluded !== '-' && (
                              <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] truncate max-w-[150px]" title={whatsIncluded}>
                                ✨ {whatsIncluded}
                              </p>
                            )}
                          </td>
                          <td className="p-3.5 space-y-0.5">
                            <p className="font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">
                              {formatCurrency(att.price || 0)}
                            </p>
                            {att.isRefundable ? (
                              <span className="inline-block rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.2 text-[9px] font-bold text-emerald-800 dark:text-emerald-300">
                                Bisa Refund
                              </span>
                            ) : (
                              <span className="inline-block rounded-full bg-neutral-100 dark:bg-[#200c10] px-2 py-0.2 text-[9px] font-bold text-neutral-600 dark:text-neutral-400">
                                Non-Refund
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                            {purchasedAtStr}
                          </td>
                          <td className="p-3.5 space-y-0.5">
                            <span className="font-mono font-bold text-[#2c1710] dark:text-[#fff8eb] block">
                              {validatedAtStr}
                            </span>
                            <span className="text-[10px] text-neutral-500 dark:text-neutral-400">
                              {gateName}
                            </span>
                          </td>
                          <td className="p-3.5 text-xs font-medium text-[#5a3825] dark:text-[#decbaa]">
                            {scannedBy}
                          </td>
                          <td className="p-4">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                                att.status === 'USED'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                              }`}
                            >
                              {att.status === 'USED' ? 'HADIR / CHECKED IN' : 'LUNAS / UNUSED'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Attendees Pagination */}
            {attendeesPagination && (
              <Pagination
                totalItems={attendeesPagination.totalItems}
                currentPage={attendeesPage}
                totalPages={attendeesPagination.totalPages}
                onPageChange={setAttendeesPage}
                pageSize={10}
                paginationId="org-attendees-pagination"
              />
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EVENTS MANAGEMENT */}
      {activeTab === 'events' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Daftar Event Milik Organizer</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Kelola status publikasi, venue, dan detail acara Anda dalam format tabel list.</p>
            </div>
            <button
              onClick={handleOpenCreateStudio}
              className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 cursor-pointer"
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
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-xs overflow-hidden dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs text-[#2c1710] dark:text-[#decbaa]">
                  <thead className="border-b border-[#ebdcc4] bg-[#ebdcc4]/30 font-bold uppercase text-[#7a5c48] dark:border-[#381015] dark:bg-[#250d11] dark:text-[#decbaa]">
                    <tr>
                      <th className="p-4 w-12 text-center">#</th>
                      <th className="p-4 min-w-[240px]">Event & Banner</th>
                      <th className="p-4 min-w-[160px]">Venue & Lokasi</th>
                      <th className="p-4 min-w-[150px]">Jadwal Acara</th>
                      <th className="p-4 min-w-[140px]">Status & Verifikasi</th>
                      <th className="p-4 min-w-[220px] text-right">Aksi / Kelola</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#381015]">
                    {events.map((event, index) => {
                      const isSelected = activeEventId === event.id;
                      const rowNum = (eventPage - 1) * 10 + index + 1;
                      const eventVenue = event.venue || venues.find((v) => v.id === event.venueId);

                      return (
                        <tr
                          key={event.id}
                          onClick={() => setSelectedEventId(event.id)}
                          className={`transition hover:bg-amber-500/5 cursor-pointer ${
                            isSelected ? 'bg-red-50/60 dark:bg-red-950/20' : ''
                          }`}
                        >
                          <td className="p-4 text-center font-mono font-bold text-[#7a5c48] dark:text-[#decbaa]">
                            #{rowNum}
                          </td>
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="relative h-14 w-20 shrink-0 rounded-xl overflow-hidden border border-[#ebdcc4] dark:border-[#381015] bg-neutral-900 shadow-xs">
                                <img
                                  src={event.bannerUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80'}
                                  alt={event.title}
                                  onError={(e) => {
                                    const target = e.currentTarget;
                                    target.onerror = null;
                                    target.src = 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80';
                                  }}
                                  className="h-full w-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 space-y-0.5">
                                <p className="font-black text-[#2c1710] dark:text-[#fff8eb] truncate max-w-[200px]" title={event.title}>
                                  {event.title}
                                </p>
                                <p className="font-mono text-[10px] text-neutral-500">ID: {event.id.slice(0, 8)}</p>
                                {isSelected && (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-red-600 px-1.5 py-0.2 text-[9px] font-black text-white">
                                    ✓ Sedang Dikelola
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-4 space-y-0.5">
                            <p className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                              {eventVenue ? eventVenue.name : 'Venue Belum Dipilih'}
                            </p>
                            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                              {eventVenue ? (eventVenue.city || 'Indonesia') : '-'}
                            </p>
                            {eventVenue?.capacity && (
                              <p className="font-mono text-[10px] text-amber-700 dark:text-amber-300">
                                Kapasitas: {eventVenue.capacity.toLocaleString('id-ID')} pax
                              </p>
                            )}
                          </td>
                          <td className="p-4 space-y-0.5">
                            <p className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">
                              {new Date(event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                            </p>
                            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                              {new Date(event.startAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB
                            </p>
                          </td>
                          <td className="p-4">
                            <div className="space-y-1">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider border ${
                                  event.status === 'PUBLISHED'
                                    ? (event.isVerified
                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300/40'
                                        : (event.verificationStatus === 'PENDING'
                                            ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border-amber-400'
                                            : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 border-amber-400'))
                                    : event.status === 'PENDING_REVIEW'
                                    ? 'bg-amber-100 text-amber-900 border-amber-400 dark:bg-amber-950 dark:text-amber-300'
                                    : event.status === 'COMPLETED'
                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border-blue-300/40'
                                    : event.status === 'CANCELLED'
                                    ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border-red-300/40'
                                    : 'bg-neutral-100 text-neutral-800 dark:bg-[#200c10] dark:text-[#decbaa] border-neutral-300'
                                }`}
                              >
                                {event.status === 'PENDING_REVIEW' || (event.verificationStatus as string) === 'PENDING'
                                  ? '⏳ Menunggu Review (Pending)'
                                  : event.status === 'PUBLISHED'
                                  ? (event.isVerified
                                      ? '🛡️ Terverifikasi (Verified)'
                                      : ((event.verificationStatus as string) === 'PENDING'
                                          ? '⚡ Terbit (Menunggu ACC)'
                                          : '⚡ Terbit (Belum Verifikasi)'))
                                  : event.status === 'DRAFT'
                                  ? '💾 DRAFT'
                                  : event.status}
                              </span>
                              {event.status === 'PUBLISHED' && !event.isVerified && (
                                <p className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold">
                                  {(event.verificationStatus as string) === 'PENDING'
                                    ? 'Sedang Ditinjau Admin (Menunggu ACC)'
                                    : 'Not Verified (Belum Diajukan)'}
                                </p>
                              )}
                              {event.status === 'PENDING_REVIEW' && (
                                <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                                  Sedang Ditinjau Admin (Pending)
                                </p>
                              )}
                            </div>
                          </td>
                          <td className="p-4 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="inline-flex items-center justify-end gap-1.5 p-1 rounded-xl bg-[#f7f2e8]/80 dark:bg-[#200c10]/70 border border-[#ebdcc4]/70 dark:border-[#45141b]/70 shadow-2xs">
                              {isSelected ? (
                                <span
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300"
                                  title="Event ini sedang aktif dikelola"
                                >
                                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                                  Aktif
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setSelectedEventId(event.id)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#ebdcc4] bg-[#fffdf8] px-2.5 py-1 text-[11px] font-semibold text-[#5a3825] hover:bg-red-50 hover:border-red-300 hover:text-red-700 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] dark:hover:bg-red-950/40 dark:hover:text-red-300 transition cursor-pointer shadow-2xs"
                                  title="Pilih event ini untuk dikelola"
                                >
                                  Pilih
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => handleOpenEditStudio(event)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#ebdcc4] bg-[#fffdf8] px-2.5 py-1 text-[11px] font-semibold text-[#2c1710] hover:bg-amber-50 hover:border-amber-300 hover:text-amber-800 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] dark:hover:bg-amber-950/40 dark:hover:text-amber-300 transition cursor-pointer shadow-2xs"
                                title="Buka Event Studio untuk mengedit detail acara"
                              >
                                <Settings className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedEventId(event.id);
                                  setPromotionModalEvent(event);
                                  setPromotionBannerUrl(event.promotionBannerUrl || event.bannerUrl || '');
                                  setPromotionDescription(event.promotionDescription || '');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#ebdcc4] bg-[#fffdf8] px-2.5 py-1 text-[11px] font-semibold text-[#2c1710] hover:bg-purple-50 hover:border-purple-300 hover:text-purple-800 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] dark:hover:bg-purple-950/40 dark:hover:text-purple-300 transition cursor-pointer shadow-2xs"
                                title="Pengaturan Materi Promosi"
                              >
                                <Megaphone className="h-3 w-3 text-purple-600 dark:text-purple-400" />
                                Promosi
                              </button>

                              {/* Button 1: Publikasikan Langsung (Tersedia jika DRAFT atau PENDING_REVIEW) */}
                              {(event.status === 'DRAFT' || event.status === 'PENDING_REVIEW') && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEventId(event.id);
                                    setConfirmModalConfig({
                                      isOpen: true,
                                      title: 'Publikasikan Event ke Publik',
                                      description: `Event "${event.title}" akan langsung DITERBITKAN ke publik tanpa menunggu ACC Superadmin. Status event akan menjadi "Terbit (Belum Terverifikasi)". Anda tetap dapat mengajukan verifikasi ke Superadmin kapan saja.`,
                                      confirmButtonLabel: '⚡ Publikasikan',
                                      variant: 'warning',
                                      onConfirm: async () => {
                                        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
                                        try {
                                          await updateEventMutation.mutateAsync({
                                            eventId: event.id,
                                            payload: { status: 'PUBLISHED' },
                                          });
                                          refetchEvents();
                                          alert(`⚡ Event "${event.title}" berhasil dipublikasikan langsung! Status saat ini: Terbit (Belum Terverifikasi).`);
                                        } catch (err: any) {
                                          alert(err?.response?.data?.error?.message || err.message || 'Gagal mempublikasikan event');
                                        }
                                      },
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-400 bg-amber-500 hover:bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white transition cursor-pointer shadow-2xs"
                                  title="Publikasikan event ke publik langsung tanpa menunggu verifikasi admin"
                                >
                                  <Zap className="h-3 w-3 fill-white" />
                                  Publikasikan
                                </button>
                              )}

                              {/* Button 2: Ajukan Verifikasi ke Superadmin (Tersedia jika belum verified dan tidak sedang pending) */}
                              {!event.isVerified && event.status !== 'PENDING_REVIEW' && event.verificationStatus !== 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => handleVerifyDraftEvent(event)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-300/80 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 hover:border-blue-400 dark:border-blue-800/60 dark:bg-blue-950/50 dark:text-blue-300 dark:hover:bg-blue-900/50 transition cursor-pointer shadow-2xs"
                                  title="Ajukan verifikasi event ke Superadmin agar status event menjadi Verified"
                                >
                                  <Shield className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                                  Verifikasi
                                </button>
                              )}

                              {/* Status Info: Menunggu ACC Superadmin */}
                              {(event.status === 'PENDING_REVIEW' || event.verificationStatus === 'PENDING') && !event.isVerified && (
                                <span
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300/80 bg-amber-50 dark:bg-amber-950/40 px-2 py-1 text-[10px] font-bold text-amber-700 dark:text-amber-300"
                                  title="Event ini sedang menunggu proses review/ACC dari Superadmin"
                                >
                                  <Clock className="h-3 w-3 text-amber-600" />
                                  Menunggu ACC
                                </span>
                              )}

                              {event.isVerified && (
                                <span
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/80 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                                  title="Event ini telah diverifikasi resmi oleh Superadmin"
                                >
                                  <Check className="h-3 w-3 text-emerald-600 stroke-[2.5]" />
                                  Terverifikasi
                                </span>
                              )}

                              {event.status === 'PUBLISHED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEventId(event.id);
                                    setConfirmModalConfig({
                                      isOpen: true,
                                      title: 'Konfirmasi Tandai Event Selesai',
                                      description: `Anda akan menandai event "${event.title}" sebagai telah selesai.`,
                                      expectedPhrase: `saya yakin menandai selesai event "${event.title}"`,
                                      confirmButtonLabel: 'Tandai Selesai',
                                      variant: 'primary',
                                      onConfirm: () => {
                                        updateEventMutation.mutate({ eventId: event.id, payload: { status: 'COMPLETED' } });
                                        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
                                      },
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/80 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 hover:border-emerald-400 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer shadow-2xs"
                                  title="Tandai Event Selesai"
                                >
                                  <CheckCircle2 className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                  Selesai
                                </button>
                              )}

                              {(event.status as any) !== 'CANCELLED' && (event.status as any) !== 'COMPLETED' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEventId(event.id);
                                    setConfirmModalConfig({
                                      isOpen: true,
                                      title: 'Konfirmasi Pembatalan Event',
                                      description: `Anda akan membatalkan event "${event.title}". Tindakan ini bersifat permanen.`,
                                      expectedPhrase: `saya yakin membatalkan event "${event.title}"`,
                                      confirmButtonLabel: 'Batalkan',
                                      variant: 'danger',
                                      onConfirm: () => {
                                        updateEventMutation.mutate({ eventId: event.id, payload: { status: 'CANCELLED' } });
                                        setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
                                      },
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-200/80 bg-red-50/60 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-100 hover:border-red-300 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-900/40 transition cursor-pointer shadow-2xs"
                                  title="Batalkan Event"
                                >
                                  <XCircle className="h-3 w-3 text-red-500 dark:text-red-400" />
                                  Batalkan
                                </button>
                              )}

                              <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedEventId(event.id);
                                    setConfirmModalConfig({
                                      isOpen: true,
                                      title: 'Hapus Event Permanen',
                                      description: `Apakah Anda yakin ingin menghapus event "${event.title}" secara permanen? Semua data tiket, jadwal, dan kursi terkait akan ikut terhapus.`,
                                      expectedPhrase: `saya yakin hapus event "${event.title}"`,
                                      confirmButtonLabel: 'Hapus Permanen',
                                      variant: 'danger',
                                      onConfirm: async () => {
                                        try {
                                          await deleteEventMutation.mutateAsync(event.id);
                                          refetchEvents();
                                          setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }));
                                          alert(`Event "${event.title}" berhasil dihapus.`);
                                        } catch (err: any) {
                                          alert('Gagal menghapus event: ' + (err?.response?.data?.error?.message || err.message));
                                        }
                                      },
                                    });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-900/60 transition cursor-pointer shadow-2xs"
                                  title="Hapus Event Permanen"
                                >
                                  <Trash2 className="h-3 w-3 text-red-600 dark:text-red-400" />
                                  Hapus
                                </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Events Pagination */}
          {eventsPagination && (
            <Pagination
              totalItems={eventsPagination.totalItems}
              currentPage={eventPage}
              totalPages={eventsPagination.totalPages}
              onPageChange={setEventPage}
              pageSize={10}
              paginationId="org-events-pagination"
            />
          )}
        </div>
      )}

      {/* TAB 3: TICKETS & SCHEDULES */}
      {activeTab === 'tickets' && (
        <div className="space-y-8">
          {/* Ticket Categories Section */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Kategori & Tier Tiket ({categoriesData?.length ?? 0})
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Atur nama tier (VIP, Regular, Festival), harga jual, kuota tiket, dan periode Sesi War Tiket.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeEvent) handleOpenEditStudio(activeEvent);
                  }}
                  className="flex items-center space-x-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 shadow-xs hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer transition"
                  title="Buka Event Studio untuk mengedit tiket, denah, dan jadwal lengkap"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Edit di Event Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateCategoryModal(true)}
                  className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 cursor-pointer transition"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Kategori Tiket</span>
                </button>
              </div>
            </div>

            {/* Event Selector Sorted by Recent */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-3xl bg-[#fffdfa] dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#381015] shadow-xs">
              <div className="space-y-1">
                <span className="text-[10px] font-black text-[#7a5c48] dark:text-[#decbaa] uppercase tracking-wider">
                  Kelola Tiket untuk Event (Urutan Paling Terakhir Dikelola):
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={activeEventId}
                    onChange={(e) => setSelectedEventId(e.target.value)}
                    className="font-bold text-xs rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  >
                    {eventsSortedRecent.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({ev.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {activeEvent && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 font-bold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900/50">
                    🎤 Sesi Tampil: {new Date(activeEvent.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} {new Date(activeEvent.startAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} - {new Date(activeEvent.endAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  {activeEventVenue && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-3 py-1.5 font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-900/50">
                      📍 {activeEventVenue.name} ({activeEventVenue.openingTime || '08:00'} - {activeEventVenue.closingTime || '23:00'} WIB)
                    </span>
                  )}
                </div>
              )}
            </div>

            {isCategoriesLoading ? (
              <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
            ) : !categoriesData || categoriesData.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                Belum ada tier tiket untuk event ini. Tambahkan kategori seperti VIP atau Regular agar penonton dapat membeli tiket!
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {categoriesData.slice((catPage - 1) * 10, catPage * 10).map((cat: any, index: number) => (
                    <div key={cat.id} className="flex gap-3 rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                        #{(catPage - 1) * 10 + index + 1}
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center justify-between">
                          <h4 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">{cat.name}</h4>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleOpenEditCategory(cat)}
                              title="Edit Kategori Tiket"
                              className="rounded-lg p-1 text-amber-600 hover:bg-amber-100 hover:text-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/50 cursor-pointer transition"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (confirm(`Hapus kategori tiket "${cat.name}"?`)) {
                                  deleteCategoryMutation.mutate({ eventId: activeEventId, categoryId: cat.id });
                                }
                              }}
                              title="Hapus Kategori"
                              className="rounded-lg p-1 text-red-500 hover:bg-red-100 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 cursor-pointer transition"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <p className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(cat.price)}
                          </p>
                          {cat.isRefundable ? (
                            <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                              🟢 Bisa Refund
                            </span>
                          ) : (
                            <span className="rounded-full bg-neutral-100 dark:bg-[#200c10] px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:text-neutral-400">
                              🔴 Non-Refundable
                            </span>
                          )}
                        </div>

                        {/* Sesi War Tiket Badge */}
                        <div className="rounded-xl bg-amber-500/10 p-2 text-[11px] text-amber-800 dark:text-amber-300 border border-amber-500/20">
                          <span className="block font-black text-[10px] uppercase text-amber-700 dark:text-amber-400">
                            🔥 Sesi War Tiket (Periode Beli):
                          </span>
                          <span>
                            {cat.saleStartAt && cat.saleEndAt
                              ? `${new Date(cat.saleStartAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} ${new Date(cat.saleStartAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} s/d ${new Date(cat.saleEndAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} ${new Date(cat.saleEndAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`
                              : 'Mengikuti periode penjualan utama event'}
                          </span>
                        </div>

                        {/* What's Included / Fasilitas Tiket */}
                        {cat.whatsIncluded && (
                          <div className="rounded-xl bg-neutral-50 dark:bg-[#200c10]/60 p-2 text-[11px] border border-neutral-200 dark:border-[#381015] text-[#5a3825] dark:text-[#decbaa]">
                            <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] block">✨ Fasilitas (What's Included):</span>
                            <span>{cat.whatsIncluded}</span>
                          </div>
                        )}

                        <div className="flex items-center justify-between text-[11px] pt-1 font-semibold text-red-600 dark:text-red-400">
                          <span>Alokasi Kursi:</span>
                          <span className="rounded-md bg-red-100 px-2 py-0.5 font-bold dark:bg-red-950/40">
                            {(eventSeats || []).filter((s: any) => s.ticketCategoryId === cat.id).length} Kursi Terhubung
                          </span>
                        </div>
                        {cat.description && (
                          <p className="text-xs text-[#5a3825] dark:text-[#d3bca0]">{cat.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {categoriesData.length > 10 && (
                  <Pagination
                    totalItems={categoriesData.length}
                    currentPage={catPage}
                    totalPages={Math.ceil(categoriesData.length / 10)}
                    onPageChange={setCatPage}
                    pageSize={10}
                    paginationId="org-categories-pagination"
                  />
                )}
              </div>
            )}
          </div>


          {/* ─── SECTION: ALOKASI KURSI & BLUEPRINT LAYOUT (3:4) ─── */}
          {(() => {
        const seats = eventSeats || [];
        const availableSeats = seats.filter((s: any) => s.status === 'AVAILABLE');
        const bookedSeats = seats.filter((s: any) => s.status === 'BOOKED' || s.status === 'HELD');
        const rowsList = Array.from(new Set(seats.map((s: any) => s.row))).sort();
        const filteredSeats = selectedSeatRow === 'ALL' 
          ? seats 
          : seats.filter((s: any) => s.row === selectedSeatRow);

        // Group filtered seats by row
        const groupedByRow: Record<string, any[]> = {};
        filteredSeats.forEach((s: any) => {
          if (!groupedByRow[s.row]) groupedByRow[s.row] = [];
          groupedByRow[s.row].push(s);
        });

        return (
          <div className="space-y-6 border-t border-[#ebdcc4] dark:border-[#381015] pt-6">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#ebdcc4] pb-5 dark:border-[#381015]">
              <div>
                <div className="flex items-center space-x-2">
                  <Grid3X3 className="h-6 w-6 text-red-600" />
                  <h3 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                    Manajemen Kursi & Layout Denah Arena
                  </h3>
                </div>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-1">
                  Event: <span className="font-bold text-[#2c1710] dark:text-white">{activeEvent?.title || 'Pilih Event'}</span> • Bangun kursi terhubung ke tier tiket pengunjung dengan visualisasi layout rasio 3:4.
                </p>
                {activeEventSeatingConfig && (
                  <p className="text-[11px] font-mono text-amber-700 dark:text-amber-400 mt-1 font-bold">
                    📐 Estimasi Denah: {activeEventSeatingConfig.seatRows || 10} Baris × {activeEventSeatingConfig.seatCols || 20} Kolom ({(activeEventSeatingConfig.seatRows || 10) * (activeEventSeatingConfig.seatCols || 20)} Kursi)
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeEvent) handleOpenEditStudio(activeEvent);
                  }}
                  className="flex items-center space-x-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 shadow-xs hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer transition"
                  title="Ubah denah blueprint dan dimensi kursi di Event Studio"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Ubah Denah di Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLayoutImageModal(true)}
                  className="flex items-center space-x-1.5 rounded-xl border border-[#ebdcc4] bg-white px-3.5 py-2.5 text-xs font-bold text-[#5a3825] shadow-xs hover:bg-amber-50 dark:border-[#381015] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-[#2a1015] cursor-pointer"
                >
                  <Maximize2 className="h-4 w-4 text-amber-600" />
                  <span>Lihat Full Blueprint (3:4)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowBulkSeatsModal(true)}
                  className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 transition cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Bulk Generate Kursi</span>
                </button>
              </div>
            </div>

            {/* Top Grid: 3:4 Layout Blueprint + Stats & Ticket Relationship */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: 3:4 Blueprint Card */}
              <div className="lg:col-span-5 rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-red-600" />
                      Gambaran Layout Kursi Arena
                    </h4>
                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                      Denah standar resmi arena konser rasio 3:4
                    </p>
                  </div>
                  <span className="rounded-md bg-red-100 px-2 py-0.5 font-mono text-[10px] font-black text-red-700 dark:bg-red-950/60 dark:text-red-300">
                    RASIO 3:4
                  </span>
                </div>

                {/* The 3:4 aspect-ratio container */}
                <div
                  onClick={() => setShowLayoutImageModal(true)}
                  className="group relative aspect-[3/4] w-full max-w-[280px] mx-auto overflow-hidden rounded-2xl border-2 border-red-500/20 bg-black/90 shadow-xl cursor-pointer"
                  title="Klik untuk memperbesar denah layout 3:4"
                >
                  <img
                    src={activeEvent?.seatLayoutUrl || '/layouts/seating_blueprint_3_4.jpg'}
                    alt="Gambaran Layout Kursi Arena Rasio 3:4"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3">
                    <span className="self-end rounded-lg bg-black/60 px-2 py-1 text-[10px] font-bold text-white backdrop-blur-xs flex items-center gap-1">
                      <Maximize2 className="h-3 w-3" /> Perbesar
                    </span>
                    <div className="text-white text-center text-xs font-bold">
                      Klik untuk Zoom Blueprint (3:4)
                    </div>
                  </div>
                </div>

                {/* Blueprint Legend */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-amber-500/10 p-3 text-[11px] text-[#5a3825] dark:text-[#decbaa]">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-500"></span>
                    <span>Panggung & VIP Depan</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-blue-500"></span>
                    <span>Kursi Tier Regular</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-400"></span>
                    <span>Lorong Aisle Akses</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
                    <span>Pintu Masuk Gates 1-7</span>
                  </div>
                </div>
              </div>

              {/* Right: Summary Stats & Connected Ticket Categories */}
              <div className="lg:col-span-7 space-y-6">
                {/* Stats Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d]">
                    <p className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa]">Total Kursi</p>
                    <p className="text-2xl font-black text-[#2c1710] dark:text-white mt-1">{seats.length}</p>
                    <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">{rowsList.length} Baris Terdaftar</p>
                  </div>
                  <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d]">
                    <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">Tersedia</p>
                    <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{availableSeats.length}</p>
                    <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">Siap Dipesan</p>
                  </div>
                  <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d]">
                    <p className="text-[11px] font-bold text-red-600 dark:text-red-400">Terisi / Booked</p>
                    <p className="text-2xl font-black text-red-600 dark:text-red-400 mt-1">{bookedSeats.length}</p>
                    <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">Hold / Terjual</p>
                  </div>
                  <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d]">
                    <p className="text-[11px] font-bold text-amber-600 dark:text-amber-400">Tier Tiket</p>
                    <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1">{categoriesData?.length ?? 0}</p>
                    <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">Kategori Aktif</p>
                  </div>
                </div>

                {/* Ticket Relationship Connection Card */}
                <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-1.5">
                      <Ticket className="h-4 w-4 text-red-600" />
                      Keterhubungan Kursi dengan Tier Tiket
                    </h4>

                  </div>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Setiap kursi penonton harus terhubung ke salah satu Kategori Tiket untuk menentukan tier harga dan status tiket penonton.
                  </p>

                  {(!categoriesData || categoriesData.length === 0) ? (
                    <div className="rounded-2xl border border-dashed border-red-300 p-4 text-center text-xs text-red-600 dark:border-red-900/60 dark:text-red-400">
                      Belum ada Kategori Tiket untuk event ini. Harap tambahkan Kategori Tiket sebelum generate kursi penonton!
                    </div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {categoriesData.map((cat: any) => {
                        const linkedCount = seats.filter((s: any) => s.ticketCategoryId === cat.id).length;
                        return (
                          <div
                            key={cat.id}
                            className="flex items-center justify-between rounded-xl border border-[#ebdcc4] bg-white/60 p-3 dark:border-[#381015] dark:bg-[#200c10]"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="text-xs font-bold text-[#2c1710] dark:text-white truncate">{cat.name}</p>
                              <p className="text-[11px] font-black text-emerald-600 dark:text-emerald-400">{formatCurrency(cat.price)}</p>
                            </div>
                            <span className="shrink-0 rounded-lg bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                              {linkedCount} Kursi Terhubung
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Section: Kursi Grid List with Row Filter */}
            <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#ebdcc4]/60 pb-4 dark:border-[#381015]">
                <div>
                  <h4 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">
                    Daftar Kursi Penonton ({filteredSeats.length} Kursi)
                  </h4>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Kelompok nomor kursi per baris dan status tier tiket masing-masing
                  </p>
                </div>

                {/* Filter Baris */}
                {rowsList.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] mr-1">Filter Baris:</span>
                    <button
                      type="button"
                      onClick={() => setSelectedSeatRow('ALL')}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        selectedSeatRow === 'ALL'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-amber-500/10 text-[#5a3825] hover:bg-amber-500/20 dark:text-[#decbaa]'
                      }`}
                    >
                      Semua
                    </button>
                    {rowsList.map((row) => (
                      <button
                        key={row}
                        type="button"
                        onClick={() => setSelectedSeatRow(row)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                          selectedSeatRow === row
                            ? 'bg-red-600 text-white shadow-xs'
                            : 'bg-amber-500/10 text-[#5a3825] hover:bg-amber-500/20 dark:text-[#decbaa]'
                        }`}
                      >
                        Baris {row}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {isSeatsLoading ? (
                <div className="h-32 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
              ) : seats.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#ebdcc4] p-10 text-center space-y-3 dark:border-[#381015]">
                  <Grid3X3 className="mx-auto h-10 w-10 text-[#7a5c48]/50 dark:text-[#decbaa]/50" />
                  <div>
                    <h5 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">Belum Ada Kursi yang Digenerate</h5>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] max-w-md mx-auto mt-1">
                      Event ini belum memiliki data alokasi kursi penonton. Klik tombol di bawah untuk membuat kursi baris A, B, C dan menghubungkannya dengan Tier Tiket.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBulkSeatsModal(true)}
                    className="inline-flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Mulai Generate Kursi Event</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-6">
                  {Object.keys(groupedByRow).sort().slice(0, 15).map((row) => {
                    const rowSeats = groupedByRow[row];
                    return (
                      <div key={row} className="space-y-2 rounded-2xl border border-[#ebdcc4]/80 bg-white/40 p-4 dark:border-[#381015] dark:bg-[#200c10]/50">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-sm font-black text-[#2c1710] dark:text-white">
                            Baris {row} ({rowSeats.length} Kursi)
                          </span>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10 gap-2">
                          {rowSeats.map((seat: any) => {
                            const linkedCat = (categoriesData || []).find((c: any) => c.id === seat.ticketCategoryId);
                            const isAvailable = seat.status === 'AVAILABLE';
                            return (
                              <div
                                key={seat.id}
                                className={`rounded-xl border p-2 text-center transition ${
                                  isAvailable
                                    ? 'border-emerald-200 bg-emerald-500/5 dark:border-emerald-900/60 dark:bg-emerald-950/20'
                                    : 'border-red-200 bg-red-500/5 dark:border-red-900/60 dark:bg-red-950/20'
                                }`}
                              >
                                <p className="font-mono text-xs font-black text-[#2c1710] dark:text-white">
                                  {seat.row}-{seat.number}
                                </p>
                                <p className="text-[10px] font-semibold text-red-600 dark:text-red-400 truncate" title={linkedCat?.name || 'Kategori'}>
                                  {linkedCat?.name || 'Tiket'}
                                </p>
                                <span className={`inline-block mt-1 rounded-sm px-1 py-0.5 text-[9px] font-bold ${
                                  isAvailable
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                }`}>
                                  {isAvailable ? 'TERSEDIA' : 'TERISI'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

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
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (activeEvent) handleOpenEditStudio(activeEvent);
                  }}
                  className="flex items-center space-x-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 shadow-xs hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer transition"
                  title="Buka Event Studio untuk mengedit rundown jadwal sesi acara"
                >
                  <Edit3 className="h-4 w-4" />
                  <span>Edit Jadwal di Studio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateScheduleModal(true)}
                  className="flex items-center space-x-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-amber-700 cursor-pointer transition"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Sesi Rundown</span>
                </button>
              </div>
            </div>

            {isSchedulesLoading ? (
              <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
            ) : !schedulesData || schedulesData.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                Belum ada sesi rundown acara yang diatur.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  {schedulesData.slice((schedPage - 1) * 10, schedPage * 10).map((sched: any, index: number) => (
                    <div key={sched.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
                      <div className="flex items-center space-x-3">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                          #{(schedPage - 1) * 10 + index + 1}
                        </div>
                        <div className="space-y-0.5">
                          <div className="flex items-center space-x-2">
                            <Clock className="h-4 w-4 text-amber-600" />
                            <h4 className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">{sched.name}</h4>
                          </div>
                          <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                            {new Date(sched.startTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })} - {new Date(sched.endTime).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenEditSchedule(sched)}
                          title="Edit Jadwal Sesi Rundown"
                          className="rounded-lg p-1 text-amber-600 hover:bg-amber-100 hover:text-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/50 cursor-pointer transition"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Hapus jadwal "${sched.name}"?`)) {
                              deleteScheduleMutation.mutate({ eventId: activeEventId, scheduleId: sched.id });
                            }
                          }}
                          className="rounded-lg p-1 text-red-500 hover:bg-red-100 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-950/50 shrink-0 cursor-pointer transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {schedulesData.length > 10 && (
                  <Pagination
                    totalItems={schedulesData.length}
                    currentPage={schedPage}
                    totalPages={Math.ceil(schedulesData.length / 10)}
                    onPageChange={setSchedPage}
                    pageSize={10}
                    paginationId="org-schedules-pagination"
                  />
                )}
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
              {venues.map((v, index) => (
                <div key={v.id} className="flex gap-3 rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                    #{index + 1}
                  </div>
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">{v.name}</h4>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-black text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                        Kapasitas: {v.capacity.toLocaleString('id-ID')}
                      </span>
                    </div>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">{v.address}, {v.city}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-900/40">
                        <Clock className="h-3 w-3" />
                        Periode & Jam Sewa: {v.rentalStartDate ? `${v.rentalStartDate} s/d ${v.rentalEndDate || v.rentalStartDate} • ` : ''}{v.openingTime || '08:00'} - {v.closingTime || '23:00'} WIB
                      </span>
                      {v.latitude != null && v.longitude != null ? (
                        <a
                          href={`https://www.google.com/maps?q=${v.latitude},${v.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-600 dark:bg-red-950/50 dark:text-red-300 border border-red-200 dark:border-red-900/40 hover:bg-red-100 transition"
                          title="Buka di Google Maps"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>Google Maps ({v.latitude.toFixed(4)}, {v.longitude.toFixed(4)})</span>
                        </a>
                      ) : (
                        <span className="text-[11px] text-stone-400 italic">Koordinat GPS belum diset</span>
                      )}
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ebdcc4]/50 dark:border-[#381015]">
                      <button
                        type="button"
                        onClick={() => handleOpenEditVenue(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-blue-200 bg-blue-50 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-300 transition cursor-pointer"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setVenueToDelete(v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-rose-200 bg-rose-50 text-[11px] font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300 transition cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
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
                {venueSeatMaps.slice(0, 10).map((sm: any, index: number) => (
                  <div key={sm.id} className="flex items-center gap-3 rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-4 text-xs dark:border-[#45141b] dark:bg-[#200c10]">
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                      #{index + 1}
                    </div>
                    <div>
                      <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Denah {sm.rows} Baris × {sm.cols} Kolom</span>
                      <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">ID: {sm.id}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Belum ada template denah kursi untuk venue ini.</p>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: GATES & STAFF SCANNER MANAGEMENT */}
      {activeTab === 'gates' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-red-600 to-amber-600 text-white shadow-xs">
                  <Shield className="h-4 w-4" />
                </div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Manajemen Pintu Masuk & Petugas Scanner (Gate Access Control)
                </h3>
              </div>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-1">
                Event: <strong className="text-[#2c1710] dark:text-[#fff8eb]">{activeEvent?.title || 'Belum dipilih'}</strong> · Daftarkan pintu gerbang fisik scanner tiket beserta akun petugas scanner Flutter Mobile dalam satu kesatuan.
              </p>
            </div>
          </div>

          {/* Event Selector & Actions */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-3xl bg-[#fffdfa] dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#381015] shadow-xs">
            <div className="space-y-1">
              <span className="text-[10px] font-black text-[#7a5c48] dark:text-[#decbaa] uppercase tracking-wider">
                Kelola Pintu Gate untuk Event:
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={activeEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  className="font-bold text-xs rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  {eventsSortedRecent.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.status})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activeEvent) handleOpenEditStudio(activeEvent);
                }}
                className="flex items-center space-x-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-800 shadow-xs hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer transition"
                title="Buka Event Studio untuk konfigurasi gate dan legalitas"
              >
                <Edit3 className="h-4 w-4" />
                <span>Edit di Event Studio</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewStaffForm({
                    name: '',
                    email: '',
                    password: '',
                    staffCode: `STF-${Math.floor(1000 + Math.random() * 9000)}`,
                    position: 'Petugas Scanner Gate',
                    gateId: '',
                  });
                  setShowStaffModal(true);
                }}
                className="flex items-center space-x-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 py-2.5 text-xs font-bold text-orange-800 shadow-xs hover:bg-orange-100 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200 cursor-pointer transition"
                title="Daftarkan akun petugas gate staff secara mandiri"
              >
                <UserPlus className="h-4 w-4" />
                <span>+ Akun Staff Baru</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const randCode = `STF-${Math.floor(1000 + Math.random() * 9000)}`;
                  setGateName(`Gate ${(gatesData || []).length + 1} - Pintu Utama`);
                  setGateLocation('Pintu Masuk Utama');
                  setGateStaffCode(randCode);
                  setGateStaffName('');
                  setGateStaffEmail('');
                  setGateStaffPassword('');
                  setShowGateModal(true);
                }}
                className="flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 cursor-pointer transition"
              >
                <Plus className="h-4 w-4" />
                <span>Daftarkan Gate & Petugas</span>
              </button>
            </div>
          </div>

          {isGatesLoading ? (
            <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
          ) : !gatesData || gatesData.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-3">
              <Shield className="mx-auto h-8 w-8 opacity-40 text-red-600" />
              <p className="font-bold">Belum ada pintu Gate dan Petugas Scanner untuk event ini.</p>
              <p className="text-[11px] text-neutral-500">
                Klik tombol "+ Daftarkan Gate & Petugas Scanner" di atas untuk mendaftarkan Gate 1, Gate 2 beserta kredensial scanner petugas lapangan.
              </p>
              {allOrganizerGatesData && allOrganizerGatesData.length > 0 && (
                <div className="mt-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-xs text-[#2c1710] dark:text-[#fff8eb] space-y-1.5 text-left max-w-xl mx-auto shadow-xs">
                  <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                    <span>💡 Tersedia {allOrganizerGatesData.length} Gate Terdaftar dari Event Anda Sebelumnya</span>
                  </div>
                  <p className="text-[11px] text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Gate seperti <strong>{allOrganizerGatesData.slice(0, 3).map((g: any) => g.name).join(', ')}{allOrganizerGatesData.length > 3 ? '...' : ''}</strong> otomatis tersimpan di sistem dan dapat langsung dipasang kembali ke event ini melalui <strong>Event Studio</strong> (klik tombol <em>"Edit di Event Studio"</em> di atas).
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {gatesData.slice((gatePage - 1) * 10, gatePage * 10).map((gate: any, index: number) => {
                  const accessCode = gate.accessCode || `GATE-${(activeEvent?.title || 'EVT').slice(0, 4).toUpperCase()}-0${index + 1}`;
                  const barcodeToken = gate.barcodeToken || `TOKEN-${gate.id.slice(0, 8)}`;
                  const location = gate.location || 'Pintu Masuk Utama';
                  
                  // Find staff assigned to this gate
                  const assignedStaff = (staffsData || []).find((s: any) => s.gateId === gate.id);
                  const staffName = assignedStaff?.user?.name || assignedStaff?.name || gate.currentStaffName || 'Petugas Scanner Lapangan';
                  const staffCode = assignedStaff?.staffCode || '-';
                  const staffEmail = assignedStaff?.user?.email || assignedStaff?.email || '-';

                  return (
                    <div key={gate.id} className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                            #{(gatePage - 1) * 10 + index + 1}
                          </div>
                          <div>
                            <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{gate.name}</h4>
                            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">ID: {gate.id.slice(0, 8)}</p>
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                          STRICT ACCESS
                        </span>
                      </div>

                      {/* Gate Physical Details */}
                      <div className="p-3 rounded-2xl bg-[#ebdcc4]/20 dark:bg-[#250d11]/50 text-xs space-y-1.5 font-medium">
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-500 dark:text-neutral-400">Kode Akses Gate:</span>
                          <span className="font-mono font-bold text-red-600 dark:text-red-400">{accessCode}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-500 dark:text-neutral-400">Penempatan:</span>
                          <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] text-right truncate max-w-[160px]">{location}</span>
                        </div>
                        <div className="flex items-center justify-between text-blue-600 dark:text-blue-400">
                          <span className="text-neutral-500 dark:text-neutral-400">Jam Buka Scan:</span>
                          <span className="font-bold">{gate.scanStartTime || '16:00'} - {gate.scanEndTime || '23:00'} WIB</span>
                        </div>
                      </div>

                      {/* Unified Staff Scanner Credentials */}
                      <div className="p-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 dark:bg-amber-950/20 text-xs space-y-1.5 font-medium">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                            <Smartphone className="h-3 w-3" />
                            Petugas Scanner Flutter:
                          </span>
                          <span className="rounded-md bg-amber-500/20 px-1.5 py-0.2 text-[9px] font-black text-amber-800 dark:text-amber-200">
                            {assignedStaff ? 'Aktif' : 'Default'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-500">Nama Petugas:</span>
                          <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{staffName}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-500">Kode Staff Login:</span>
                          <div className="flex items-center gap-1">
                            <span className="font-mono font-black text-red-600 dark:text-red-400">{staffCode}</span>
                            {staffCode !== '-' && (
                              <button
                                type="button"
                                title="Salin Kode Staff"
                                onClick={() => {
                                  navigator.clipboard.writeText(staffCode);
                                  alert(`Kode staff ${staffCode} berhasil disalin!`);
                                }}
                                className="p-0.5 text-amber-700 hover:text-amber-900 transition cursor-pointer"
                              >
                                <Copy className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-neutral-500">Email Login:</span>
                          <span className="font-mono text-[11px] text-[#2c1710] dark:text-[#fff8eb] truncate max-w-[150px]">{staffEmail}</span>
                        </div>
                      </div>

                      {/* Action buttons: Barcode QR + Delete Gate & Staff */}
                      <div className="space-y-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedGateForQR({
                              ...gate,
                              accessCode,
                              barcodeToken,
                              location,
                              staffName,
                              staffEmail,
                              staffCode,
                              currentLocation: 'Standby di Posisi Gate',
                            })
                          }
                          className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-neutral-900 text-amber-400 dark:bg-[#2c1710] dark:text-amber-300 text-xs font-bold hover:opacity-90 transition shadow-xs cursor-pointer"
                        >
                          <QrCode className="h-4 w-4" />
                          <span>Lihat Barcode Login Scanner</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteGateAndStaff(gate.id)}
                          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-red-500/30 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold transition cursor-pointer"
                          title="Hapus Gate dan Akun Petugas Scanner ini"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus Gate & Petugas Scanner</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {gatesData.length > 10 && (
                <Pagination
                  totalItems={gatesData.length}
                  currentPage={gatePage}
                  totalPages={Math.ceil(gatesData.length / 10)}
                  onPageChange={setGatePage}
                  pageSize={10}
                  paginationId="org-gates-pagination"
                />
              )}
            </div>
          )}

          {/* Section: Daftar Akun Petugas Scanner Lapangan (Mobile Staff) */}
          <div className="space-y-4 border-t border-[#ebdcc4] dark:border-[#381015] pt-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                  <Users className="h-5 w-5 text-orange-600" />
                  <span>Daftar Akun Petugas Scanner Lapangan ({(staffsData || []).length} Petugas)</span>
                </h4>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Akun staf ini digunakan untuk masuk ke Aplikasi Flutter Scanner Mobile dengan kode staff masing-masing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewStaffForm({
                    name: '',
                    email: '',
                    password: '',
                    staffCode: `STF-${Math.floor(1000 + Math.random() * 9000)}`,
                    position: 'Petugas Scanner Gate',
                    gateId: '',
                  });
                  setShowStaffModal(true);
                }}
                className="flex items-center space-x-1.5 rounded-xl bg-orange-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-orange-700 cursor-pointer self-start sm:self-auto transition"
              >
                <UserPlus className="h-4 w-4" />
                <span>Tambah Akun Petugas Scanner</span>
              </button>
            </div>

            {(!staffsData || staffsData.length === 0) ? (
              <div className="rounded-2xl border border-dashed border-[#ebdcc4] dark:border-[#381015] p-6 text-center text-xs text-[#7a5c48] dark:text-[#decbaa] space-y-1">
                <Users className="mx-auto h-7 w-7 opacity-40 text-orange-500" />
                <p className="font-bold">Belum ada akun petugas staff scanner yang terdaftar.</p>
                <p className="text-[11px] text-neutral-500">
                  Daftarkan gate di atas atau klik "Tambah Akun Petugas Scanner" untuk membuat akun scanner.
                </p>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {staffsData.map((staff: any) => {
                  const assignedGate = (gatesData || []).find((g: any) => g.id === staff.gateId) || staff.gate;
                  return (
                    <div
                      key={staff.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-orange-500 to-amber-500 text-white font-bold text-xs shadow-xs">
                              <Users className="h-4 w-4" />
                            </div>
                            <div>
                              <h5 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                {staff.name || staff.user?.name || 'Petugas Scanner'}
                              </h5>
                              <p className="text-[11px] text-neutral-500 font-mono">
                                {staff.user?.email || staff.email || '-'}
                              </p>
                            </div>
                          </div>
                          <span className="rounded-full bg-emerald-100 dark:bg-emerald-950 px-2 py-0.5 text-[9px] font-black text-emerald-800 dark:text-emerald-300">
                            {staff.status || 'ACTIVE'}
                          </span>
                        </div>

                        <div className="rounded-xl bg-neutral-100/70 dark:bg-[#200c10]/60 p-2.5 text-[11px] space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-500">Kode Login Scanner:</span>
                            <div className="flex items-center gap-1">
                              <span className="font-mono font-black text-red-600 dark:text-red-400">
                                {staff.staffCode || '-'}
                              </span>
                              {staff.staffCode && (
                                <button
                                  type="button"
                                  title="Salin Kode Staff"
                                  onClick={() => {
                                    navigator.clipboard.writeText(staff.staffCode);
                                    alert(`Kode staff ${staff.staffCode} disalin!`);
                                  }}
                                  className="p-0.5 text-amber-600 hover:text-amber-800 cursor-pointer"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-500">Pintu Gate:</span>
                            <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                              {assignedGate?.name || (staff.gateId ? `Gate ID: ${staff.gateId.slice(0, 8)}` : 'Semua Gate')}
                            </span>
                          </div>
                          {staff.position && (
                            <div className="flex items-center justify-between">
                              <span className="text-neutral-500">Posisi:</span>
                              <span className="font-medium text-neutral-700 dark:text-neutral-300">{staff.position}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex justify-end pt-1 border-t border-neutral-100 dark:border-[#381015]">
                        <button
                          type="button"
                          onClick={async () => {
                            if (confirm(`Hapus akun staff "${staff.name || staff.user?.name || staff.staffCode}"?`)) {
                              try {
                                await deleteStaffMutation.mutateAsync(staff.id);
                                alert('Akun staff berhasil dihapus!');
                              } catch (e: any) {
                                alert(e?.response?.data?.message || e.message || 'Gagal menghapus staff');
                              }
                            }
                          }}
                          className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus Akun</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

          {/* MODAL DAFTARKAN PETUGAS GATE STAFF BARU */}
          {showStaffModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-fadeIn">
              <div className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
                <button
                  type="button"
                  onClick={() => setShowStaffModal(false)}
                  className="absolute right-4 top-4 rounded-full p-1.5 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#EC5B13] to-red-600 text-white shadow-md">
                    <UserPlus className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-lg text-[#2c1710] dark:text-[#fff8eb]">
                      Daftarkan Petugas Gate Staff
                    </h3>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      Buat kredensial login untuk aplikasi Flutter Gate Staff
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newStaffForm.name || !newStaffForm.email || !newStaffForm.password || !newStaffForm.staffCode) {
                      alert('Harap lengkapi semua kolom bertanda bintang.');
                      return;
                    }
                    createStaffMutation.mutate(newStaffForm, {
                      onSuccess: () => {
                        setShowStaffModal(false);
                      },
                      onError: (err: any) => {
                        alert(err?.response?.data?.error?.message || err.message || 'Gagal mendaftarkan staff');
                      },
                    });
                  }}
                  className="space-y-3 text-xs"
                >
                  <div className="space-y-1">
                    <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Nama Lengkap Petugas *
                    </label>
                    <input
                      type="text"
                      required
                      value={newStaffForm.name}
                      onChange={(e) => setNewStaffForm({ ...newStaffForm, name: e.target.value })}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Email Petugas (Untuk Login) *
                    </label>
                    <input
                      type="email"
                      required
                      value={newStaffForm.email}
                      onChange={(e) => setNewStaffForm({ ...newStaffForm, email: e.target.value })}
                      placeholder="Contoh: staff@gmail.com"
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Kata Sandi (Password) *
                    </label>
                    <div className="relative">
                      <input
                        type={showStaffPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newStaffForm.password}
                        onChange={(e) => setNewStaffForm({ ...newStaffForm, password: e.target.value })}
                        placeholder="Minimal 6 karakter"
                        className="w-full rounded-xl border border-[#ebdcc4] p-2.5 pr-10 text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStaffPassword(!showStaffPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa] dark:hover:text-white cursor-pointer"
                        title={showStaffPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        {showStaffPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Kode Staff (Kunci Login Mobile) *
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const randCode = `STF-${Math.floor(1000 + Math.random() * 9000)}`;
                          setNewStaffForm({ ...newStaffForm, staffCode: randCode });
                        }}
                        className="text-[10px] font-bold text-orange-600 hover:underline cursor-pointer"
                      >
                        🎲 Acak Kode
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      value={newStaffForm.staffCode}
                      onChange={(e) => setNewStaffForm({ ...newStaffForm, staffCode: e.target.value.toUpperCase() })}
                      placeholder="Contoh: STF-001"
                      className="w-full font-mono uppercase font-black rounded-xl border border-[#ebdcc4] p-2.5 text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-red-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Tugaskan di Pintu Gate
                    </label>
                    <select
                      value={newStaffForm.gateId}
                      onChange={(e) => setNewStaffForm({ ...newStaffForm, gateId: e.target.value })}
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    >
                      <option value="">-- Pilih Pintu Gate (Opsional) --</option>
                      {(gatesData || []).map((g: any) => (
                        <option key={g.id} value={g.id}>
                          {g.name} {g.location ? `(${g.location})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Jabatan / Posisi
                    </label>
                    <input
                      type="text"
                      value={newStaffForm.position}
                      onChange={(e) => setNewStaffForm({ ...newStaffForm, position: e.target.value })}
                      placeholder="Contoh: Petugas Scanner Utama"
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#ebdcc4] dark:border-[#381015]">
                    <button
                      type="button"
                      onClick={() => setShowStaffModal(false)}
                      className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-[#45141b] text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#200c10] cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={createStaffMutation.isPending}
                      className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-[#EC5B13] to-red-600 hover:from-orange-600 hover:to-red-700 disabled:opacity-50 text-white text-xs font-black shadow-sm transition cursor-pointer"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>{createStaffMutation.isPending ? 'Mendaftarkan...' : 'Daftarkan Petugas →'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

      {/* TAB 7: VENDORS MANAGEMENT */}
      {activeTab === 'vendors' && (
        <div className="space-y-6">
          {/* Header & Event Selector */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#ebdcc4] pb-5 dark:border-[#381015]">
            <div>
              <div className="flex items-center space-x-2">
                <Store className="h-6 w-6 text-red-600" />
                <h3 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Ekosistem Merchant & Vendor Event
                </h3>
              </div>
              <p className="mt-1 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Kelola partisipasi vendor, review pengajuan, undang merchant, dan tetapkan booth kasir cashless.
              </p>
            </div>

            {/* Event Selector for Scoped Vendor Management */}
            <div className="flex items-center space-x-2">
              <label className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Event:</label>
              <select
                value={activeEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="rounded-xl border border-[#ebdcc4] bg-[#fffdfa] px-3 py-2 text-xs font-bold text-[#2c1710] shadow-xs focus:border-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fff8eb]"
              >
                {events.map((ev: any) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sub-tab Navigation */}
          {(() => {
            const approvedVendors = (eventVendorsData || []).filter((ev: any) => ev.status === 'APPROVED');
            const pendingApps = (eventVendorsData || []).filter((ev: any) => ev.type === 'APPLICATION' && ev.status === 'PENDING');
            const invitations = (eventVendorsData || []).filter((ev: any) => ev.type === 'INVITATION');

            return (
              <div className="space-y-6">
                <div className="flex flex-wrap gap-2 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
                  <button
                    onClick={() => setVendorSubTab('approved')}
                    className={`flex items-center space-x-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      vendorSubTab === 'approved'
                        ? 'bg-red-600 text-white shadow-md'
                        : 'bg-[#ebdcc4]/30 text-[#5a3825] hover:bg-[#ebdcc4]/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Vendor Aktif & Booth</span>
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">{approvedVendors.length}</span>
                  </button>

                  <button
                    onClick={() => setVendorSubTab('applications')}
                    className={`flex items-center space-x-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      vendorSubTab === 'applications'
                        ? 'bg-amber-600 text-white shadow-md'
                        : 'bg-[#ebdcc4]/30 text-[#5a3825] hover:bg-[#ebdcc4]/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    <Inbox className="h-4 w-4" />
                    <span>Pengajuan Masuk</span>
                    {pendingApps.length > 0 && (
                      <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] text-white animate-pulse">
                        {pendingApps.length}
                      </span>
                    )}
                  </button>

                  <button
                    onClick={() => setVendorSubTab('invitations')}
                    className={`flex items-center space-x-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      vendorSubTab === 'invitations'
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'bg-[#ebdcc4]/30 text-[#5a3825] hover:bg-[#ebdcc4]/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    <Send className="h-4 w-4" />
                    <span>Undangan Terkirim</span>
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">{invitations.length}</span>
                  </button>

                  <button
                    onClick={() => setVendorSubTab('directory')}
                    className={`flex items-center space-x-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      vendorSubTab === 'directory'
                        ? 'bg-purple-600 text-white shadow-md'
                        : 'bg-[#ebdcc4]/30 text-[#5a3825] hover:bg-[#ebdcc4]/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    <Search className="h-4 w-4" />
                    <span>Katalog & Undang Vendor</span>
                    <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">{vendorDirectoryData?.length ?? 0}</span>
                  </button>

                  <button
                    onClick={() => setVendorSubTab('all')}
                    className={`flex items-center space-x-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                      vendorSubTab === 'all'
                        ? 'bg-slate-800 text-white shadow-md'
                        : 'bg-[#ebdcc4]/30 text-[#5a3825] hover:bg-[#ebdcc4]/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    <Store className="h-4 w-4" />
                    <span>Semua Akun Vendor ({vendorsData?.length ?? 0})</span>
                  </button>
                </div>

                {/* Sub-tab 1: APPROVED VENDORS & BOOTHS */}
                {vendorSubTab === 'approved' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Vendor yang telah disetujui untuk event <strong>{activeEvent?.title}</strong>. Tetapkan booth agar vendor dapat menerima pembayaran QR.
                      </p>
                    </div>

                    {isEventVendorsLoading ? (
                      <div className="h-32 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
                    ) : approvedVendors.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-4">
                        <Store className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                        <div className="space-y-1">
                          <p className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">Belum ada vendor yang disetujui untuk event ini.</p>
                          <p className="text-[11px]">Anda dapat meninjau pengajuan yang masuk atau mengundang akun vendor terdaftar langsung ke event ini.</p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <button
                            onClick={() => setVendorSubTab('directory')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-700 shadow-md transition cursor-pointer"
                          >
                            <Search className="h-4 w-4" />
                            <span>Katalog & Undang Vendor ({vendorDirectoryData?.length ?? 0})</span>
                          </button>
                          <button
                            onClick={() => setVendorSubTab('all')}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 dark:bg-slate-700 px-4 py-2 text-xs font-bold text-white hover:bg-slate-900 shadow-md transition cursor-pointer"
                          >
                            <Store className="h-4 w-4" />
                            <span>Lihat Semua Akun Vendor ({vendorsData?.length ?? 0})</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {approvedVendors.slice((approvedVendorPage - 1) * 10, approvedVendorPage * 10).map((ev: any, index: number) => (
                            <div
                              key={ev.id}
                              className="flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs transition hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
                            >
                              <div className="space-y-2">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-start space-x-2.5">
                                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                                      #{(approvedVendorPage - 1) * 10 + index + 1}
                                    </div>
                                    <div className="space-y-1">
                                      <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                        {ev.vendor?.name || 'Vendor Merchant'}
                                      </h4>
                                      <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                                        {ev.vendor?.type || 'FOOD & BEVERAGE'}
                                      </span>
                                    </div>
                                  </div>
                                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                    APPROVED
                                  </span>
                                </div>

                                <div className="rounded-2xl bg-[#ebdcc4]/20 p-3 text-xs dark:bg-[#250d11]/50 space-y-1">
                                  <div className="flex items-center space-x-1.5 text-[#5a3825] dark:text-[#decbaa]">
                                    <MapPin className="h-3.5 w-3.5 text-red-600" />
                                    <span className="font-bold">Booth Kasir:</span>
                                  </div>
                                  {ev.booth ? (
                                    <div className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                                      {ev.booth.boothName} {ev.booth.boothLocation ? `(${ev.booth.boothLocation})` : ''}
                                    </div>
                                  ) : (
                                    <p className="text-[11px] text-amber-700 dark:text-amber-400 italic">
                                      Belum ada booth yang ditugaskan
                                    </p>
                                  )}
                                </div>

                                {/* Contact & Direct WhatsApp Button */}
                                <div className="flex items-center justify-between pt-1 text-xs">
                                  <div className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                    <span className="font-semibold">Kontak PIC:</span> {ev.vendor?.ownerPhone || ev.vendor?.phone || '0812-3456-7890'}
                                  </div>
                                  <a
                                    href={`https://wa.me/${(ev.vendor?.ownerPhone || ev.vendor?.phone || '6281234567890').replace(/\D/g, '')}?text=Halo%20${encodeURIComponent(ev.vendor?.name || 'Vendor')}%2C%20kami%20dari%20penyelenggara%20event%20${encodeURIComponent(activeEvent?.title || 'RamaiKan')}%20menghubungi%20terkait%20operasional%20booth%20Anda.`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 shadow-xs transition cursor-pointer"
                                  >
                                    <Phone className="h-3 w-3" />
                                    <span>WhatsApp PIC</span>
                                  </a>
                                </div>
                              </div>

                              <button
                                onClick={() =>
                                  setAssignBoothModal({
                                    isOpen: true,
                                    vendorId: ev.vendorId,
                                    vendorName: ev.vendor?.name || 'Vendor',
                                    boothName: ev.booth?.boothName || '',
                                    boothLocation: ev.booth?.boothLocation || '',
                                  })
                                }
                                className="w-full rounded-xl bg-gradient-to-r from-red-600 to-rose-600 py-2 text-xs font-bold text-white shadow-xs hover:from-red-700 hover:to-rose-700 transition cursor-pointer"
                              >
                                {ev.booth ? 'Ubah Penugasan Booth' : '+ Tetapkan Booth'}
                              </button>
                            </div>
                          ))}
                        </div>

                        {approvedVendors.length > 10 && (
                          <Pagination
                            totalItems={approvedVendors.length}
                            currentPage={approvedVendorPage}
                            totalPages={Math.ceil(approvedVendors.length / 10)}
                            onPageChange={setApprovedVendorPage}
                            pageSize={10}
                            paginationId="org-approved-vendors-pagination"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-tab 2: PENDING APPLICATIONS */}
                {vendorSubTab === 'applications' && (
                  <div className="space-y-4">
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      Daftar pengajuan dari vendor yang berminat bergabung pada event <strong>{activeEvent?.title}</strong>.
                    </p>

                    {isEventVendorsLoading ? (
                      <div className="h-32 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
                    ) : pendingApps.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-1">
                        <Inbox className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                        <p className="font-bold">Tidak ada pengajuan vendor yang menunggu review saat ini.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                          {pendingApps.slice((pendingAppPage - 1) * 10, pendingAppPage * 10).map((ev: any, index: number) => (
                            <div
                              key={ev.id}
                              className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start space-x-2.5">
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                                    #{(pendingAppPage - 1) * 10 + index + 1}
                                  </div>
                                  <div>
                                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                      {ev.vendor?.name || 'Vendor Baru'}
                                    </h4>
                                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                      Kategori: {ev.vendor?.type || 'FOOD'} | Diajukan: {new Date(ev.requestedAt || ev.createdAt).toLocaleDateString('id-ID')}
                                    </p>
                                  </div>
                                </div>
                                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                                  PENDING
                                </span>
                              </div>

                              <div className="rounded-xl bg-[#ebdcc4]/20 p-2.5 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa] space-y-1">
                                <p><span className="font-bold">PIC Vendor:</span> {ev.vendor?.owner?.name || ev.vendor?.user?.name || 'PIC Vendor'} ({ev.vendor?.ownerPhone || ev.vendor?.phone || '0812-3456-7890'})</p>
                                <p><span className="font-bold">Email:</span> {ev.vendor?.owner?.email || ev.vendor?.ownerEmail || ev.vendor?.user?.email || '-'}</p>
                                <p><span className="font-bold">Tujuan Event:</span> {activeEvent?.title} ({activeEventVenue?.name || 'Venue Event'})</p>
                                {ev.notes && (
                                  <p className="pt-1 border-t border-[#ebdcc4]/40 dark:border-[#381015]/40 italic">
                                    <span className="font-bold not-italic">Catatan:</span> "{ev.notes}"
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center space-x-2 pt-2 border-t border-[#ebdcc4]/40 dark:border-[#381015]/40">
                                <button
                                  disabled={reviewAppMutation.isPending}
                                  onClick={() =>
                                    reviewAppMutation.mutate(
                                      {
                                        eventId: activeEventId,
                                        applicationId: ev.id,
                                        approve: true,
                                      },
                                      {
                                        onSuccess: () => {
                                          alert(`Pengajuan merchant "${ev.vendor?.name || 'Vendor'}" berhasil disetujui!`);
                                        },
                                        onError: (err: any) => {
                                          alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal menyetujui pengajuan vendor');
                                        },
                                      }
                                    )
                                  }
                                  className="flex-1 flex items-center justify-center space-x-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700 transition disabled:opacity-50 cursor-pointer"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Setujui (Approve)</span>
                                </button>
                                <button
                                  disabled={reviewAppMutation.isPending}
                                  onClick={() =>
                                    reviewAppMutation.mutate(
                                      {
                                        eventId: activeEventId,
                                        applicationId: ev.id,
                                        approve: false,
                                      },
                                      {
                                        onSuccess: () => {
                                          alert(`Pengajuan merchant "${ev.vendor?.name || 'Vendor'}" telah ditolak.`);
                                        },
                                        onError: (err: any) => {
                                          alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal menolak pengajuan vendor');
                                        },
                                      }
                                    )
                                  }
                                  className="flex-1 flex items-center justify-center space-x-1 rounded-xl border border-red-200 bg-red-50 py-2 text-xs font-bold text-red-700 hover:bg-red-100 transition dark:border-red-950 dark:bg-red-950/40 dark:text-red-300 disabled:opacity-50 cursor-pointer"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  <span>Tolak (Reject)</span>
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>

                        {pendingApps.length > 10 && (
                          <Pagination
                            totalItems={pendingApps.length}
                            currentPage={pendingAppPage}
                            totalPages={Math.ceil(pendingApps.length / 10)}
                            onPageChange={setPendingAppPage}
                            pageSize={10}
                            paginationId="org-pending-apps-pagination"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-tab 3: SENT INVITATIONS */}
                {vendorSubTab === 'invitations' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Undangan yang telah Anda kirimkan ke merchant vendor untuk berpartisipasi di event <strong>{activeEvent?.title}</strong>.
                      </p>
                      <button
                        onClick={() => setVendorSubTab('directory')}
                        className="rounded-xl bg-purple-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-700 transition cursor-pointer"
                      >
                        Buat Undangan Baru
                      </button>
                    </div>

                    {isEventVendorsLoading ? (
                      <div className="h-32 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
                    ) : invitations.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-1">
                        <Send className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                        <p className="font-bold">Belum ada undangan yang dikirimkan untuk event ini.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {invitations.slice((invitationPage - 1) * 10, invitationPage * 10).map((ev: any, index: number) => (
                            <div
                              key={ev.id}
                              className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start space-x-2.5">
                                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                                    #{(invitationPage - 1) * 10 + index + 1}
                                  </div>
                                  <div>
                                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                      {ev.vendor?.name || 'Vendor'}
                                    </h4>
                                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                      Dikirim: {new Date(ev.requestedAt || ev.createdAt).toLocaleDateString('id-ID')}
                                    </p>
                                  </div>
                                </div>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                                    ev.status === 'APPROVED'
                                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                      : ev.status === 'CANCELLED'
                                      ? 'bg-slate-200 text-slate-700 dark:bg-[#200c10] dark:text-[#decbaa]'
                                      : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                                  }`}
                                >
                                  {ev.status}
                                </span>
                              </div>

                              <div className="rounded-xl bg-[#ebdcc4]/20 p-2.5 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa] space-y-1">
                                <p><span className="font-bold">Target Event:</span> {activeEvent?.title} ({activeEventVenue?.name || 'Venue Event'})</p>
                                <p><span className="font-bold">Kontak Vendor:</span> {ev.vendor?.ownerPhone || ev.vendor?.phone || '0812-3456-7890'}</p>
                                {ev.notes && (
                                  <p className="italic pt-1 border-t border-[#ebdcc4]/40 dark:border-[#381015]/40">
                                    "{ev.notes}"
                                  </p>
                                )}
                              </div>

                              {ev.status === 'APPROVED' && (
                                <div className="rounded-xl bg-emerald-50 p-2 text-center text-xs font-bold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                                  Undangan Diterima ✓
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        {invitations.length > 10 && (
                          <Pagination
                            totalItems={invitations.length}
                            currentPage={invitationPage}
                            totalPages={Math.ceil(invitations.length / 10)}
                            onPageChange={setInvitationPage}
                            pageSize={10}
                            paginationId="org-invitations-pagination"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-tab 4: VENDOR DIRECTORY CATALOG */}
                {vendorSubTab === 'directory' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
                      <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-3 h-4 w-4 text-[#7a5c48]" />
                        <input
                          type="text"
                          placeholder="Cari vendor berdasarkan nama atau kategori..."
                          value={vendorDirectorySearch}
                          onChange={(e) => setVendorDirectorySearch(e.target.value)}
                          className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] py-2 pl-9 pr-4 text-xs text-[#2c1710] shadow-xs focus:border-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fff8eb]"
                        />
                      </div>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Kirimkan undangan resmi agar vendor dapat langsung bergabung ke event Anda.
                      </p>
                    </div>

                    {isDirectoryLoading ? (
                      <div className="h-32 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
                    ) : !vendorDirectoryData || vendorDirectoryData.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                        Tidak ditemukan vendor di katalog tenant.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {vendorDirectoryData.slice((directoryPage - 1) * 10, directoryPage * 10).map((vendor: any, index: number) => {
                            const existingAssoc = (eventVendorsData || []).find((ev: any) => ev.vendorId === vendor.id);
                            return (
                              <div
                                key={vendor.id}
                                className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3"
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center space-x-2.5">
                                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                                      #{(directoryPage - 1) * 10 + index + 1}
                                    </div>
                                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                      <Store className="h-4 w-4" />
                                    </div>
                                    <div>
                                      <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{vendor.name}</h4>
                                      <span className="text-[10px] font-bold text-[#7a5c48] dark:text-[#decbaa]">
                                        {vendor.type || 'MERCHANT'}
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {existingAssoc && existingAssoc.status !== 'REJECTED' && existingAssoc.status !== 'CANCELLED' ? (
                                  <div className="rounded-xl bg-[#ebdcc4]/20 p-2 text-center text-xs font-bold text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa]">
                                    Status: {existingAssoc.status === 'APPROVED' ? 'Disetujui' : existingAssoc.status} ({existingAssoc.type === 'INVITATION' ? 'Undangan' : 'Pengajuan'})
                                  </div>
                                ) : activeEvent && (activeEvent.status === 'CANCELLED' || activeEvent.status === 'COMPLETED') ? (
                                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-2 text-center text-[11px] font-bold text-amber-800 dark:text-amber-300">
                                    Event telah {activeEvent.status === 'CANCELLED' ? 'dibatalkan' : 'selesai'}
                                  </div>
                                ) : (
                                  <button
                                    onClick={() =>
                                      setInviteVendorModal({
                                        isOpen: true,
                                        vendorId: vendor.id,
                                        vendorName: vendor.name,
                                        eventId: activeEventId,
                                        notes: '',
                                      })
                                    }
                                    className="w-full rounded-xl bg-purple-600 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-700 transition flex items-center justify-center space-x-1.5 cursor-pointer"
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    <span>{existingAssoc ? 'Undang Ulang ke Event' : 'Undang ke Event Ini'}</span>
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        {vendorDirectoryData.length > 10 && (
                          <Pagination
                            totalItems={vendorDirectoryData.length}
                            currentPage={directoryPage}
                            totalPages={Math.ceil(vendorDirectoryData.length / 10)}
                            onPageChange={setDirectoryPage}
                            pageSize={10}
                            paginationId="org-directory-pagination"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Sub-tab 5: ALL TENANT VENDORS */}
                {vendorSubTab === 'all' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-black text-[#2c1710] dark:text-[#fff8eb]">
                          Mitra Merchant & Tenant Organizer
                        </h4>
                        <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                          Daftar merchant vendor terdaftar di akun organizer Anda yang dapat langsung ditugaskan ke booth atau diundang ke event.
                        </p>
                      </div>
                      <button
                        onClick={() => setShowVendorModal(true)}
                        className="flex items-center justify-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-red-700 active:scale-95 transition cursor-pointer shrink-0"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Daftarkan Vendor Baru</span>
                      </button>
                    </div>

                    {isVendorsLoading ? (
                      <div className="h-24 animate-pulse rounded-2xl bg-[#ebdcc4]/40" />
                    ) : !vendorsData || vendorsData.length === 0 ? (
                      <div className="rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-3">
                        <Store className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                        <div>
                          <p className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">Belum ada merchant terdaftar di akun Anda.</p>
                          <p className="mt-1 text-[11px]">Daftarkan merchant vendor baru atau undang dari Katalog Vendor untuk berpartisipasi.</p>
                        </div>
                        <button
                          onClick={() => setShowVendorModal(true)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-red-700 transition cursor-pointer"
                        >
                          <Plus className="h-4 w-4" />
                          <span>+ Daftarkan Vendor Baru</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                          {vendorsData.slice((registeredVendorPage - 1) * 10, registeredVendorPage * 10).map((vendor: any, index: number) => {
                            const existingEventVendor = (eventVendorsData || []).find((ev: any) => ev.vendorId === vendor.id);
                            const vendorPhone = vendor.phone || vendor.owner?.phone || '';
                            const cleanPhone = vendorPhone.replace(/\D/g, '') || '6281234567890';

                            return (
                              <div
                                key={vendor.id}
                                className="flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs transition hover:shadow-md dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
                              >
                                <div className="space-y-3">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-start space-x-2.5">
                                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                                        #{(registeredVendorPage - 1) * 10 + index + 1}
                                      </div>
                                      <div>
                                        <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                          {vendor.name || 'Merchant Vendor'}
                                        </h4>
                                        <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                                          {vendor.type || 'FOOD & BEVERAGE'}
                                        </span>
                                      </div>
                                    </div>
                                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                      TERVERIFIKASI
                                    </span>
                                  </div>

                                  <div className="rounded-2xl bg-[#ebdcc4]/20 p-3 text-xs dark:bg-[#250d11]/50 space-y-1 text-[#5a3825] dark:text-[#decbaa]">
                                    <p><span className="font-semibold">Email PIC:</span> {vendor.email || vendor.owner?.email || '-'}</p>
                                    <p><span className="font-semibold">Kontak:</span> {vendorPhone || '0812-3456-7890'}</p>
                                    {vendor.location && <p><span className="font-semibold">Lokasi:</span> {vendor.location}</p>}
                                  </div>
                                </div>

                                <div className="space-y-2 pt-2 border-t border-[#ebdcc4]/40 dark:border-[#381015]/40">
                                  <div className="flex items-center gap-2">
                                    <a
                                      href={`https://wa.me/${cleanPhone}?text=Halo%20${encodeURIComponent(vendor.name || 'Vendor')}%2C%20kami%20dari%20penyelenggara%20event%20${encodeURIComponent(activeEvent?.title || 'RamaiKan')}%20menghubungi%20terkait%20kemitraan%20merchant.`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition cursor-pointer shadow-xs"
                                    >
                                      <Phone className="h-3.5 w-3.5" />
                                      <span>WhatsApp</span>
                                    </a>

                                    <button
                                      onClick={() => {
                                        if (window.confirm(`Hapus merchant "${vendor.name}" dari daftar organizer?`)) {
                                          deleteVendorMutation.mutate(vendor.id, {
                                            onSuccess: () => alert('Merchant berhasil dihapus dari daftar organizer.'),
                                            onError: (err: any) => alert(err?.response?.data?.message || 'Gagal menghapus merchant'),
                                          });
                                        }
                                      }}
                                      disabled={deleteVendorMutation.isPending}
                                      className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 dark:border-[#45141b] dark:text-red-400 dark:hover:bg-red-950/30 transition cursor-pointer"
                                      title="Hapus Merchant"
                                    >
                                      <Trash2 className="h-4 w-4" />
                                    </button>
                                  </div>

                                  {(!existingEventVendor || existingEventVendor.status === 'REJECTED' || existingEventVendor.status === 'CANCELLED') &&
                                    activeEvent && activeEvent.status !== 'CANCELLED' && activeEvent.status !== 'COMPLETED' && (
                                    <button
                                      onClick={() =>
                                        setInviteVendorModal({
                                          isOpen: true,
                                          vendorId: vendor.id,
                                          vendorName: vendor.name,
                                          eventId: activeEventId,
                                          notes: '',
                                        })
                                      }
                                      className="w-full rounded-xl bg-purple-600 py-2 text-xs font-bold text-white shadow-xs hover:bg-purple-700 transition flex items-center justify-center space-x-1 cursor-pointer"
                                    >
                                      <Send className="h-3 w-3" />
                                      <span>Undang ke Event Ini</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {vendorsData.length > 10 && (
                          <Pagination
                            totalItems={vendorsData.length}
                            currentPage={registeredVendorPage}
                            totalPages={Math.ceil(vendorsData.length / 10)}
                            onPageChange={setRegisteredVendorPage}
                            pageSize={10}
                            paginationId="org-registered-vendors-pagination"
                          />
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* TAB 9: PAYOUT SETTLEMENT */}
      {activeTab === 'payouts' && (
        <OrganizerPayoutsTab
          payoutsData={payoutsData}
          isPayoutsLoading={isPayoutsLoading}
          payoutPage={payoutPage}
          setPayoutPage={setPayoutPage}
          totalSalesOverall={totalSalesOverall}
          activeEventTitle={activeEvent?.title}
          onOpenPayoutModal={() => setShowPayoutModal(true)}
        />
      )}
        </div>
      </div>

      {/* ================= MODALS ================= */}

      {/* Modal: Create Event */}
      {/* Comprehensive Event Studio Modal (Create & Edit Draft) */}
      <EventStudioModal
        isOpen={showEventStudioModal}
        onClose={() => {
          setShowEventStudioModal(false);
          checkSavedDraft();
        }}
        venues={venues}
        initialData={editingEventStudioData}
        onSave={handleStudioSave}
        onCreateVenue={handleStudioCreateVenue}
        onNavigateToVenues={() => {
          setShowEventStudioModal(false);
          setActiveTab('venues');
          setShowCreateVenueModal(true);
          checkSavedDraft();
        }}
        confirmedVendors={vendorsForStudio}
        registeredGates={
          allOrganizerGatesData && allOrganizerGatesData.length > 0
            ? allOrganizerGatesData
            : (editingEventStudioData?.gates || gatesData || [])
        }
      />

      {/* GitHub-style Type to Confirm Action Modal */}
      <ConfirmActionModal
        isOpen={confirmModalConfig.isOpen}
        onClose={() => setConfirmModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModalConfig.onConfirm}
        title={confirmModalConfig.title}
        description={confirmModalConfig.description}
        expectedPhrase={confirmModalConfig.expectedPhrase}
        confirmButtonLabel={confirmModalConfig.confirmButtonLabel}
        variant={confirmModalConfig.variant}
        isLoading={updateEventMutation.isPending}
      />

      {/* Modal: Barcode Login Scanner for Gate Staff */}
      {selectedGateForQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn overflow-y-auto">
          <div className="relative w-full max-w-md rounded-3xl border border-amber-500/30 bg-[#fffdfa] dark:bg-[#1a0a0d] p-6 shadow-2xl space-y-4 text-center my-8">
            <button
              type="button"
              onClick={() => setSelectedGateForQR(null)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex justify-center">
              <div className="p-2 rounded-2xl bg-gradient-to-tr from-[#EC5B13] to-red-600 text-white shadow-lg">
                <QrCode className="h-8 w-8" />
              </div>
            </div>

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                Kartu ID Petugas — {selectedGateForQR.name}
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Scan QR berikut di Aplikasi Gate Scanner Flutter untuk login otomatis
              </p>
            </div>

            {/* Real QR Code */}
            <div className="flex flex-col items-center gap-3 p-5 rounded-2xl bg-white dark:bg-[#140709] border-2 border-dashed border-amber-500/40">
              <div className="p-3 bg-white rounded-xl shadow-sm">
                <QRCodeSVG
                  value={JSON.stringify({
                    type: 'RAMAIKAN_STAFF_BADGE',
                    email: selectedGateForQR.staffEmail || '',
                    staffCode: selectedGateForQR.staffCode || '',
                    gateName: selectedGateForQR.name,
                    gateId: selectedGateForQR.id,
                  })}
                  size={180}
                  level="H"
                  includeMargin
                />
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-xs">
                QR ini berisi identitas petugas. Scan menggunakan tombol <strong>"Scan QR Kartu Tugas"</strong> di halaman login aplikasi Gate Scanner Flutter.
              </p>
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-neutral-500">Gate:</span>
                <span className="font-mono font-bold text-red-600 dark:text-red-400">{selectedGateForQR.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Staff Scanner:</span>
                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{selectedGateForQR.staffName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Email Login:</span>
                <span className="font-mono text-[11px] text-[#2c1710] dark:text-[#fff8eb] truncate max-w-[200px]">{selectedGateForQR.staffEmail || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Kode Staff:</span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-300">{selectedGateForQR.staffCode || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Lokasi:</span>
                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{selectedGateForQR.location}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedGateForQR(null)}
              className="w-full py-2.5 rounded-xl bg-[#EC5B13] text-white font-bold text-xs hover:bg-[#d44d0f] transition"
            >
              Tutup Kartu ID
            </button>
          </div>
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

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tambah Kategori Tiket</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Event: <span className="font-bold text-red-600 dark:text-rose-400">{activeEvent?.title || 'Belum dipilih'}</span>
              </p>
            </div>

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
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Deskripsi Singkat</label>
              <input
                type="text"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Akses baris depan..."
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                ✨ What's Included / Fasilitas Tiket (Dicetak di E-Ticket)
              </label>
              <input
                type="text"
                value={catWhatsIncluded}
                onChange={(e) => setCatWhatsIncluded(e.target.value)}
                placeholder="Contoh: Gelang Festival Wristband, Merchandise Resmi, Akses Fast-Track"
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-neutral-100/80 dark:bg-[#200c10]/80 p-3 border border-neutral-200 dark:border-[#381015]">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] block">
                    Kebijakan Refund Tiket (ON / OFF)
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-neutral-200 dark:bg-[#381015] px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700">
                    <Lock className="h-2.5 w-2.5" /> Terkunci
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  🔴 Non-Refundable: Tiket tidak dapat direfund setelah dibayar. <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">(Fitur kebijakan refund saat ini dikunci)</span>
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-not-allowed opacity-50" title="Fitur kebijakan refund tiket saat ini dikunci ke Non-Refundable">
                <input
                  type="checkbox"
                  checked={false}
                  disabled
                  readOnly
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 rounded-full peer dark:bg-[#381015] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-neutral-600 cursor-not-allowed"></div>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Mulai Penjualan</label>
                <input
                  type="datetime-local"
                  value={catSaleStart}
                  onChange={(e) => setCatSaleStart(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Selesai Penjualan</label>
                <input
                  type="datetime-local"
                  value={catSaleEnd}
                  onChange={(e) => setCatSaleEnd(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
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

      {/* Modal: Edit Ticket Category */}
      {showEditCategoryModal && editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleUpdateCategory}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => {
                setShowEditCategoryModal(false);
                setEditingCategory(null);
              }}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Edit Kategori Tiket</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Kategori: <span className="font-bold text-red-600 dark:text-rose-400">{editingCategory.name}</span>
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Kategori</label>
              <input
                type="text"
                placeholder="Contoh: VIP Seated / Festival"
                value={editCatName}
                onChange={(e) => setEditCatName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Harga Tiket (Rp)</label>
              <input
                type="number"
                value={editCatPrice}
                onChange={(e) => setEditCatPrice(Number(e.target.value))}
                required
                min={0}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kuota Kapasitas</label>
              <input
                type="number"
                value={editCatCapacity}
                onChange={(e) => setEditCatCapacity(Number(e.target.value))}
                required
                min={1}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Deskripsi Singkat</label>
              <input
                type="text"
                value={editCatDesc}
                onChange={(e) => setEditCatDesc(e.target.value)}
                placeholder="Akses baris depan..."
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                ✨ What's Included / Fasilitas Tiket (Dicetak di E-Ticket)
              </label>
              <input
                type="text"
                value={editCatWhatsIncluded}
                onChange={(e) => setEditCatWhatsIncluded(e.target.value)}
                placeholder="Contoh: Gelang Festival Wristband, Merchandise Resmi, Akses Fast-Track"
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl bg-neutral-100/80 dark:bg-[#200c10]/80 p-3 border border-neutral-200 dark:border-[#381015]">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] block">
                    Kebijakan Refund Tiket (ON / OFF)
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-neutral-200 dark:bg-[#381015] px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700">
                    <Lock className="h-2.5 w-2.5" /> Terkunci
                  </span>
                </div>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                  🔴 Non-Refundable: Tiket tidak dapat direfund setelah dibayar. <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">(Fitur kebijakan refund saat ini dikunci)</span>
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-not-allowed opacity-50" title="Fitur kebijakan refund tiket saat ini dikunci ke Non-Refundable">
                <input
                  type="checkbox"
                  checked={false}
                  disabled
                  readOnly
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-neutral-300 rounded-full peer dark:bg-[#381015] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-neutral-600 cursor-not-allowed"></div>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Mulai Penjualan</label>
                <input
                  type="datetime-local"
                  value={editCatSaleStart}
                  onChange={(e) => setEditCatSaleStart(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Selesai Penjualan</label>
                <input
                  type="datetime-local"
                  value={editCatSaleEnd}
                  onChange={(e) => setEditCatSaleEnd(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={updateCategoryMutation.isPending}
              className="w-full rounded-xl bg-amber-600 py-3 text-xs font-black text-white hover:bg-amber-700 transition disabled:opacity-50"
            >
              {updateCategoryMutation.isPending ? 'Menyimpan Perubahan...' : 'Perbarui Kategori Tiket →'}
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

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tambah Sesi Rundown</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Event: <span className="font-bold text-amber-600 dark:text-amber-400">{activeEvent?.title || 'Belum dipilih'}</span>
              </p>
            </div>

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

      {/* Modal: Edit Schedule */}
      {showEditScheduleModal && editingSchedule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleUpdateSchedule}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => {
                setShowEditScheduleModal(false);
                setEditingSchedule(null);
              }}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Edit Sesi Rundown</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Sesi: <span className="font-bold text-amber-600 dark:text-amber-400">{editingSchedule.name}</span>
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Sesi Acara</label>
              <input
                type="text"
                placeholder="Contoh: Main Concert Session"
                value={editSchedName}
                onChange={(e) => setEditSchedName(e.target.value)}
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Mulai Sesi</label>
                <input
                  type="datetime-local"
                  value={editSchedStart}
                  onChange={(e) => setEditSchedStart(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Selesai Sesi</label>
                <input
                  type="datetime-local"
                  value={editSchedEnd}
                  onChange={(e) => setEditSchedEnd(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={updateScheduleMutation.isPending}
              className="w-full rounded-xl bg-amber-600 py-3 text-xs font-black text-white hover:bg-amber-700 transition disabled:opacity-50"
            >
              {updateScheduleMutation.isPending ? 'Menyimpan Perubahan...' : 'Perbarui Sesi Rundown →'}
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

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Bulk Generate Kursi Event</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Event: <span className="font-bold text-red-600 dark:text-rose-400">{activeEvent?.title || 'Belum dipilih'}</span>
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Pilih Template Denah (Opsional)</label>
              <select
                value={bulkSeatMapId}
                onChange={(e) => setBulkSeatMapId(e.target.value)}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="">-- Denah Otomatis Venue (Default) --</option>
                {(venueSeatMaps || []).map((sm: any) => (
                  <option key={sm.id} value={sm.id}>Denah ({sm.rows} Baris × {sm.cols} Kolom)</option>
                ))}
              </select>
              {(!venueSeatMaps || venueSeatMaps.length === 0) && (
                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                  💡 Sistem akan membuat denah otomatis untuk venue ini, atau Anda dapat{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setShowBulkSeatsModal(false);
                      setShowSeatMapModal(true);
                    }}
                    className="font-bold text-amber-600 dark:text-amber-400 underline hover:no-underline"
                  >
                    buat denah kustom
                  </button>.
                </p>
              )}
            </div>

            {(!categoriesData || categoriesData.length === 0) ? (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-800 dark:text-red-300 space-y-2">
                <p className="font-bold">Belum ada Kategori Tiket untuk event ini!</p>
                <p>Kursi wajib terhubung dengan kategori tiket (VIP, Regular, dsb). Silakan buat kategori tiket terlebih dahulu.</p>
                <button
                  type="button"
                  onClick={() => {
                    setShowBulkSeatsModal(false);
                    setShowCreateCategoryModal(true);
                  }}
                  className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
                >
                  Buat Kategori Tiket
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Kaitkan ke Tier Tiket <span className="text-red-500">* (Wajib Terhubung)</span>
                </label>
                <select
                  value={bulkCatId}
                  onChange={(e) => setBulkCatId(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="">-- Pilih Tier Tiket Terhubung --</option>
                  {(categoriesData || []).map((c: any) => {
                    const isStanding = c.posture === 'BERDIRI' || ((c.name || '') + ' ' + (c.description || '')).toUpperCase().includes('BERDIRI') || ((c.name || '') + ' ' + (c.description || '')).toUpperCase().includes('FESTIVAL');
                    return (
                      <option key={c.id} value={c.id}>
                        {c.name} ({formatCurrency(c.price)}) {isStanding ? '— 🧍 Festival Berdiri (Tanpa Kursi)' : '— 💺 Duduk Bernomor'}
                      </option>
                    );
                  })}
                </select>
              </div>
            )}

            {bulkCatId && (() => {
              const selectedC = (categoriesData || []).find((c: any) => c.id === bulkCatId);
              const isStanding = selectedC && (selectedC.posture === 'BERDIRI' || ((selectedC.name || '') + ' ' + (selectedC.description || '')).toUpperCase().includes('BERDIRI') || ((selectedC.name || '') + ' ' + (selectedC.description || '')).toUpperCase().includes('FESTIVAL'));
              if (isStanding) {
                return (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <span>⚠️ Kategori Tiket Berdiri Bebas (Free Standing)</span>
                    </p>
                    <p>
                      Kategori tiket ini adalah tiket festival berdiri tanpa nomor kursi fisik. Penonton berdiri bebas di venue dan tidak memerlukan alokasi denah kursi bernomor.
                    </p>
                  </div>
                );
              }
              return null;
            })()}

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

            {bulkCatId && (() => {
              const selectedC = (categoriesData || []).find((c: any) => c.id === bulkCatId);
              const isStanding = selectedC && (selectedC.posture === 'BERDIRI' || ((selectedC.name || '') + ' ' + (selectedC.description || '')).toUpperCase().includes('BERDIRI') || ((selectedC.name || '') + ' ' + (selectedC.description || '')).toUpperCase().includes('FESTIVAL'));
              if (!isStanding) {
                return (
                  <div className="rounded-xl bg-amber-500/10 p-3 text-xs text-[#5a3825] dark:text-[#decbaa]">
                    <p className="font-semibold">
                      Akan membuat {bulkCount} kursi di Baris {bulkRow.toUpperCase()} (Nomor 1 s/d {bulkCount}) terhubung ke tier: <span className="font-bold text-red-600 dark:text-red-400">{selectedC?.name}</span>.
                    </p>
                  </div>
                );
              }
              return null;
            })()}

            {(() => {
              const selectedC = (categoriesData || []).find((c: any) => c.id === bulkCatId);
              const isStanding = selectedC && (selectedC.posture === 'BERDIRI' || ((selectedC.name || '') + ' ' + (selectedC.description || '')).toUpperCase().includes('BERDIRI') || ((selectedC.name || '') + ' ' + (selectedC.description || '')).toUpperCase().includes('FESTIVAL'));
              return (
                <button
                  type="submit"
                  disabled={bulkCreateSeatsMutation.isPending || !bulkCatId || Boolean(isStanding)}
                  className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  {bulkCreateSeatsMutation.isPending ? 'Membuat Kursi...' : isStanding ? '🚫 Kategori Berdiri Bebas (Tidak Butuh Kursi)' : 'Generate Kursi Terhubung →'}
                </button>
              );
            })()}
          </form>
        </div>
      )}

      {/* Modal: Create Venue */}
      {showCreateVenueModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={venueForm.handleSubmit(handleCreateVenueSubmit)}
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#ebdcc4] dark:border-[#381015]">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tambah Master Venue Baru</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Tentukan lokasi fisik venue beserta peta koordinat GPS presisi.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateVenueModal(false)}
                className="rounded-full p-1.5 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Venue *</label>
                <input
                  {...venueForm.register('name')}
                  type="text"
                  placeholder="Contoh: Jakarta International Expo (JIExpo)"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                {venueForm.formState.errors.name && (
                  <p className="text-[11px] text-red-500">{venueForm.formState.errors.name.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kota / Daerah Venue *</label>
                <input
                  {...venueForm.register('city')}
                  type="text"
                  placeholder="Contoh: Jakarta Pusat / Bandung"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                {venueForm.formState.errors.city && (
                  <p className="text-[11px] text-red-500">{venueForm.formState.errors.city.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kapasitas Maksimal *</label>
                <input
                  {...venueForm.register('capacity')}
                  type="number"
                  placeholder="5000"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                {venueForm.formState.errors.capacity && (
                  <p className="text-[11px] text-red-500">{venueForm.formState.errors.capacity.message}</p>
                )}
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Alamat Lengkap *</label>
                <textarea
                  {...venueForm.register('address')}
                  rows={2}
                  placeholder="Jl. Benyamin Sueb, Pademangan Tim., Kemayoran..."
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                {venueForm.formState.errors.address && (
                  <p className="text-[11px] text-red-500">{venueForm.formState.errors.address.message}</p>
                )}
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Tanggal Mulai Sewa</label>
                <input
                  {...venueForm.register('rentalStartDate')}
                  type="date"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Buka Sewa</label>
                <input
                  {...venueForm.register('openingTime')}
                  type="time"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Tanggal Selesai Sewa</label>
                <input
                  {...venueForm.register('rentalEndDate')}
                  type="date"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Tutup Sewa</label>
                <input
                  {...venueForm.register('closingTime')}
                  type="time"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            {/* Interactive Leaflet Map & Google Maps URL picker */}
            <VenueLocationPicker
              latitude={venueForm.watch('latitude')}
              longitude={venueForm.watch('longitude')}
              defaultCity={venueForm.watch('city')}
              defaultAddress={venueForm.watch('address')}
              onChange={({ latitude, longitude, city, address }) => {
                venueForm.setValue('latitude', latitude, { shouldDirty: true });
                venueForm.setValue('longitude', longitude, { shouldDirty: true });
                if (city && !venueForm.getValues('city')) {
                  venueForm.setValue('city', city, { shouldDirty: true });
                }
                if (address && !venueForm.getValues('address')) {
                  venueForm.setValue('address', address, { shouldDirty: true });
                }
              }}
            />

            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
              ⏰ Jam sewa operasional venue ini menjadi batas validasi waktu pelaksanaan sesi event.
            </p>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#ebdcc4] dark:border-[#381015]">
              <button
                type="button"
                onClick={() => setShowCreateVenueModal(false)}
                className="rounded-xl border border-[#ebdcc4] px-4 py-2.5 text-xs font-bold text-[#7a5c48] hover:bg-stone-100 dark:border-[#45141b] dark:text-slate-300 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={createVenueMutation.isPending}
                className="rounded-xl bg-red-600 px-6 py-2.5 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50 cursor-pointer shadow-md"
              >
                {createVenueMutation.isPending ? 'Menyimpan Venue...' : 'Simpan Master Venue →'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Edit Venue (Organizer) */}
      {venueToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleUpdateVenueSubmit}
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#ebdcc4] dark:border-[#381015]">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                  <Edit3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Edit Master Venue</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">ID: {venueToEdit.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVenueToEdit(null)}
                className="rounded-full p-1.5 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950 transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Venue *</label>
                <input
                  type="text"
                  required
                  value={venueToEdit.name || ''}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, name: e.target.value })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kota / Daerah Venue *</label>
                <input
                  type="text"
                  required
                  value={venueToEdit.city || ''}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, city: e.target.value })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kapasitas Maksimal *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={venueToEdit.capacity || ''}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, capacity: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Alamat Lengkap *</label>
                <textarea
                  rows={2}
                  required
                  value={venueToEdit.address || ''}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, address: e.target.value })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Tanggal Mulai Sewa</label>
                <input
                  type="date"
                  value={venueToEdit.rentalStartDate || ''}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, rentalStartDate: e.target.value })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Buka Sewa</label>
                <input
                  type="time"
                  value={venueToEdit.openingTime || '08:00'}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, openingTime: e.target.value })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Tanggal Selesai Sewa</label>
                <input
                  type="date"
                  value={venueToEdit.rentalEndDate || ''}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, rentalEndDate: e.target.value })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Tutup Sewa</label>
                <input
                  type="time"
                  value={venueToEdit.closingTime || '23:00'}
                  onChange={(e) => setVenueToEdit({ ...venueToEdit, closingTime: e.target.value })}
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            {/* Interactive Leaflet Map & Google Maps URL picker */}
            <VenueLocationPicker
              latitude={venueToEdit.latitude}
              longitude={venueToEdit.longitude}
              defaultCity={venueToEdit.city}
              defaultAddress={venueToEdit.address}
              onChange={({ latitude, longitude, city, address }) => {
                setVenueToEdit((prev: any) => ({
                  ...prev,
                  latitude,
                  longitude,
                  city: prev.city && prev.city.trim() ? prev.city : (city || prev.city),
                  address: prev.address && prev.address.trim() ? prev.address : (address || prev.address),
                }));
              }}
            />

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#ebdcc4] dark:border-[#381015]">
              <button
                type="button"
                onClick={() => setVenueToEdit(null)}
                className="rounded-xl border border-[#ebdcc4] px-4 py-2.5 text-xs font-bold text-[#7a5c48] hover:bg-stone-100 dark:border-[#45141b] dark:text-slate-300 transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={updateVenueMutation.isPending}
                className="rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-black text-white hover:bg-blue-700 transition disabled:opacity-50 cursor-pointer shadow-md"
              >
                {updateVenueMutation.isPending ? 'Menyimpan...' : 'Perbarui Venue'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Delete Venue Confirmation (Organizer) */}
      {venueToDelete && (
        <ConfirmActionModal
          isOpen={Boolean(venueToDelete)}
          title="Hapus Master Venue"
          description={`Apakah Anda yakin ingin menghapus venue "${venueToDelete.name}"? Venue yang dihapus tidak akan dapat dipilih kembali untuk event baru.`}
          confirmButtonLabel={deleteVenueMutation.isPending ? 'Menghapus...' : 'Ya, Hapus Venue'}
          variant="danger"
          isLoading={deleteVenueMutation.isPending}
          onConfirm={handleDeleteVenueConfirm}
          onClose={() => setVenueToDelete(null)}
        />
      )}

      {/* Modal: Full Preview 3:4 Layout Blueprint */}
      {showLayoutImageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Sparkles className="h-5 w-5 text-red-600" />
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Denah Layout Arena (Rasio 3:4)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowLayoutImageModal(false)}
                className="rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="relative aspect-[3/4] w-full overflow-hidden rounded-2xl border-2 border-red-500/30 bg-black/90 shadow-lg">
              <img
                src={activeEvent?.seatLayoutUrl || '/layouts/seating_blueprint_3_4.jpg'}
                alt="Full Seating Layout 3:4"
                className="h-full w-full object-contain"
              />
            </div>

            <div className="rounded-xl bg-amber-500/10 p-3 text-xs text-[#5a3825] dark:text-[#decbaa] space-y-1">
              <p className="font-bold">Panduan Zona Denah (Rasio 3:4):</p>
              <p>• Area Merah: Panggung Utama & Baris Kursi VIP Depan (Baris A-C)</p>
              <p>• Area Biru: Zona Kursi Regular / Seated Penonton (Baris D-H)</p>
              <p>• Area Hijau/Kuning: Jalur Lorong Aisle & Akses Pintu Gate 1 s/d 7</p>
            </div>
          </div>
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
      <OrganizerPayoutModal
        isOpen={showPayoutModal}
        onClose={() => setShowPayoutModal(false)}
        payoutForm={payoutForm}
        onSubmit={handlePayoutSubmit}
        isSubmitting={createPayoutMutation.isPending}
        submitError={createPayoutMutation.isError ? ((createPayoutMutation.error as Error)?.message || 'Gagal mengajukan payout.') : null}
        events={events.map((e: any) => ({ id: e.id, title: e.title }))}
        totalSalesOverall={totalSalesOverall}
      />


      {/* Modal: Unified Register Gate & Staff Scanner */}
      {showGateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs overflow-y-auto">
          <form
            onSubmit={handleUnifiedGateSubmit}
            className="relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4 my-8"
          >
            <button
              type="button"
              onClick={() => setShowGateModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-600 text-white">
                  <Shield className="h-4 w-4" />
                </div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Registrasi Gate & Petugas Scanner</h3>
              </div>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-1">
                Event: <span className="font-bold text-red-600 dark:text-rose-400">{activeEvent?.title || 'Belum dipilih'}</span> · Daftarkan pintu fisik sekaligus kredensial login aplikasi mobile petugas scanner.
              </p>
            </div>

            {/* Bagian 1: Detail Pintu Gerbang */}
            <div className="rounded-2xl border border-[#ebdcc4] bg-[#ebdcc4]/10 p-3.5 space-y-3 dark:border-[#381015] dark:bg-[#250d11]/30">
              <p className="text-[11px] font-black uppercase tracking-wider text-red-600 dark:text-red-400">
                1. Informasi Pintu Gerbang (Gate)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Pintu Gate</label>
                  <input
                    type="text"
                    placeholder="Contoh: Gate 1 - Pintu Utama"
                    value={gateName}
                    onChange={(e) => setGateName(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Penempatan / Lokasi</label>
                  <input
                    type="text"
                    placeholder="Contoh: Sayap Barat / Lobby Depan"
                    value={gateLocation}
                    onChange={(e) => setGateLocation(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Mulai Scan</label>
                  <input
                    type="time"
                    value={gateScanStartTime}
                    onChange={(e) => setGateScanStartTime(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Selesai Scan</label>
                  <input
                    type="time"
                    value={gateScanEndTime}
                    onChange={(e) => setGateScanEndTime(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
              </div>
            </div>

            {/* Bagian 2: Kredensial Petugas Scanner Lapangan */}
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-3 dark:border-amber-900/40 dark:bg-amber-950/20">
              <p className="text-[11px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                2. Kredensial Petugas Scanner (Login Aplikasi Flutter Mobile)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Lengkap Petugas</label>
                  <input
                    type="text"
                    placeholder="Contoh: Budi Santoso"
                    value={gateStaffName}
                    onChange={(e) => setGateStaffName(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Kode Staff Login</label>
                  <input
                    type="text"
                    placeholder="Contoh: STF-1234"
                    value={gateStaffCode}
                    onChange={(e) => setGateStaffCode(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#ebdcc4] p-2.5 font-mono text-xs font-black text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-red-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Email Login Petugas</label>
                  <input
                    type="email"
                    placeholder="scanner.gate1@ramaikan.com"
                    value={gateStaffEmail}
                    onChange={(e) => setGateStaffEmail(e.target.value)}
                    required
                    className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Password Login</label>
                  <div className="relative">
                    <input
                      type={showStaffPassword ? 'text' : 'password'}
                      placeholder="Min. 6 karakter"
                      value={gateStaffPassword}
                      onChange={(e) => setGateStaffPassword(e.target.value)}
                      required
                      minLength={6}
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 pr-10 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowStaffPassword(!showStaffPassword)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 cursor-pointer"
                    >
                      {showStaffPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                🔒 Akun ini langsung terhubung dengan pintu gate ini dan digunakan oleh petugas untuk login di Aplikasi Flutter Mobile Scanner.
              </p>
            </div>

            <button
              type="submit"
              disabled={isSubmittingGateStaff || registerGateMutation.isPending || createStaffMutation.isPending}
              className="w-full rounded-xl bg-red-600 py-3 text-xs font-black text-white hover:bg-red-700 transition disabled:opacity-50 cursor-pointer shadow-md"
            >
              {isSubmittingGateStaff ? 'Mendaftarkan Gate & Petugas Scanner...' : 'Simpan Gate & Petugas Scanner →'}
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

      {/* Modal: Assign Booth */}
      {assignBoothModal?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!assignBoothModal.boothName.trim()) return;
              assignBoothMutation.mutate(
                {
                  eventId: activeEventId,
                  vendorId: assignBoothModal.vendorId,
                  boothName: assignBoothModal.boothName.trim(),
                  boothLocation: assignBoothModal.boothLocation.trim(),
                },
                {
                  onSuccess: () => setAssignBoothModal(null),
                }
              );
            }}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setAssignBoothModal(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Penugasan Booth Kasir</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Tetapkan identitas booth untuk <strong>{assignBoothModal.vendorName}</strong> pada event <strong>{activeEvent?.title}</strong>.
              </p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Booth *</label>
              <input
                type="text"
                placeholder="Contoh: Booth A01, Kopi Senja Zone A"
                value={assignBoothModal.boothName}
                onChange={(e) =>
                  setAssignBoothModal({ ...assignBoothModal, boothName: e.target.value })
                }
                required
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Lokasi Booth (Opsional)</label>
              <input
                type="text"
                placeholder="Contoh: Hall 1 Dekat Pintu Utama, Zona Kuliner"
                value={assignBoothModal.boothLocation}
                onChange={(e) =>
                  setAssignBoothModal({ ...assignBoothModal, boothLocation: e.target.value })
                }
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={assignBoothMutation.isPending}
              className="w-full rounded-xl bg-gradient-to-r from-red-600 to-rose-600 py-3 text-xs font-black text-white hover:from-red-700 hover:to-rose-700 transition disabled:opacity-50"
            >
              {assignBoothMutation.isPending ? 'Menyimpan Booth...' : 'Simpan Penugasan Booth →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Invite Vendor */}
      {inviteVendorModal?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const targetEventId = inviteVendorModal.eventId || activeEventId;
              if (!targetEventId) {
                alert('Pilih event tujuan terlebih dahulu.');
                return;
              }
              const targetVendorName = inviteVendorModal.vendorName;
              inviteVendorMutation.mutate(
                {
                  eventId: targetEventId,
                  vendorId: inviteVendorModal.vendorId,
                  notes: inviteVendorModal.notes.trim(),
                },
                {
                  onSuccess: () => {
                    setInviteVendorModal(null);
                    setVendorSubTab('invitations');
                    alert(`Undangan resmi berhasil dikirim ke "${targetVendorName}"!`);
                  },
                  onError: (err: any) => {
                    alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal mengirim undangan vendor');
                  },
                }
              );
            }}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button
              type="button"
              onClick={() => setInviteVendorModal(null)}
              className="absolute right-4 top-4 rounded-full p-1 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="space-y-1">
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Undang Vendor ke Event</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Kirimkan undangan resmi kepada <strong>{inviteVendorModal.vendorName}</strong> untuk bergabung membuka booth di event Anda.
              </p>
            </div>

            {/* Event Selector if organizer has multiple events */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Pilih Event Tujuan</label>
              <select
                value={inviteVendorModal.eventId || activeEventId}
                onChange={(e) => setInviteVendorModal({ ...inviteVendorModal, eventId: e.target.value })}
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                {eventsSortedRecent.map((evt: any) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.title} ({evt.status})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Pesan / Catatan Undangan (Opsional)</label>
              <textarea
                rows={3}
                placeholder="Contoh: Kami mengundang merchant Anda untuk mengisi booth kuliner utama di event kami..."
                value={inviteVendorModal.notes}
                onChange={(e) =>
                  setInviteVendorModal({ ...inviteVendorModal, notes: e.target.value })
                }
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={inviteVendorMutation.isPending}
              className="w-full rounded-xl bg-gradient-to-r from-red-600 to-rose-600 py-3 text-xs font-black text-white hover:from-red-700 hover:to-rose-700 transition disabled:opacity-50 cursor-pointer"
            >
              {inviteVendorMutation.isPending ? 'Mengirim Undangan...' : 'Kirim Undangan Resmi →'}
            </button>
          </form>
        </div>
      )}

      {/* MODAL PENGAJUAN PROMOSI ACARA (RASIO 3:4 & MAX 1000 KARAKTER) */}
      {promotionModalEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs animate-fadeIn">
          <div className="relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
            <button
              type="button"
              onClick={() => setPromotionModalEvent(null)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-[#7a5c48] hover:bg-amber-50 dark:hover:bg-amber-950"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-purple-500/10 text-purple-700 dark:text-purple-400">
                <Megaphone className="h-6 w-6" />
              </div>
              <div>
                <h3 className="font-black text-lg text-[#2c1710] dark:text-[#fff8eb]">
                  Pengajuan Promosi Acara
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  {promotionModalEvent.title}
                </p>
              </div>
            </div>

            <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
              Ajukan poster promosi dengan <strong>rasio standar 3:4</strong> dan deskripsi maksimal <strong>1.000 karakter</strong>. Materi akan dikirim ke Superadmin untuk dipromosikan di saluran resmi platform.
            </p>

            {/* Poster Input & 3:4 Visualizer Preview */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                URL Foto / Poster Promosi (Format Rasio 3:4)
              </label>
              <input
                type="text"
                value={promotionBannerUrl}
                onChange={(e) => setPromotionBannerUrl(e.target.value)}
                placeholder="https://... atau masukkan URL poster promosi"
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />

              {/* 3:4 Preview Visualizer Box */}
              <div className="flex items-center justify-center p-3 rounded-2xl bg-neutral-100 dark:bg-[#200c10] border border-[#ebdcc4] dark:border-[#381015]">
                <div className="relative aspect-[3/4] w-36 rounded-xl overflow-hidden border-2 border-purple-500/40 bg-neutral-900 shadow-md flex items-center justify-center">
                  {promotionBannerUrl ? (
                    <img
                      src={promotionBannerUrl}
                      alt="Poster 3:4 Preview"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80';
                      }}
                    />
                  ) : (
                    <div className="p-2 text-center text-white/50 text-[11px] flex flex-col items-center gap-1">
                      <ImageIcon className="h-6 w-6 opacity-40" />
                      <span>Pratinjau Foto Rasio 3:4</span>
                    </div>
                  )}
                  <div className="absolute top-1.5 right-1.5 bg-black/75 text-white text-[8px] font-black px-1.5 py-0.5 rounded">
                    3:4
                  </div>
                </div>
              </div>
            </div>

            {/* Deskripsi Maksimal 1000 Karakter */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                <label>Deskripsi Promosi Acara</label>
                <span className={`text-[11px] font-mono ${promotionDescription.length > 1000 ? 'text-red-500 font-black' : 'text-neutral-500'}`}>
                  {promotionDescription.length} / 1000 Karakter
                </span>
              </div>
              <textarea
                value={promotionDescription}
                onChange={(e) => {
                  if (e.target.value.length <= 1000) {
                    setPromotionDescription(e.target.value);
                  }
                }}
                rows={4}
                maxLength={1000}
                placeholder="Tuliskan deskripsi promosi menarik tentang acara ini (lineup artis, highlight kuliner, diskon tiket, dll.)..."
                className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white resize-none"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ebdcc4] dark:border-[#381015]">
              <button
                type="button"
                onClick={() => setPromotionModalEvent(null)}
                className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-[#45141b] text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#200c10]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isSubmittingPromotion || !promotionBannerUrl || !promotionDescription.trim()}
                onClick={async () => {
                  if (!promotionBannerUrl || !promotionDescription.trim()) {
                    alert('Harap isi poster foto 3:4 dan deskripsi promosi.');
                    return;
                  }
                  try {
                    setIsSubmittingPromotion(true);
                    await organizerService.submitPromotion(promotionModalEvent.id, {
                      bannerUrl: promotionBannerUrl,
                      description: promotionDescription.trim(),
                    });
                    alert('Materi promosi acara berhasil diajukan ke Superadmin!');
                    setPromotionModalEvent(null);
                    refetchEvents();
                  } catch (err: any) {
                    alert(err?.response?.data?.error?.message || err.message || 'Gagal mengajukan materi promosi');
                  } finally {
                    setIsSubmittingPromotion(false);
                  }
                }}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-black shadow-sm transition cursor-pointer"
              >
                <Megaphone className="h-4 w-4" />
                <span>{isSubmittingPromotion ? 'Mengirimkan...' : 'Kirim Materi Promosi →'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default OrganizerDashboardPage;
