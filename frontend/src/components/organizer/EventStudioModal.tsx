import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  MapPin,
  Ticket,
  Clock,
  Shield,
  Store,
  ChevronRight,
  ChevronLeft,
  Info,
  Sparkles,
  FileCheck,
  Check,
  Save,
  Rocket,
  Plus,
  Trash2,
  ExternalLink,
  Lock,
  Upload,
  UploadCloud,
  FileText,
  Image as ImageIcon,
  Link as LinkIcon,
  AlertTriangle,
  Layers,
  Zap,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import {
  EVENT_SCALES,
  EVENT_CATEGORIES,
  COMPLIANCE_RULES,
  type ComplianceRequirement,
  type ComplianceUploadData,
  type ComplianceUploadType,
} from '../../constants/eventCompliance';
import type { EventScale, EventCategoryType, Venue } from '../../types/event';
import { ConfirmActionModal } from '../common/ConfirmActionModal';
import useAuthStore from '../../stores/useAuthStore';
import { subscriptionService } from '../../api/subscriptionService';

export interface EventStudioData {
  id?: string;
  title: string;
  description: string;
  bannerUrl: string;
  scale: EventScale;
  category: EventCategoryType;
  complianceChecklist: Record<string, boolean>;
  complianceUploads?: Record<string, ComplianceUploadData>;
  barcodeType?: 'DYNAMIC' | 'STATIC' | 'BOTH';
  venueId: string;
  startAt: string;
  endAt: string;
  status: 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'COMPLETED' | 'CANCELLED';
  ticketCategories: Array<{
    id?: string;
    name: string;
    section: string;
    posture: 'DUDUK' | 'BERDIRI';
    price: number;
    capacity: number;
    perks: string;
    isRefundable?: boolean;
    whatsIncluded?: string;
    saleStartAt?: string;
    saleEndAt?: string;
  }>;
  seatRows: number;
  seatCols: number;
  seatLayoutUrl: string;
  schedules: Array<{
    id?: string;
    name: string;
    startTime: string;
    endTime: string;
  }>;
  gates: Array<{
    id?: string;
    name: string;
    location: string;
    accessCode: string;
    staffName: string;
    staffPhone: string;
    scanStartTime?: string;
    scanEndTime?: string;
  }>;
  vendors: Array<{
    name: string;
    category: string;
    picName: string;
    picPhone: string;
  }>;
}

interface EventStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  venues: Venue[];
  initialData?: Partial<EventStudioData> | null;
  onSave: (data: EventStudioData, isPublish: boolean) => Promise<void>;
  onCreateVenue?: (venue: { name: string; address: string; city: string; capacity: number; openingTime?: string; closingTime?: string }) => Promise<string>;
  onNavigateToVenues?: () => void;
  confirmedVendors?: Array<{ id: string; name: string; category?: string; picName?: string; picPhone?: string }>;
  registeredGates?: Array<{
    id?: string;
    name: string;
    location?: string;
    accessCode?: string;
    staffName?: string;
    staffPhone?: string;
    scanStartTime?: string;
    scanEndTime?: string;
  }>;
}

const STEPS = [
  { id: 1, title: 'Skala & Regulasi', icon: Shield, desc: 'Izin legal & kepatuhan' },
  { id: 2, title: 'Detail & Venue', icon: MapPin, desc: 'Master lokasi & waktu' },
  { id: 3, title: 'Tiket & Kursi (3:4)', icon: Ticket, desc: 'Kategori tiket & layout' },
  { id: 4, title: 'Rundown Acara', icon: Clock, desc: 'Susunan sesi acara' },
  { id: 5, title: 'Pintu Gate Masuk', icon: Lock, desc: 'Access code & scanner' },
  { id: 6, title: 'Mitra Vendor (Opsional)', icon: Store, desc: 'Booth & kontak (Bisa diisi nanti)' },
  { id: 7, title: 'Review & Terbit', icon: Sparkles, desc: 'Ringkasan & publikasi' },
];

export const toDatetimeLocal = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(dateStr)) {
    return dateStr.slice(0, 16);
  }
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  } catch {
    return '';
  }
};

export const toTimeInputString = (val?: string | null, fallback = '18:00'): string => {
  if (!val) return fallback;
  if (/^\d{2}:\d{2}$/.test(val)) return val;
  if (/^\d{2}:\d{2}:\d{2}$/.test(val)) return val.slice(0, 5);
  try {
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      return `${hours}:${minutes}`;
    }
  } catch {}
  return fallback;
};

export const EventStudioModal: React.FC<EventStudioModalProps> = ({
  isOpen,
  onClose,
  venues,
  initialData,
  onSave,
  onCreateVenue,
  onNavigateToVenues: _onNavigateToVenues,
  confirmedVendors = [],
  registeredGates = [],
}) => {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPublishConfirm, setShowPublishConfirm] = useState(false);
  const [publishActionType, setPublishActionType] = useState<'DRAFT' | 'DIRECT_PUBLISH' | 'REQUEST_REVIEW'>('REQUEST_REVIEW');

  const { user } = useAuthStore();
  const draftKey = user?.id ? `ramaikan_event_studio_draft_${user.id}` : 'ramaikan_event_studio_draft_anon';

  // Custom Gate State for Step 5
  const [customGates, setCustomGates] = useState<Array<{
    id: string;
    name: string;
    location?: string;
    accessCode?: string;
    staffName?: string;
    staffPhone?: string;
    scanStartTime?: string;
    scanEndTime?: string;
  }>>([]);
  const [showAddCustomGate, setShowAddCustomGate] = useState(false);
  const [newGateName, setNewGateName] = useState('');
  const [newGateLocation, setNewGateLocation] = useState('');
  const [newGateAccessCode, setNewGateAccessCode] = useState('');
  const [newGateStaffName, setNewGateStaffName] = useState('');
  const [newGateStaffPhone, setNewGateStaffPhone] = useState('');
  const [newGateStartTime, setNewGateStartTime] = useState('16:00');
  const [newGateEndTime, setNewGateEndTime] = useState('23:00');

  // Form states
  const [currentEventId, setCurrentEventId] = useState<string | undefined>(initialData?.id);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [bannerUploadType, setBannerUploadType] = useState<'URL' | 'FILE'>('URL');
  const [scale, setScale] = useState<EventScale>('LARGE');
  const [category, setCategory] = useState<EventCategoryType>('CONCERT');
  const [complianceChecklist, setComplianceChecklist] = useState<Record<string, boolean>>({});
  const [complianceUploads, setComplianceUploads] = useState<Record<string, ComplianceUploadData>>({});
  const [activeUploadTabs, setActiveUploadTabs] = useState<Record<string, ComplianceUploadType>>({});
  const [venueId, setVenueId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('18:00');
  const [endDate, setEndDate] = useState('');
  const [endTime, setEndTime] = useState('23:00');
  const [barcodeType, setBarcodeType] = useState<'DYNAMIC' | 'STATIC' | 'BOTH'>('DYNAMIC');
  const [allowedBarcodeEntitlement, setAllowedBarcodeEntitlement] = useState<string>('ALL');
  const [allowCustomCategories, setAllowCustomCategories] = useState<boolean>(true);
  const [allowedCategoriesEntitlement, setAllowedCategoriesEntitlement] = useState<string[] | null>(null);

  // Fetch organizer subscription entitlement for barcode and categories
  useEffect(() => {
    subscriptionService.getOrganizerUsage().then((res: any) => {
      const bType = res?.subscription?.barcodeType || res?.planConfig?.allowedBarcodeType || res?.barcodeType;
      if (bType) {
        setAllowedBarcodeEntitlement(bType);
        if (bType === 'STATIC') {
          setBarcodeType('STATIC');
        } else if (bType === 'DYNAMIC') {
          setBarcodeType('DYNAMIC');
        }
      }
      const canCustomCat = res?.subscription?.allowCustomCategories ?? res?.planConfig?.allowCustomCategories ?? res?.allowCustomCategories;
      if (canCustomCat !== undefined) {
        setAllowCustomCategories(canCustomCat);
      }
      const catsList = res?.subscription?.allowedCategoriesList;
      const catsStr = res?.subscription?.allowedCategories;
      if (catsList && Array.isArray(catsList) && catsList.length > 0) {
        setAllowedCategoriesEntitlement(catsList.map((c: string) => c.toUpperCase()));
      } else if (catsStr && typeof catsStr === 'string' && catsStr.trim()) {
        const parsed = catsStr.split(',').map((c: string) => c.trim().toUpperCase()).filter(Boolean);
        if (parsed.length > 0) {
          setAllowedCategoriesEntitlement(parsed);
        }
      }
    }).catch(() => {});
  }, []);

  // Ensure selected category is valid within allowedCategoriesEntitlement
  useEffect(() => {
    if (allowedCategoriesEntitlement && allowedCategoriesEntitlement.length > 0) {
      if (!allowedCategoriesEntitlement.includes(category)) {
        const first = EVENT_CATEGORIES.find((c) => allowedCategoriesEntitlement.includes(c.id));
        if (first) {
          setCategory(first.id);
        }
      }
    }
  }, [allowedCategoriesEntitlement, category]);

  // Quick Venue Creator
  const [showQuickVenue, setShowQuickVenue] = useState(false);
  const [newVenueName, setNewVenueName] = useState('');
  const [newVenueAddress, setNewVenueAddress] = useState('');
  const [newVenueCity, setNewVenueCity] = useState('Jakarta');
  const [newVenueCapacity, setNewVenueCapacity] = useState(5000);
  const [newVenueOpeningTime, setNewVenueOpeningTime] = useState('08:00');
  const [newVenueClosingTime, setNewVenueClosingTime] = useState('23:00');
  const [isCreatingVenue, setIsCreatingVenue] = useState(false);

  // Ticket Categories & Seating (Starts EMPTY for new event - no dummy data)
  const [ticketCategories, setTicketCategories] = useState<
    Array<{
      id?: string;
      name: string;
      section: string;
      posture: 'DUDUK' | 'BERDIRI';
      price: number;
      capacity: number;
      perks: string;
      isRefundable?: boolean;
      whatsIncluded?: string;
      saleStartAt?: string;
      saleEndAt?: string;
    }>
  >([]);
  const [seatRows, setSeatRows] = useState(10);
  const [seatCols, setSeatCols] = useState(20);
  const [seatLayoutUrl, setSeatLayoutUrl] = useState('/layouts/seating_blueprint_3_4.jpg');

  // Blueprint Uploader & Mode States
  const blueprintFileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingBlueprint, setIsUploadingBlueprint] = useState(false);
  const [blueprintUploadMode, setBlueprintUploadMode] = useState<'UPLOAD' | 'URL' | 'PRESET'>('UPLOAD');

  // Draft Persistence States & Refs
  const isInitializedRef = useRef(false);
  const lastInitEventIdRef = useRef<string | null | undefined>(undefined);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [hasSavedDraft, setHasSavedDraft] = useState(false);

  // Rundown Schedules (Starts EMPTY for new event - no dummy data)
  const [schedules, setSchedules] = useState<
    Array<{
      id?: string;
      name: string;
      startTime: string;
      endTime: string;
    }>
  >([]);

  // Gates (Starts EMPTY for new event - no dummy data)
  const [gates, setGates] = useState<
    Array<{
      id?: string;
      name: string;
      location: string;
      accessCode: string;
      staffName: string;
      staffPhone: string;
      scanStartTime?: string;
      scanEndTime?: string;
    }>
  >([]);

  // Vendors (Starts EMPTY for new event - no dummy data)
  const [vendors, setVendors] = useState<
    Array<{
      name: string;
      category: string;
      picName: string;
      picPhone: string;
    }>
  >([]);

  // Save current form state to localStorage as DRAFT
  const saveCurrentToDraft = useCallback(() => {
    const draftData: EventStudioData = {
      id: currentEventId || initialData?.id,
      title,
      description,
      bannerUrl,
      scale,
      category,
      complianceChecklist,
      complianceUploads,
      venueId,
      barcodeType,
      startAt: startDate && startTime ? `${startDate}T${startTime}:00Z` : '',
      endAt: endDate && endTime ? `${endDate}T${endTime}:00Z` : '',
      status: 'DRAFT',
      ticketCategories: ticketCategories.map((tc) => ({
        ...tc,
        saleStartAt: toDatetimeLocal(tc.saleStartAt),
        saleEndAt: toDatetimeLocal(tc.saleEndAt),
      })),
      seatRows,
      seatCols,
      seatLayoutUrl,
      schedules,
      gates,
      vendors,
    };
    try {
      localStorage.setItem(draftKey, JSON.stringify(draftData));
      const now = new Date();
      setLastSavedTime(now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
      setHasSavedDraft(true);
    } catch (e) {
      console.warn('Failed to save draft to localStorage:', e);
    }
  }, [currentEventId, initialData, title, description, bannerUrl, scale, category, complianceChecklist, complianceUploads, venueId, barcodeType, startDate, startTime, endDate, endTime, ticketCategories, seatRows, seatCols, seatLayoutUrl, schedules, gates, vendors, draftKey]);

  // Continuous Autosave on Form Changes
  // Autosave draft when form changes. Added missing dependency `saveCurrentToDraft`.
  useEffect(() => {
    if (!isOpen || !isInitializedRef.current) return;
    const timer = setTimeout(() => saveCurrentToDraft(), 250);
    return () => clearTimeout(timer);
  }, [
    isOpen,
    title,
    description,
    bannerUrl,
    scale,
    category,
    complianceChecklist,
    complianceUploads,
    venueId,
    barcodeType,
    startDate,
    startTime,
    endDate,
    endTime,
    ticketCategories,
    seatRows,
    seatCols,
    seatLayoutUrl,
    schedules,
    gates,
    vendors,
    saveCurrentToDraft,
  ]);

  const initCleanForm = useCallback(() => {
    setCurrentEventId(undefined);
    setTitle('');
    setDescription('');
    setBannerUrl('');
    const defaultCat = (allowedCategoriesEntitlement && allowedCategoriesEntitlement.length > 0)
      ? (EVENT_CATEGORIES.find((c) => allowedCategoriesEntitlement.includes(c.id))?.id || 'CONCERT')
      : 'CONCERT';
    setCategory(defaultCat);
    setComplianceChecklist({});
    setComplianceUploads({});
    setBarcodeType(allowedBarcodeEntitlement === 'STATIC' ? 'STATIC' : 'DYNAMIC');
    setVenueId(venues[0]?.id || '');
    const nextWeek = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
    setStartDate(nextWeek);
    setEndDate(nextWeek);
    setStartTime('18:00');
    setEndTime('23:00');
    setTicketCategories([]);
    setSeatRows(10);
    setSeatCols(20);
    setSeatLayoutUrl('/layouts/seating_blueprint_3_4.jpg');
    setSchedules([]);
    setGates([]);
    setVendors([]);
  }, [venues, allowedBarcodeEntitlement, allowedCategoriesEntitlement]);

  // Initialize or reset form when modal opens (guarded by isInitializedRef and event ID)
  useEffect(() => {
    if (isOpen) {
      const isNewEventOrIdChanged = (initialData?.id ?? null) !== (lastInitEventIdRef.current ?? null);
      if (!isInitializedRef.current || isNewEventOrIdChanged) {
        isInitializedRef.current = true;
        lastInitEventIdRef.current = initialData?.id ?? null;
        if (initialData) {
          setCurrentEventId(initialData.id);
          setTitle(initialData.title || '');
          setDescription(initialData.description || '');
          setBannerUrl(initialData.bannerUrl || '');
          setScale(initialData.scale || 'LARGE');
          setCategory(initialData.category || 'CONCERT');
          setComplianceChecklist(initialData.complianceChecklist || {});
          setComplianceUploads(initialData.complianceUploads || {});
          if (initialData.barcodeType) {
            setBarcodeType(initialData.barcodeType);
          } else {
            setBarcodeType(allowedBarcodeEntitlement === 'STATIC' ? 'STATIC' : 'DYNAMIC');
          }
          setVenueId(initialData.venueId || (venues[0]?.id || ''));
          if (initialData.startAt) {
            const start = new Date(initialData.startAt);
            setStartDate(start.toISOString().split('T')[0]);
            setStartTime(start.toTimeString().slice(0, 5));
          } else {
            setStartDate(new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]);
            setStartTime('18:00');
          }
          if (initialData.endAt) {
            const end = new Date(initialData.endAt);
            setEndDate(end.toISOString().split('T')[0]);
            setEndTime(end.toTimeString().slice(0, 5));
          } else {
            setEndDate(new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0]);
            setEndTime('23:00');
          }
          setTicketCategories(
            (initialData.ticketCategories || []).map((tc) => ({
              ...tc,
              id: tc.id,
              saleStartAt: toDatetimeLocal(tc.saleStartAt),
              saleEndAt: toDatetimeLocal(tc.saleEndAt),
            }))
          );
          if (initialData.seatRows) setSeatRows(Number(initialData.seatRows));
          if (initialData.seatCols) setSeatCols(Number(initialData.seatCols));
          if (initialData.seatLayoutUrl) setSeatLayoutUrl(initialData.seatLayoutUrl);
          setSchedules(
            (initialData.schedules || []).map((sc: any) => ({
              id: sc.id,
              name: sc.name,
              startTime: toTimeInputString(sc.startTime, '18:00'),
              endTime: toTimeInputString(sc.endTime, '21:00'),
            }))
          );
          setGates(
            (initialData.gates || []).map((g: any) => ({
              ...g,
              id: g.id,
              scanStartTime: toTimeInputString(g.scanStartTime, '16:00'),
              scanEndTime: toTimeInputString(g.scanEndTime, '23:00'),
            }))
          );
          setCustomGates([]);
          setVendors(initialData.vendors || []);
        } else {
          // Check if there is an active draft in localStorage
          const savedDraft = localStorage.getItem(draftKey);
          if (savedDraft) {
            try {
              const draft = JSON.parse(savedDraft);
              if (draft.id) setCurrentEventId(draft.id);
              setTitle(draft.title || '');
              setDescription(draft.description || '');
              setBannerUrl(draft.bannerUrl || '');
              setScale(draft.scale || 'LARGE');
              setCategory(draft.category || 'CONCERT');
              setComplianceChecklist(draft.complianceChecklist || {});
              setComplianceUploads(draft.complianceUploads || {});
              setVenueId(draft.venueId || (venues[0]?.id || ''));
              if (draft.startAt) {
                const start = new Date(draft.startAt);
                setStartDate(start.toISOString().split('T')[0]);
                setStartTime(start.toTimeString().slice(0, 5));
              } else {
                const nextWeek = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
                setStartDate(nextWeek);
                setStartTime('18:00');
              }
              if (draft.endAt) {
                const end = new Date(draft.endAt);
                setEndDate(end.toISOString().split('T')[0]);
                setEndTime(end.toTimeString().slice(0, 5));
              } else {
                const nextWeek = new Date(Date.now() + 86400000 * 7).toISOString().split('T')[0];
                setEndDate(nextWeek);
                setEndTime('23:00');
              }
              setTicketCategories(
                (draft.ticketCategories || []).map((tc: any) => ({
                  ...tc,
                  saleStartAt: toDatetimeLocal(tc.saleStartAt),
                  saleEndAt: toDatetimeLocal(tc.saleEndAt),
                }))
              );
              if (draft.seatRows) setSeatRows(Number(draft.seatRows));
              if (draft.seatCols) setSeatCols(Number(draft.seatCols));
              if (draft.seatLayoutUrl) setSeatLayoutUrl(draft.seatLayoutUrl);
              setSchedules(
                (draft.schedules || []).map((sc: any) => ({
                  id: sc.id,
                  name: sc.name,
                  startTime: toTimeInputString(sc.startTime, '18:00'),
                  endTime: toTimeInputString(sc.endTime, '21:00'),
                }))
              );
              setGates(draft.gates || []);
              setVendors(draft.vendors || []);
              setHasSavedDraft(true);
            } catch {
              initCleanForm();
            }
          } else {
            initCleanForm();
          }
        }
        setCurrentStep(1);
      }
    } else {
      isInitializedRef.current = false;
      lastInitEventIdRef.current = undefined;
    }
  }, [isOpen, initialData, initCleanForm, draftKey, venues]);

  const handleClearDraft = () => {
    if (window.confirm('Hapus seluruh draf event ini dan mulai dari formulir kosong? Tindakan ini tidak dapat dibatalkan.')) {
      localStorage.removeItem(draftKey);
      setHasSavedDraft(false);
      setLastSavedTime(null);
      initCleanForm();
      setCurrentStep(1);
    }
  };

  // Handle image upload from local file for Seating Blueprint (3:4)
  const handleBlueprintFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      alert('File harus berupa gambar (PNG, JPG, JPEG, WEBP)');
      return;
    }
    setIsUploadingBlueprint(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setSeatLayoutUrl(result);
      }
      setIsUploadingBlueprint(false);
    };
    reader.onerror = () => {
      alert('Gagal membaca file gambar blueprint');
      setIsUploadingBlueprint(false);
    };
    reader.readAsDataURL(file);
  };

  // Derive registered gates from props or venue defaults
  // Derive registered gates from props, custom gates added, or defaults
  const selectedVenue = venues.find((v) => v.id === venueId);
  const availableGates = useMemo(() => {
    const map = new Map<string, any>();
    // 1. Registered gates from props
    (registeredGates || []).forEach((g) => {
      if (g?.name) map.set(g.name.trim().toLowerCase(), g);
    });
    // 2. Gates from initialData
    (initialData?.gates || []).forEach((g) => {
      if (g?.name) {
        const key = g.name.trim().toLowerCase();
        if (!map.has(key)) map.set(key, g);
      }
    });
    // 3. Gates currently configured in state
    (gates || []).forEach((g) => {
      if (g?.name) {
        const key = g.name.trim().toLowerCase();
        if (!map.has(key)) map.set(key, g);
      }
    });
    // 4. Custom gates added in modal
    (customGates || []).forEach((g) => {
      if (g?.name) {
        const key = g.name.trim().toLowerCase();
        map.set(key, g);
      }
    });
    return Array.from(map.values());
  }, [registeredGates, initialData?.gates, gates, customGates]);

  // Presets for Event Banner (Concerts, Festivals, Exhibitions)
  const BANNER_PRESETS = [
    { name: 'Konser Musik Arena', url: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&auto=format&fit=crop&q=80' },
    { name: 'Festival Panggung Megah', url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=1200&auto=format&fit=crop&q=80' },
    { name: 'Jazz & Akustik Malam', url: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1200&auto=format&fit=crop&q=80' },
    { name: 'Pameran & Exhibition Hall', url: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80' },
  ];

  // Presets and colors for Seating Blueprint (3:4) & Legend
  const BLUEPRINT_PRESETS = [
    {
      name: 'Stadium / Arena Konser (3:4)',
      url: '/layouts/seating_blueprint_3_4.jpg',
      desc: 'Stage di atas, VIP center, tribun kiri & kanan',
    },
    {
      name: 'Grand Concert Hall (3:4)',
      url: 'https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?w=900&auto=format&fit=crop&q=80',
      desc: 'Auditorium panggung megah dengan alokasi kursi bertingkat',
    },
    {
      name: 'Festival Open Space (3:4)',
      url: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=900&auto=format&fit=crop&q=80',
      desc: 'Panggung outdoor dengan front pit dan area festival luas',
    },
  ];

  const CATEGORY_COLORS = [
    { bg: 'bg-rose-500', text: 'text-rose-500', border: 'border-rose-500' },
    { bg: 'bg-amber-500', text: 'text-amber-500', border: 'border-amber-500' },
    { bg: 'bg-emerald-500', text: 'text-emerald-500', border: 'border-emerald-500' },
    { bg: 'bg-blue-500', text: 'text-blue-500', border: 'border-blue-500' },
    { bg: 'bg-purple-500', text: 'text-purple-500', border: 'border-purple-500' },
    { bg: 'bg-cyan-500', text: 'text-cyan-500', border: 'border-cyan-500' },
  ];

  // Accurate Capacity Calculation: Separate Kursi Duduk vs Festival Berdiri & Venue Pax Sync
  const totalSeatedCapacity = ticketCategories
    .filter((tc) => tc.posture === 'DUDUK')
    .reduce((acc, tc) => acc + (Number(tc.capacity) || 0), 0);

  const totalStandingCapacity = ticketCategories
    .filter((tc) => tc.posture === 'BERDIRI')
    .reduce((acc, tc) => acc + (Number(tc.capacity) || 0), 0);

  const totalTicketSeats = totalSeatedCapacity; // Hanya tiket DUDUK yang dihitung kursi fisik
  const totalAllocatedTickets = ticketCategories.reduce(
    (acc, tc) => acc + (Number(tc.capacity) || 0),
    0
  );
  const venueCapacity = selectedVenue?.capacity || 0;
  const isCapacityExceeded = venueCapacity > 0 && totalAllocatedTickets > venueCapacity;
  const remainingPaxQuota = venueCapacity > 0 ? venueCapacity - totalAllocatedTickets : 0;

  // Sync compliance requirements when scale or category changes
  const activeRequirements: ComplianceRequirement[] =
    COMPLIANCE_RULES[category]?.[scale] || [];

  // Handlers for Compliance Uploads (URL, File, Image)
  const handleComplianceUrlChange = (reqId: string, url: string) => {
    setComplianceUploads((prev) => ({
      ...prev,
      [reqId]: {
        type: 'URL',
        value: url,
        previewUrl: url,
        uploadedAt: new Date().toISOString(),
      },
    }));
    setComplianceChecklist((prev) => ({
      ...prev,
      [reqId]: !!url.trim(),
    }));
  };

  const handleComplianceFileUpload = (reqId: string, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const isImg = file.type.startsWith('image/');
      setComplianceUploads((prev) => ({
        ...prev,
        [reqId]: {
          type: isImg ? 'IMAGE' : 'FILE',
          value: dataUrl,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          previewUrl: dataUrl,
          uploadedAt: new Date().toISOString(),
        },
      }));
      setComplianceChecklist((prev) => ({
        ...prev,
        [reqId]: true,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveComplianceUpload = (reqId: string) => {
    setComplianceUploads((prev) => {
      const next = { ...prev };
      delete next[reqId];
      return next;
    });
    setComplianceChecklist((prev) => ({
      ...prev,
      [reqId]: false,
    }));
  };

  const handleBannerFileUpload = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setBannerUrl(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Venue Operating Hours Validation
  const venueOpening = selectedVenue?.openingTime || '08:00';
  const venueClosing = selectedVenue?.closingTime || '23:00';

  let venueTimeWarning = '';
  if (selectedVenue && startTime && endTime) {
    if (startTime < venueOpening) {
      venueTimeWarning = `Jam mulai acara (${startTime} WIB) lebih awal dari jam sewa venue (${venueOpening} WIB).`;
    } else if (endTime > venueClosing) {
      venueTimeWarning = `Jam selesai acara (${endTime} WIB) melebihi batas jam sewa/tutup venue (${venueClosing} WIB).`;
    }
  }

  // Mandatory Publication Audit
  const unmetPublicationRequirements: string[] = [];
  if (!title.trim()) unmetPublicationRequirements.push('Judul / Nama Acara masih kosong');
  if (!description.trim()) unmetPublicationRequirements.push('Deskripsi Acara masih kosong');
  if (!bannerUrl.trim()) unmetPublicationRequirements.push('Banner / Poster Acara wajib diunggah (URL atau File)');
  if (!venueId) unmetPublicationRequirements.push('Master Venue Acara belum dipilih');
  if (venueTimeWarning) unmetPublicationRequirements.push(venueTimeWarning);
  if (ticketCategories.length === 0) {
    unmetPublicationRequirements.push('Belum ada kategori tiket (wajib minimal 1 kategori tiket)');
  } else {
    if (ticketCategories.some((tc) => !tc.capacity || Number(tc.capacity) <= 0)) {
      unmetPublicationRequirements.push('Setiap kategori tiket wajib memiliki kuota kapasitas lebih dari 0 kursi/pax');
    }
    if (totalAllocatedTickets <= 0) {
      unmetPublicationRequirements.push('Total alokasi kuota tiket acara harus lebih dari 0 pax');
    }
  }
  if (schedules.length === 0) unmetPublicationRequirements.push('Belum ada jadwal rundown acara (wajib minimal 1 sesi rundown)');
  if (gates.length === 0) unmetPublicationRequirements.push('Pintu akses masuk (Gate Scanner) belum didaftarkan (wajib minimal 1 gate)');
  if (isCapacityExceeded) {
    unmetPublicationRequirements.push(`Total alokasi tiket (${totalAllocatedTickets.toLocaleString('id-ID')} pax) melebihi kapasitas venue (${venueCapacity.toLocaleString('id-ID')} pax). Sesuaikan kuota tiket agar tidak melebihi kapasitas venue.`);
  }

  activeRequirements.forEach((r) => {
    if (r.mandatory) {
      const upload = complianceUploads[r.id];
      if (!upload || !upload.value || !upload.value.trim()) {
        unmetPublicationRequirements.push(`Dokumen wajib belum diunggah: ${r.label}`);
      }
    }
  });

  const canPublish = unmetPublicationRequirements.length === 0;

  const handleCreateVenue = async () => {
    if (!newVenueName || !newVenueAddress || !onCreateVenue) return;
    try {
      setIsCreatingVenue(true);
      const createdId = await onCreateVenue({
        name: newVenueName,
        address: newVenueAddress,
        city: newVenueCity,
        capacity: Number(newVenueCapacity),
        openingTime: newVenueOpeningTime,
        closingTime: newVenueClosingTime,
      });
      setVenueId(createdId);
      setShowQuickVenue(false);
      setNewVenueName('');
      setNewVenueAddress('');
    } catch (err: any) {
      alert(err.message || 'Gagal membuat venue baru');
    } finally {
      setIsCreatingVenue(false);
    }
  };

  const handleAddCustomGate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGateName.trim()) {
      alert('Nama Pintu Gate wajib diisi!');
      return;
    }
    const cleanName = newGateName.trim();
    const accessCode = newGateAccessCode.trim()
      ? newGateAccessCode.trim().toUpperCase()
      : `GATE-${cleanName.toUpperCase().replace(/[^A-Z0-9]/g, '-').slice(0, 10)}-${Math.floor(100 + Math.random() * 900)}`;

    const newGateItem = {
      id: `gate-custom-${Date.now()}`,
      name: cleanName,
      location: newGateLocation.trim() || (selectedVenue?.name ? `${selectedVenue.name} - Entrance` : 'Lobby Masuk'),
      accessCode,
      staffName: newGateStaffName.trim() || 'Staff Scanner Gate',
      staffPhone: newGateStaffPhone.trim() || '08123456789',
      scanStartTime: newGateStartTime || startTime || '16:00',
      scanEndTime: newGateEndTime || endTime || '23:00',
    };

    setCustomGates((prev) => [...prev, newGateItem]);
    setGates((prev) => [...prev, newGateItem]);
    setNewGateName('');
    setNewGateLocation('');
    setNewGateAccessCode('');
    setNewGateStaffName('');
    setNewGateStaffPhone('');
    setShowAddCustomGate(false);
  };

  const handleSaveAction = async (actionType: 'DRAFT' | 'DIRECT_PUBLISH' | 'REQUEST_REVIEW' | boolean) => {
    const isPublish = actionType === true || actionType === 'REQUEST_REVIEW';
    const isDirectPublish = actionType === 'DIRECT_PUBLISH';
    const isDraft = actionType === false || actionType === 'DRAFT';

    if (!title.trim()) {
      alert('Judul event wajib diisi!');
      setCurrentStep(2);
      return;
    }
    if (!venueId) {
      alert('Pilih venue untuk event ini!');
      setCurrentStep(2);
      return;
    }
    if (!isDraft && !canPublish) {
      alert(`Event belum dapat dipublikasikan! Masih terdapat ${unmetPublicationRequirements.length} data/berkas wajib yang belum lengkap.`);
      setCurrentStep(7);
      return;
    }

    const fullStartAt = `${startDate}T${startTime}:00Z`;
    const fullEndAt = `${endDate}T${endTime}:00Z`;

    const targetStatus = isDraft
      ? 'DRAFT'
      : isDirectPublish
      ? 'PUBLISHED'
      : 'PENDING_REVIEW';

    const formattedCategories = ticketCategories.map((tc) => {
      let saleStartIso = tc.saleStartAt;
      if (saleStartIso) {
        try {
          saleStartIso = saleStartIso.includes('Z') ? saleStartIso : new Date(saleStartIso).toISOString();
        } catch {
          saleStartIso = undefined;
        }
      }
      let saleEndIso = tc.saleEndAt;
      if (saleEndIso) {
        try {
          saleEndIso = saleEndIso.includes('Z') ? saleEndIso : new Date(saleEndIso).toISOString();
        } catch {
          saleEndIso = undefined;
        }
      }
      return {
        ...tc,
        saleStartAt: saleStartIso || undefined,
        saleEndAt: saleEndIso || undefined,
      };
    });

    const payload: EventStudioData = {
      id: currentEventId || initialData?.id,
      title,
      description,
      bannerUrl,
      scale,
      category,
      complianceChecklist,
      complianceUploads,
      venueId,
      barcodeType,
      startAt: fullStartAt,
      endAt: fullEndAt,
      status: targetStatus,
      ticketCategories: formattedCategories,
      seatRows,
      seatCols,
      seatLayoutUrl,
      schedules,
      gates,
      vendors,
    };

    try {
      setIsSubmitting(true);
      await onSave(payload, isPublish);
      // Remove draft if saved/published successfully
      localStorage.removeItem(draftKey);
      if (currentEventId || initialData?.id) {
        localStorage.removeItem(`ramaikan_event_studio_draft_${currentEventId || initialData?.id}`);
      }
      localStorage.removeItem('ramaikan_event_studio_draft');
      setHasSavedDraft(false);
      setLastSavedTime(null);
      if (isPublish) {
        alert(`🚀 Berhasil! Event "${title}" telah diajukan ke Superadmin untuk direview. Status event kini MENUNGGU REVIEW.`);
      } else if (isDirectPublish) {
        alert(`⚡ Berhasil! Event "${title}" telah DITERBITKAN langsung ke publik dengan status Belum Terverifikasi.`);
      } else {
        alert(`💾 Berhasil! Draft event "${title}" telah disimpan ke daftar event Anda dengan status DRAFT.`);
      }
      onClose();
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal menyimpan event';
      alert(msg);
    } finally {
      setIsSubmitting(false);
      setShowPublishConfirm(false);
    }
  };

  if (!isOpen) return null;

  const currentReqCheckedCount = activeRequirements.filter((r) => complianceChecklist[r.id]).length;
  const isAllComplianceMet = currentReqCheckedCount === activeRequirements.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4 backdrop-blur-md animate-fadeIn">
      <div className="relative flex flex-col w-full max-w-6xl h-[92vh] bg-[#fcf9f5] dark:bg-[#140a0c] rounded-3xl border border-[#e8d5c4] dark:border-[#381015] shadow-2xl overflow-hidden">
        {/* Studio Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#ebdcc4] dark:border-[#2a0e13] bg-white/80 dark:bg-[#1a0a0d]/80 backdrop-blur-md">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-red-600 to-amber-600 text-white shadow-md shadow-red-500/20">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                  {initialData?.id ? 'Studio Pengaturan Event (Mode Draft / Edit)' : 'Event Creation Studio'}
                </h2>
                <span className="rounded-full bg-amber-500/20 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-black uppercase text-amber-900 dark:text-amber-300">
                  {scale === 'LARGE' ? '🏟️ Skala Besar' : '☕ Skala Kecil'}
                </span>
                <span className="rounded-full bg-red-500/15 border border-red-500/25 px-2.5 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-400">
                  {EVENT_CATEGORIES.find((c) => c.id === category)?.name}
                </span>
              </div>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Penyusunan menyeluruh: Regulasi & Legalitas, Venue, Tiket & Kursi 3:4, Rundown, Gate, dan Vendor.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            {hasSavedDraft && (
              <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-700 dark:text-emerald-400 font-bold">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>💾 Draft Tersimpan {lastSavedTime ? `(${lastSavedTime} WIB)` : 'Otomatis'}</span>
              </div>
            )}
            {hasSavedDraft && !initialData && (
              <button
                type="button"
                onClick={handleClearDraft}
                className="hidden sm:block text-[11px] font-bold text-neutral-500 hover:text-red-600 px-2.5 py-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 transition border border-transparent hover:border-red-200 dark:hover:border-red-900"
                title="Hapus draft dan mulai form baru"
              >
                Mulai Baru
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-2 text-[#7a5c48] hover:bg-neutral-200 dark:hover:bg-[#200c10] transition"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Step Wizard Bar */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-[#ebdcc4]/60 dark:border-[#2a0e13] bg-[#fffbf7] dark:bg-[#180b0e] overflow-x-auto gap-2">
          {STEPS.map((step) => {
            const Icon = step.icon;
            const isActive = currentStep === step.id;
            const isCompleted = currentStep > step.id;

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStep(step.id)}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl transition shrink-0 text-left ${isActive
                    ? 'bg-gradient-to-r from-red-600/15 to-amber-500/15 border border-red-500/30 text-red-700 dark:text-red-400 font-black shadow-xs'
                    : isCompleted
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold'
                      : 'text-neutral-500 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-900/50'
                  }`}
              >
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-xl text-xs font-black ${isActive
                      ? 'bg-red-600 text-white shadow-xs'
                      : isCompleted
                        ? 'bg-emerald-600 text-white'
                        : 'bg-neutral-200 dark:bg-[#200c10] text-neutral-600 dark:text-neutral-400'
                    }`}
                >
                  {isCompleted ? <Check className="h-4 w-4" /> : step.id}
                </div>
                <div className="hidden md:block">
                  <p className="text-xs leading-none font-bold flex items-center gap-1">
                    <Icon className="h-3 w-3" />
                    <span>{step.title}</span>
                  </p>
                  <p className="text-[10px] opacity-75 mt-0.5">{step.desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Studio Content Area (Scrollable) */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* STEP 1: SKALA & REGULASI LEGALITAS */}
          {currentStep === 1 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-3">
                <Info className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">Standarisasi & Kepatuhan Hukum Penyelenggaraan Event</h4>
                  <p className="mt-1 leading-relaxed">
                    Pilih skala acara dan kategori yang sesuai dengan ketentuan pemerintah daerah, kepolisian, dan dinas pariwisata. Pastikan semua checklist kepatuhan terpenuhi agar event Anda aman dan terhindar dari sanksi penutupan paksa.
                  </p>
                </div>
              </div>

              {/* Skala Event Selection */}
              <div>
                <label className="block text-xs font-black text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider mb-2">
                  1. Pilih Skala Penyelenggaraan Event
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {EVENT_SCALES.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setScale(s.id)}
                      className={`relative flex items-start gap-4 p-5 rounded-2xl border-2 transition cursor-pointer ${scale === s.id
                          ? 'border-red-600 bg-red-500/10 dark:bg-red-950/40 shadow-md ring-2 ring-red-500/20'
                          : 'border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1c0c0f] hover:border-red-300'
                        }`}
                    >
                      <div className="text-3xl">{s.icon}</div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                            {s.title}
                          </h4>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-[#200c10] text-neutral-700 dark:text-neutral-300">
                            {s.badge}
                          </span>
                        </div>
                        <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-1">
                          {s.description}
                        </p>
                      </div>
                      {scale === s.id && (
                        <CheckCircle2 className="h-5 w-5 text-red-600 shrink-0" />
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Kategori Event Selection */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-black text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider">
                    2. Pilih Kategori Industri Event
                  </label>
                  {allowedCategoriesEntitlement && allowedCategoriesEntitlement.length > 0 && (
                    <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 rounded-full border border-amber-200 dark:border-amber-900/50">
                      Paket mengizinkan {allowedCategoriesEntitlement.length} dari {EVENT_CATEGORIES.length} kategori
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {EVENT_CATEGORIES.map((c) => {
                    const isAllowed = !allowedCategoriesEntitlement || allowedCategoriesEntitlement.length === 0 || allowedCategoriesEntitlement.includes(c.id);
                    const isSelected = category === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        disabled={!isAllowed}
                        onClick={() => {
                          if (isAllowed) setCategory(c.id);
                        }}
                        title={!isAllowed ? 'Kategori ini tidak dapat diakses sesuai batasan paket akun Anda oleh Admin.' : c.name}
                        className={`relative flex flex-col items-center p-4 rounded-2xl border-2 text-center transition ${
                          !isAllowed
                            ? 'opacity-40 cursor-not-allowed bg-slate-100/70 dark:bg-[#150a0d] border-dashed border-slate-300 dark:border-slate-800 text-slate-400'
                            : isSelected
                            ? 'border-red-600 bg-red-500/10 dark:bg-red-950/40 shadow-md cursor-pointer'
                            : 'border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1c0c0f] hover:border-red-300 cursor-pointer'
                        }`}
                      >
                        {!isAllowed && (
                          <div className="absolute top-2 right-2 flex items-center justify-center rounded-full bg-slate-200 dark:bg-zinc-800 p-1 text-slate-500 dark:text-zinc-400" title="Terkunci oleh Admin">
                            <Lock className="h-3 w-3" />
                          </div>
                        )}
                        <span className="text-3xl mb-1.5">{c.icon}</span>
                        <span className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb] line-clamp-1">
                          {c.name}
                        </span>
                        <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] mt-1 line-clamp-2">
                          {c.description}
                        </span>
                        {!isAllowed && (
                          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-slate-200/80 dark:bg-zinc-800/80 px-2 py-0.5 text-[9px] font-black text-slate-600 dark:text-zinc-300 uppercase">
                            🔒 Terkunci
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Checklist Legalitas & Regulasi - Universal Uploader (URL, File, Image) with 3:4 Preview */}
              <div className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#ebdcc4]/50 dark:border-[#381015] pb-3">
                  <div>
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                      <FileCheck className="h-4 w-4 text-red-600" />
                      Upload Dokumen Wajib & Regulasi ({EVENT_CATEGORIES.find((c) => c.id === category)?.name} - {scale === 'LARGE' ? 'Skala Besar' : 'Skala Kecil'})
                    </h4>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      Wajib mengunggah berkas untuk setiap regulasi: Tautan URL, File Berkas (PDF/DOCX), atau Foto/Gambar Bukti (Minimal Rasio 3:4).
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-black px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                      {currentReqCheckedCount} / {activeRequirements.length} Terpenuhi
                    </span>
                  </div>
                </div>

                <div className="grid gap-4">
                  {activeRequirements.map((req) => {
                    const upload = complianceUploads[req.id];
                    const activeTab = activeUploadTabs[req.id] || upload?.type || 'FILE';
                    const hasUploaded = !!(upload && upload.value && upload.value.trim());

                    return (
                      <div
                        key={req.id}
                        className={`p-4 rounded-2xl border transition ${hasUploaded
                            ? 'border-emerald-500/40 bg-emerald-50/40 dark:bg-emerald-950/20'
                            : 'border-red-300/80 dark:border-red-900/50 bg-red-50/30 dark:bg-red-950/10'
                          }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb]">
                                {req.label}
                              </span>
                              {req.mandatory && (
                                <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30">
                                  Wajib Diunggah
                                </span>
                              )}
                              {hasUploaded ? (
                                <span className="text-[10px] font-black flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                  <Check className="h-3.5 w-3.5" /> Terverifikasi ({upload?.type})
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-red-600 flex items-center gap-1">
                                  <AlertTriangle className="h-3.5 w-3.5" /> Belum Diunggah
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                              {req.description}
                            </p>

                            {/* 3 Upload Modes Switcher Tabs: URL, FILE, IMAGE */}
                            <div className="flex items-center gap-2 pt-1 flex-wrap">
                              <span className="text-[10px] font-bold text-neutral-500">Pilih Tipe Upload:</span>
                              <div className="inline-flex rounded-xl p-0.5 bg-neutral-200/80 dark:bg-[#200c10] text-xs">
                                <button
                                  type="button"
                                  onClick={() => setActiveUploadTabs((prev) => ({ ...prev, [req.id]: 'FILE' }))}
                                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${activeTab === 'FILE'
                                      ? 'bg-white dark:bg-[#1a0a0d] text-neutral-900 dark:text-white shadow-xs'
                                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
                                    }`}
                                >
                                  <FileText className="h-3.5 w-3.5" /> File Dokumen
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveUploadTabs((prev) => ({ ...prev, [req.id]: 'IMAGE' }))}
                                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${activeTab === 'IMAGE'
                                      ? 'bg-white dark:bg-[#1a0a0d] text-neutral-900 dark:text-white shadow-xs'
                                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
                                    }`}
                                >
                                  <ImageIcon className="h-3.5 w-3.5" /> Foto / Gambar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveUploadTabs((prev) => ({ ...prev, [req.id]: 'URL' }))}
                                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${activeTab === 'URL'
                                      ? 'bg-white dark:bg-[#1a0a0d] text-neutral-900 dark:text-white shadow-xs'
                                      : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900'
                                    }`}
                                >
                                  <LinkIcon className="h-3.5 w-3.5" /> Tautan URL
                                </button>
                              </div>
                            </div>

                            {/* Input Form based on Active Tab */}
                            <div className="pt-1">
                              {activeTab === 'URL' ? (
                                <div className="flex gap-2">
                                  <input
                                    type="url"
                                    value={upload?.type === 'URL' ? upload.value : ''}
                                    onChange={(e) => handleComplianceUrlChange(req.id, e.target.value)}
                                    placeholder="https://drive.google.com/... atau tautan izin resmi"
                                    className="flex-1 rounded-xl border border-neutral-300 dark:border-[#45141b] bg-white dark:bg-[#1a0a0d] p-2 text-xs text-neutral-900 dark:text-white"
                                  />
                                </div>
                              ) : activeTab === 'IMAGE' ? (
                                <div className="flex items-center gap-2">
                                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-red-400 dark:border-red-700 bg-red-500/5 hover:bg-red-500/10 cursor-pointer text-xs font-bold text-red-700 dark:text-red-400">
                                    <Upload className="h-4 w-4" />
                                    <span>Pilih Gambar / Foto Bukti (JPG, PNG, WebP)</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={(e) => e.target.files?.[0] && handleComplianceFileUpload(req.id, e.target.files[0])}
                                    />
                                  </label>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2">
                                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-blue-400 dark:border-blue-700 bg-blue-500/5 hover:bg-blue-500/10 cursor-pointer text-xs font-bold text-blue-700 dark:text-blue-400">
                                    <Upload className="h-4 w-4" />
                                    <span>Pilih Berkas Dokumen (PDF, DOCX, ZIP)</span>
                                    <input
                                      type="file"
                                      accept=".pdf,.doc,.docx,.zip,image/*"
                                      className="hidden"
                                      onChange={(e) => e.target.files?.[0] && handleComplianceFileUpload(req.id, e.target.files[0])}
                                    />
                                  </label>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Visual Preview Box (Mandatory Aspect Ratio 3:4 / 4:3) */}
                          <div className="shrink-0 flex flex-col items-center">
                            <span className="text-[10px] font-bold text-neutral-500 mb-1">
                              Preview Rasio 3:4
                            </span>
                            {hasUploaded ? (
                              <div className="relative aspect-[3/4] w-24 rounded-xl overflow-hidden border-2 border-emerald-500/50 bg-neutral-900 shadow-md flex flex-col items-center justify-between p-1.5 group">
                                {upload?.type === 'IMAGE' || (upload?.type === 'FILE' && upload.previewUrl && upload.fileType?.startsWith('image/')) ? (
                                  <img
                                    src={upload.previewUrl || upload.value}
                                    alt={req.label}
                                    className="absolute inset-0 w-full h-full object-cover"
                                  />
                                ) : upload?.type === 'FILE' ? (
                                  <div className="flex flex-col items-center justify-center h-full w-full text-center p-1">
                                    <FileText className="h-7 w-7 text-blue-400 mb-1" />
                                    <span className="text-[8px] font-bold text-white line-clamp-2 leading-tight">
                                      {upload.fileName || 'Berkas Dokumen'}
                                    </span>
                                    <span className="text-[7px] text-neutral-400 mt-1">
                                      {upload.fileSize ? `${(upload.fileSize / 1024).toFixed(0)} KB` : 'PDF'}
                                    </span>
                                  </div>
                                ) : (
                                  <div className="flex flex-col items-center justify-center h-full w-full text-center p-1">
                                    <LinkIcon className="h-7 w-7 text-amber-400 mb-1" />
                                    <span className="text-[8px] font-mono text-amber-200 line-clamp-3 leading-tight break-all">
                                      {upload?.value}
                                    </span>
                                    <a
                                      href={upload?.value}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[8px] underline text-sky-400 mt-1"
                                    >
                                      Buka URL
                                    </a>
                                  </div>
                                )}
                                <div className="relative z-10 w-full flex items-center justify-between mt-auto bg-black/60 backdrop-blur-xs px-1 py-0.5 rounded text-[8px] text-white">
                                  <span>{upload?.type}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveComplianceUpload(req.id)}
                                    className="text-red-400 hover:text-red-200"
                                    title="Hapus / Ganti Unggahan"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="aspect-[3/4] w-24 rounded-xl border-2 border-dashed border-neutral-300 dark:border-[#45141b] bg-neutral-100/50 dark:bg-[#200c10]/50 flex flex-col items-center justify-center p-2 text-center text-neutral-400">
                                <Upload className="h-5 w-5 mb-1 opacity-50" />
                                <span className="text-[8px] font-bold">Wajib 3:4</span>
                                <span className="text-[7px] opacity-75">Kosong</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: DETAIL ACARA & MASTER VENUE */}
          {currentStep === 2 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Form Acara */}
                <div className="space-y-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5">
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    Informasi Utama Acara
                  </h4>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Judul Event *
                    </label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Contoh: Symphony of Nusantara Festival 2026"
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Deskripsi Acara
                    </label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Rincian lengkap konsep panggung, guest star, dan pengalaman pengunjung..."
                      className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Banner / Poster Event *
                      </label>
                      <div className="flex items-center gap-1 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setBannerUploadType('URL')}
                          className={`px-2 py-0.5 rounded-md font-bold transition ${bannerUploadType === 'URL' ? 'bg-red-600 text-white' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'}`}
                        >
                          Tautan URL
                        </button>
                        <button
                          type="button"
                          onClick={() => setBannerUploadType('FILE')}
                          className={`px-2 py-0.5 rounded-md font-bold transition ${bannerUploadType === 'FILE' ? 'bg-red-600 text-white' : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white'}`}
                        >
                          Upload File
                        </button>
                      </div>
                    </div>
                    {bannerUploadType === 'URL' ? (
                      <input
                        type="text"
                        value={bannerUrl}
                        onChange={(e) => setBannerUrl(e.target.value)}
                        placeholder="https://images.unsplash.com/... atau URL banner resmi"
                        className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    ) : (
                      <label className="flex items-center justify-center gap-2 p-3 rounded-xl border-2 border-dashed border-red-300 dark:border-red-900 bg-red-50/20 hover:bg-red-50/40 cursor-pointer text-xs font-bold text-red-600">
                        <Upload className="h-4 w-4" />
                        <span>Pilih File Banner / Poster Event dari Device (JPG, PNG, WEBP)</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => e.target.files?.[0] && handleBannerFileUpload(e.target.files[0])}
                        />
                      </label>
                    )}

                    {/* Pratinjau Banner Gambar dengan Fallback & Preset Instan */}
                    <div className="mt-2.5 rounded-2xl overflow-hidden border border-[#ebdcc4] dark:border-[#381015] bg-[#fffdf8] dark:bg-[#1a0a0d] p-2.5 space-y-2">
                      <div className="relative h-36 w-full rounded-xl overflow-hidden bg-neutral-900 flex items-center justify-center border border-[#ebdcc4]/50 dark:border-[#381015]">
                        {bannerUrl ? (
                          <img
                            src={bannerUrl}
                            alt="Pratinjau Banner Event"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1200&auto=format&fit=crop&q=80';
                            }}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-neutral-400 space-y-1 p-4 text-center">
                            <ImageIcon className="h-7 w-7 opacity-40 text-amber-500" />
                            <p className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb]">Pratinjau Banner Gambar</p>
                            <p className="text-[10px] text-neutral-500">Tautan URL atau file lokal akan langsung ditampilkan di sini</p>
                          </div>
                        )}
                        {bannerUrl && (
                          <button
                            type="button"
                            onClick={() => setBannerUrl('')}
                            className="absolute top-2 right-2 rounded-full bg-black/70 hover:bg-black p-1 text-white text-xs transition cursor-pointer"
                            title="Hapus Banner"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <div className="absolute bottom-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[9px] font-bold px-2 py-0.5 rounded-md">
                          Rasio 16:9 / 3:4 Preview
                        </div>
                      </div>

                      {/* Tombol Preset Banner Cepat */}
                      <div className="flex items-center gap-1.5 overflow-x-auto text-[10px] pt-1">
                        <span className="font-bold text-[#7a5c48] dark:text-[#decbaa] shrink-0">Contoh Poster Siap Pakai:</span>
                        {BANNER_PRESETS.map((bp) => (
                          <button
                            key={bp.name}
                            type="button"
                            onClick={() => setBannerUrl(bp.url)}
                            className="px-2.5 py-1 rounded-lg border border-[#ebdcc4] bg-white dark:border-[#45141b] dark:bg-[#200c10] text-[#5a3825] dark:text-[#decbaa] hover:border-red-400 hover:text-red-600 dark:hover:text-amber-400 shrink-0 transition font-medium cursor-pointer"
                          >
                            {bp.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Tanggal & Jam Mulai
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Jam Mulai (WIB)
                      </label>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Tanggal Selesai
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                        Jam Selesai (WIB)
                      </label>
                      <input
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full rounded-xl border border-[#ebdcc4] p-2 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Kolom 2: Master Lokasi & Venue Acara */}
                <div className="space-y-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-red-600" />
                      Lokasi & Master Venue Acara
                    </h4>
                    <button
                      type="button"
                      onClick={() => setShowQuickVenue(!showQuickVenue)}
                      className="text-xs font-bold text-red-600 hover:text-red-700 underline cursor-pointer"
                    >
                      {showQuickVenue ? '← Pilih dari Daftar Master Venue' : 'Tambah Venue Cepat (Langsung Disini)'}
                    </button>
                  </div>

                    {/* Warning Box for Venue Operating Hours if violated */}
                    {venueTimeWarning && (
                      <div className="p-3.5 rounded-xl border border-red-500/40 bg-red-500/10 text-red-800 dark:text-red-300 text-xs flex items-start gap-2.5 animate-fadeIn">
                        <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 mt-0.5" />
                        <div className="space-y-0.5">
                          <span className="font-bold">Peringatan Batas Jam Sewa Venue:</span>
                          <p>{venueTimeWarning}</p>
                          <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                            Batas sewa master venue: <strong>{venueOpening} s/d {venueClosing} WIB</strong>. Publikasi akan diblokir jika jam acara melebihi batas ini.
                          </p>
                        </div>
                      </div>
                    )}

                    {!showQuickVenue ? (
                      <div className="space-y-3">
                        <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                          Pilih dari Master Venue Terdaftar
                        </label>

                      <div className="grid gap-2.5 max-h-72 overflow-y-auto pr-1">
                        {venues.map((v) => {
                          const isSelected = venueId === v.id;
                          return (
                            <div
                              key={v.id}
                              onClick={() => setVenueId(v.id)}
                              className={`p-3.5 rounded-xl border transition cursor-pointer flex items-center justify-between ${isSelected
                                  ? 'border-red-600 bg-red-500/10 dark:bg-red-950/40 shadow-xs ring-1 ring-red-500/30'
                                  : 'border-[#ebdcc4] dark:border-[#381015] hover:border-amber-400 bg-[#fffdfa] dark:bg-[#1c0c0f]'
                                }`}
                            >
                              <div>
                                <div className="flex items-center gap-2">
                                  <h5 className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb]">
                                    {v.name}
                                  </h5>
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-[#200c10] text-neutral-700 dark:text-neutral-300">
                                    Kapasitas: {v.capacity.toLocaleString('id-ID')} pax
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                                  {v.address}, {v.city || 'Indonesia'}
                                </p>
                                <p className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 mt-1 flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-neutral-400" />
                                  Jam Sewa Operasional: <span className="font-bold text-neutral-700 dark:text-neutral-200">{v.openingTime || '08:00'} - {v.closingTime || '23:00'} WIB</span>
                                </p>
                              </div>
                              {isSelected && <CheckCircle2 className="h-4 w-4 text-red-600 shrink-0" />}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* Inline Quick Venue Form */
                    <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-xs">
                      <h5 className="font-bold text-red-700 dark:text-red-400">
                        Tambah Master Venue Baru (Langsung Disini)
                      </h5>
                      <div className="space-y-1">
                        <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Gedung / Venue</label>
                        <input
                          type="text"
                          value={newVenueName}
                          onChange={(e) => setNewVenueName(e.target.value)}
                          placeholder="Contoh: Gelora Bung Karno Stadium"
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Alamat Lengkap</label>
                        <input
                          type="text"
                          value={newVenueAddress}
                          onChange={(e) => setNewVenueAddress(e.target.value)}
                          placeholder="Jl. Pintu Satu Senayan, Gelora, Jakarta Pusat"
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Kota</label>
                          <input
                            type="text"
                            value={newVenueCity}
                            onChange={(e) => setNewVenueCity(e.target.value)}
                            className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Kapasitas (Orang)</label>
                          <div className="flex items-center">
                            <button
                              type="button"
                              onClick={() => setNewVenueCapacity((prev) => Math.max(50, prev - 50))}
                              className="px-2.5 py-2 rounded-l-lg border border-r-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                            >
                              -50
                            </button>
                            <input
                              type="number"
                              value={newVenueCapacity === 0 ? '' : newVenueCapacity}
                              onChange={(e) => setNewVenueCapacity(e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0))}
                              placeholder="0"
                              className="w-full text-center border-y border-[#ebdcc4] p-2 text-xs font-bold dark:border-[#45141b] dark:bg-[#200c10] dark:text-white [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                            />
                            <button
                              type="button"
                              onClick={() => setNewVenueCapacity((prev) => prev + 50)}
                              className="px-2.5 py-2 rounded-r-lg border border-l-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                            >
                              +50
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Mulai Sewa</label>
                          <input
                            type="time"
                            value={newVenueOpeningTime}
                            onChange={(e) => setNewVenueOpeningTime(e.target.value)}
                            className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="font-bold text-[#5a3825] dark:text-[#decbaa]">Jam Selesai Sewa</label>
                          <input
                            type="time"
                            value={newVenueClosingTime}
                            onChange={(e) => setNewVenueClosingTime(e.target.value)}
                            className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setShowQuickVenue(false)}
                          className="px-3 py-1.5 rounded-lg border border-neutral-300 text-neutral-600 dark:text-neutral-400 font-bold"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleCreateVenue}
                          disabled={isCreatingVenue || !newVenueName || !newVenueAddress}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-bold hover:bg-red-700 disabled:opacity-50"
                        >
                          {isCreatingVenue ? 'Menyimpan...' : 'Simpan & Pilih Venue'}
                        </button>
                      </div>
                    </div>
                  )}

                  {selectedVenue && (
                    <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs">
                      <p className="font-bold text-amber-900 dark:text-amber-300">
                        Venue Aktif Terpilih: {selectedVenue.name}
                      </p>
                      <p className="text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                        {selectedVenue.address} · Kapasitas: {selectedVenue.capacity.toLocaleString('id-ID')} pax
                      </p>
                      <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1 font-semibold">
                        ⏰ Jam Operasional Sewa: {venueOpening} - {venueClosing} WIB
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: TIKET & KURSI (RASIO 3:4 & PEMBEDAAN SESI TAMPIL VS SESI WAR TIKET) */}
          {currentStep === 3 && (
            <div className="space-y-6 animate-fadeIn">
              {/* Header Banner: Pembedaan Sesi Tampil vs Sesi War Tiket */}
              <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-red-500/10 to-amber-500/15 border border-amber-500/30 p-4 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Ticket className="h-5 w-5 text-red-600" />
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                      Pengaturan Tiket: Pembedaan Sesi Tampil Panggung vs Sesi War Tiket
                    </h4>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nowLocal = toDatetimeLocal(new Date().toISOString());
                        setTicketCategories([
                          ...ticketCategories,
                          {
                            name: `Kategori Baru ${ticketCategories.length + 1}`,
                            section: 'Tribun Reguler',
                            posture: 'DUDUK',
                            price: 350000,
                            capacity: 100,
                            perks: 'Akses masuk reguler',
                            isRefundable: false,
                            whatsIncluded: 'Akses masuk venue konser, gelang festival regular',
                            saleStartAt: nowLocal,
                            saleEndAt: startDate ? `${startDate}T${startTime || '18:00'}` : '',
                          },
                        ]);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold shadow-sm transition-all bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                      title="Tambah kategori tiket baru"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah Kategori Tiket</span>
                    </button>
                  </div>
                </div>

                {/* Sinkronisasi Kapasitas Tiket vs Pax Venue */}
                <div className={`p-4 rounded-2xl border transition-all ${
                  isCapacityExceeded 
                    ? 'bg-red-500/15 border-red-500/50 text-red-900 dark:text-red-200' 
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                }`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-black text-xs flex items-center gap-1.5">
                        {isCapacityExceeded ? <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" /> : <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                        <span>Sinkronisasi Kapasitas: Total Tiket ({totalAllocatedTickets.toLocaleString('id-ID')} tiket) vs Venue {selectedVenue ? `"${selectedVenue.name}"` : ''} ({venueCapacity.toLocaleString('id-ID')} pax)</span>
                      </p>
                      <p className="text-[11px] mt-0.5 opacity-90">
                        {isCapacityExceeded 
                          ? `⚠️ Total kuota tiket dari seluruh kategori melebihi kapasitas venue sebanyak ${Math.abs(remainingPaxQuota).toLocaleString('id-ID')} tiket! Kurangi kuota tiket agar tidak melebihi ${venueCapacity.toLocaleString('id-ID')} pax.`
                          : `✓ Kuota tiket sinkron dengan kapasitas venue. Sisa kuota belum dialokasikan: ${remainingPaxQuota.toLocaleString('id-ID')} pax.`
                        }
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-black font-mono ${
                        isCapacityExceeded ? 'bg-red-600 text-white animate-pulse' : 'bg-emerald-600 text-white'
                      }`}>
                        {totalAllocatedTickets.toLocaleString('id-ID')} / {venueCapacity.toLocaleString('id-ID')} Pax
                      </span>
                    </div>
                  </div>
                  {venueCapacity > 0 && (
                    <div className="mt-2.5 h-2 w-full rounded-full bg-neutral-200 dark:bg-[#200c10] overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-300 ${
                          isCapacityExceeded ? 'bg-red-600' : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.round((totalAllocatedTickets / venueCapacity) * 100))}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] pt-1 border-t border-amber-500/20">
                  <div className="p-2 rounded-xl bg-white/70 dark:bg-[#200c10]/70 border border-amber-500/20">
                    <p className="font-bold text-amber-900 dark:text-amber-300">
                      🎭 Sesi Tampil Acara (Panggung):
                    </p>
                    <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                      {startDate ? `${startDate} (${startTime} WIB) s/d ${endDate} (${endTime} WIB)` : 'Belum diatur pada Langkah 2'}. Waktu artis tampil, terikat batas sewa venue ({venueOpening} - {venueClosing} WIB).
                    </p>
                  </div>
                  <div className="p-2 rounded-xl bg-white/70 dark:bg-[#200c10]/70 border border-amber-500/20">
                    <p className="font-bold text-red-900 dark:text-red-300">
                      ⚡ Sesi War Tiket (Penjualan Publik):
                    </p>
                    <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">
                      Masa di mana calon penonton dapat berebut checkout tiket online. Bisa dimulai berminggu-minggu sebelum sesi tampil.
                    </p>
                  </div>
                </div>
              </div>

              {/* Konfigurasi Tipe Barcode Tiket Acara */}
              <div className="rounded-2xl bg-white dark:bg-[#140608] border border-stone-200/80 dark:border-white/10 p-5 shadow-sm space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-orange-100 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400">
                      <QrCode className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-stone-900 dark:text-white flex items-center gap-2">
                        <span>Teknologi Barcode / QR Tiket Acara</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                          Fitur Subscription
                        </span>
                      </h4>
                      <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5">
                        Tentukan jenis barcode tiket yang akan diterbitkan untuk penonton acara ini sesuai paket langganan Anda.
                      </p>
                    </div>
                  </div>
                  {allowedBarcodeEntitlement !== 'ALL' && (
                    <div className="text-[11px] font-semibold px-2.5 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/40">
                      Izin Paket: {allowedBarcodeEntitlement === 'STATIC' ? 'Hanya Barcode Statis' : 'Hanya Barcode Dinamis (30s)'}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  {/* Opsi 1: Dynamic 30s */}
                  <label className={`relative flex flex-col p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                    barcodeType === 'DYNAMIC' 
                      ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-sm' 
                      : 'border-stone-200 dark:border-white/10 hover:border-stone-300 bg-stone-50/50 dark:bg-white/5'
                  } ${allowedBarcodeEntitlement === 'STATIC' ? 'opacity-50 cursor-not-allowed pointer-events-none bg-stone-100 dark:bg-stone-900/50' : ''}`}>
                    <div className="flex items-start justify-between">
                      <input
                        type="radio"
                        name="eventBarcodeType"
                        value="DYNAMIC"
                        disabled={allowedBarcodeEntitlement === 'STATIC'}
                        checked={barcodeType === 'DYNAMIC'}
                        onChange={() => setBarcodeType('DYNAMIC')}
                        className="sr-only"
                      />
                      <span className="p-1.5 rounded-lg bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300 font-bold text-xs flex items-center gap-1">
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Dinamis 30s</span>
                      </span>
                      {allowedBarcodeEntitlement === 'STATIC' ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100 dark:bg-amber-950/80 dark:text-amber-300 px-2 py-0.5 rounded-full">
                          <Lock className="h-3 w-3" /> Dikunci Admin
                        </span>
                      ) : (
                        barcodeType === 'DYNAMIC' && <CheckCircle2 className="h-4 w-4 text-orange-600" />
                      )}
                    </div>
                    <p className="font-black text-xs text-stone-900 dark:text-white mt-2">
                      Barcode Dinamis (Auto-refresh 30s)
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-1 leading-snug">
                      QR berganti tiap 30 detik di HP penonton. Anti-screenshot, anti-calo & pemalsuan tiket.
                    </p>
                  </label>

                  {/* Opsi 2: Static */}
                  <label className={`relative flex flex-col p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                    barcodeType === 'STATIC' 
                      ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-sm' 
                      : 'border-stone-200 dark:border-white/10 hover:border-stone-300 bg-stone-50/50 dark:bg-white/5'
                  } ${allowedBarcodeEntitlement === 'DYNAMIC' ? 'opacity-50 cursor-not-allowed pointer-events-none bg-stone-100 dark:bg-stone-900/50' : ''}`}>
                    <div className="flex items-start justify-between">
                      <input
                        type="radio"
                        name="eventBarcodeType"
                        value="STATIC"
                        disabled={allowedBarcodeEntitlement === 'DYNAMIC'}
                        checked={barcodeType === 'STATIC'}
                        onChange={() => setBarcodeType('STATIC')}
                        className="sr-only"
                      />
                      <span className="p-1.5 rounded-lg bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-bold text-xs flex items-center gap-1">
                        <QrCode className="h-3.5 w-3.5" />
                        <span>Biasa (Statis)</span>
                      </span>
                      {allowedBarcodeEntitlement === 'DYNAMIC' ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100 dark:bg-amber-950/80 dark:text-amber-300 px-2 py-0.5 rounded-full">
                          <Lock className="h-3 w-3" /> Dikunci Admin
                        </span>
                      ) : (
                        barcodeType === 'STATIC' && <CheckCircle2 className="h-4 w-4 text-orange-600" />
                      )}
                    </div>
                    <p className="font-black text-xs text-stone-900 dark:text-white mt-2">
                      Barcode Biasa (Statis)
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-1 leading-snug">
                      Kode tiket permanen standar. Cocok untuk tiket cetak fisik atau pameran umum.
                    </p>
                  </label>

                  {/* Opsi 3: Both */}
                  <label className={`relative flex flex-col p-3.5 rounded-2xl border-2 transition-all cursor-pointer ${
                    barcodeType === 'BOTH' 
                      ? 'border-orange-500 bg-orange-50/50 dark:bg-orange-950/20 shadow-sm' 
                      : 'border-stone-200 dark:border-white/10 hover:border-stone-300 bg-stone-50/50 dark:bg-white/5'
                  } ${(allowedBarcodeEntitlement !== 'ALL' && allowedBarcodeEntitlement !== 'BOTH') ? 'opacity-50 cursor-not-allowed pointer-events-none bg-stone-100 dark:bg-stone-900/50' : ''}`}>
                    <div className="flex items-start justify-between">
                      <input
                        type="radio"
                        name="eventBarcodeType"
                        value="BOTH"
                        disabled={allowedBarcodeEntitlement !== 'ALL' && allowedBarcodeEntitlement !== 'BOTH'}
                        checked={barcodeType === 'BOTH'}
                        onChange={() => setBarcodeType('BOTH')}
                        className="sr-only"
                      />
                      <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 font-bold text-xs flex items-center gap-1">
                        <Zap className="h-3.5 w-3.5" />
                        <span>Keduanya (Bebas)</span>
                      </span>
                      {(allowedBarcodeEntitlement !== 'ALL' && allowedBarcodeEntitlement !== 'BOTH') ? (
                        <span className="flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100 dark:bg-amber-950/80 dark:text-amber-300 px-2 py-0.5 rounded-full">
                          <Lock className="h-3 w-3" /> Dikunci Admin
                        </span>
                      ) : (
                        barcodeType === 'BOTH' && <CheckCircle2 className="h-4 w-4 text-orange-600" />
                      )}
                    </div>
                    <p className="font-black text-xs text-stone-900 dark:text-white mt-2">
                      Dua-duanya (Fleksibel)
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-1 leading-snug">
                      Penonton bisa memilih QR Dinamis 30s atau Statis. Scanner gate dapat membaca keduanya.
                    </p>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* List of Ticket Categories */}
                <div className="lg:col-span-7 space-y-3">
                  <h4 className="font-bold text-xs text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider flex items-center justify-between">
                    <span>Daftar Kategori Tiket ({ticketCategories.length})</span>
                    {ticketCategories.length === 0 && (
                      <span className="text-[10px] font-bold text-red-600">Wajib minimal 1 kategori tiket</span>
                    )}
                  </h4>

                  {ticketCategories.length === 0 ? (
                    !allowCustomCategories ? (
                      <div className="p-6 rounded-2xl border-2 border-dashed border-amber-300 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 text-center space-y-3">
                        <Lock className="h-8 w-8 text-amber-500 mx-auto" />
                        <div>
                          <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                            Penambahan Kategori Baru Terkunci oleh Admin
                          </p>
                          <p className="text-[11px] text-stone-500 dark:text-slate-400 mt-0.5 max-w-md mx-auto">
                            Paket langganan Anda menggunakan kategori tiket bawaan Organizer. Klik tombol di bawah untuk memuat kategori tiket yang telah disediakan:
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const nowLocal = toDatetimeLocal(new Date().toISOString());
                            setTicketCategories([
                              {
                                name: 'Reguler Festival',
                                section: 'Area Utama',
                                posture: 'BERDIRI',
                                price: 250000,
                                capacity: 200,
                                perks: 'Akses festival umum',
                                isRefundable: false,
                                whatsIncluded: 'Akses masuk venue konser & wristband regular',
                                saleStartAt: nowLocal,
                                saleEndAt: startDate ? `${startDate}T${startTime || '18:00'}` : '',
                              },
                              {
                                name: 'VIP Seated',
                                section: 'Tribun VIP',
                                posture: 'DUDUK',
                                price: 750000,
                                capacity: 50,
                                perks: 'Kursi bernomor & snack box',
                                isRefundable: true,
                                whatsIncluded: 'Akses masuk VIP & kursi bernomor',
                                saleStartAt: nowLocal,
                                saleEndAt: startDate ? `${startDate}T${startTime || '18:00'}` : '',
                              },
                            ]);
                          }}
                          className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-red-600 hover:brightness-110 text-white text-xs font-bold shadow-md cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4" />
                          <span>Gunakan Kategori Bawaan Organizer</span>
                        </button>
                      </div>
                    ) : (
                      <div className="p-6 rounded-2xl border-2 border-dashed border-neutral-300 dark:border-[#381015] bg-white/60 dark:bg-[#1a0a0d]/60 text-center space-y-3">
                        <Ticket className="h-8 w-8 text-neutral-400 mx-auto" />
                        <div>
                          <p className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb]">
                            Belum ada kategori tiket
                          </p>
                          <p className="text-[11px] text-neutral-500 mt-0.5">
                            Event dimulai tanpa template bawaan. Silakan tambahkan kategori tiket sesuai kebutuhan acara Anda:
                          </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              const nowLocal = toDatetimeLocal(new Date().toISOString());
                              setTicketCategories([
                                ...ticketCategories,
                                {
                                  name: 'VIP Seated',
                                  section: 'VIP Seated (Row 1-5)',
                                  posture: 'DUDUK',
                                  price: 1250000,
                                  capacity: 50,
                                  perks: 'Kursi bernomor, Snack box, Merchandise eksklusif',
                                  isRefundable: true,
                                  whatsIncluded: 'Jalur Fast-Track VIP, Kursi Bernomor, Exclusive Merch & Snack Box',
                                  saleStartAt: nowLocal,
                                  saleEndAt: startDate ? `${startDate}T${startTime || '18:00'}` : '',
                                },
                              ]);
                            }}
                            className="px-3 py-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-bold text-amber-900 dark:text-amber-300 cursor-pointer"
                          >
                            + Tier VIP (Kursi Duduk · Bisa Refund)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nowLocal = toDatetimeLocal(new Date().toISOString());
                              setTicketCategories([
                                ...ticketCategories,
                                {
                                  name: 'Festival Standing',
                                  section: 'Festival Front Stage',
                                  posture: 'BERDIRI',
                                  price: 450000,
                                  capacity: 100,
                                  perks: 'Standing area dekat panggung utama, wristband',
                                  isRefundable: false,
                                  whatsIncluded: 'Akses Festival Pit dekat panggung utama, wristband resmi festival',
                                  saleStartAt: nowLocal,
                                  saleEndAt: startDate ? `${startDate}T${startTime || '18:00'}` : '',
                                },
                              ]);
                            }}
                            className="px-3 py-1.5 rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 text-xs font-bold text-red-900 dark:text-red-300 cursor-pointer"
                          >
                            + Tier Festival (Berdiri · Non-Refund)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nowLocal = toDatetimeLocal(new Date().toISOString());
                              setTicketCategories([
                                ...ticketCategories,
                                {
                                  name: 'Presale 1 (Hemat 30%)',
                                  section: 'General Admission',
                                  posture: 'BERDIRI',
                                  price: 250000,
                                  capacity: 150,
                                  perks: 'Harga khusus early buyer, kuota terbatas',
                                  isRefundable: false,
                                  whatsIncluded: 'Tiket masuk festival early bird discount',
                                  saleStartAt: nowLocal,
                                  saleEndAt: startDate ? `${startDate}T${startTime || '18:00'}` : '',
                                },
                              ]);
                            }}
                            className="px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-xs font-bold text-emerald-900 dark:text-emerald-300 cursor-pointer"
                          >
                            + Tier Presale (Hemat 30%)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nowLocal = toDatetimeLocal(new Date().toISOString());
                              setTicketCategories([
                                ...ticketCategories,
                                {
                                  name: 'Early Bird',
                                  section: 'General Admission',
                                  posture: 'BERDIRI',
                                  price: 180000,
                                  capacity: 80,
                                  perks: 'Akses festival tier paling awal',
                                  isRefundable: false,
                                  whatsIncluded: 'Tiket masuk festival tier awal',
                                  saleStartAt: nowLocal,
                                  saleEndAt: startDate ? `${startDate}T${startTime || '18:00'}` : '',
                                },
                              ]);
                            }}
                            className="px-3 py-1.5 rounded-xl border border-purple-500/40 bg-purple-500/10 hover:bg-purple-500/20 text-xs font-bold text-purple-900 dark:text-purple-300 cursor-pointer"
                          >
                            + Tier Early Bird
                          </button>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                      {ticketCategories.map((tc, idx) => (
                        <div
                          key={idx}
                          className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-4 space-y-3 shadow-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="flex items-center gap-2 font-black text-xs text-[#2c1710] dark:text-[#fff8eb]">
                              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-red-600 text-white text-[11px]">
                                #{idx + 1}
                              </span>
                              {tc.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => setTicketCategories(ticketCategories.filter((_, i) => i !== idx))}
                              className="text-red-500 hover:text-red-700 p-1 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                              title="Hapus Kategori"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                            <div>
                              <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                                Nama Kategori
                              </label>
                              <input
                                type="text"
                                value={tc.name}
                                onChange={(e) => {
                                  const next = [...ticketCategories];
                                  next[idx].name = e.target.value;
                                  setTicketCategories(next);
                                }}
                                className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                                Section / Zona
                              </label>
                              <input
                                type="text"
                                value={tc.section}
                                onChange={(e) => {
                                  const next = [...ticketCategories];
                                  next[idx].section = e.target.value;
                                  setTicketCategories(next);
                                }}
                                className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                                Postur Penonton
                              </label>
                              <select
                                value={tc.posture}
                                onChange={(e) => {
                                  const next = [...ticketCategories];
                                  next[idx].posture = e.target.value as 'DUDUK' | 'BERDIRI';
                                  setTicketCategories(next);
                                }}
                                className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                              >
                                <option value="DUDUK">Kursi Duduk (Numbered Seat)</option>
                                <option value="BERDIRI">Festival Berdiri (Free Standing)</option>
                              </select>
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                                Harga (Rp)
                              </label>
                              <div className="flex items-center mt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...ticketCategories];
                                    next[idx].price = Math.max(0, (next[idx].price || 0) - 10000);
                                    setTicketCategories(next);
                                  }}
                                  className="px-2.5 py-2 rounded-l-lg border border-r-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                                  title="-10.000"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min="0"
                                  placeholder="0"
                                  value={tc.price === 0 ? '' : tc.price}
                                  onChange={(e) => {
                                    const next = [...ticketCategories];
                                    next[idx].price = e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0);
                                    setTicketCategories(next);
                                  }}
                                  className="w-full text-center border-y border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white text-xs font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...ticketCategories];
                                    next[idx].price = (next[idx].price || 0) + 10000;
                                    setTicketCategories(next);
                                  }}
                                  className="px-2.5 py-2 rounded-r-lg border border-l-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                                  title="+10.000"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                                Kuota Tiket (Pax)
                              </label>
                              <div className="flex items-center mt-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...ticketCategories];
                                    next[idx].capacity = Math.max(1, (next[idx].capacity || 0) - 1);
                                    setTicketCategories(next);
                                  }}
                                  className="px-2.5 py-2 rounded-l-lg border border-r-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                                  title="-1 pax"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min="1"
                                  placeholder="0"
                                  value={tc.capacity === 0 ? '' : tc.capacity}
                                  onChange={(e) => {
                                    const next = [...ticketCategories];
                                    next[idx].capacity = e.target.value === '' ? 0 : Math.max(0, parseInt(e.target.value, 10) || 0);
                                    setTicketCategories(next);
                                  }}
                                  className="w-full text-center border-y border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white text-xs font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = [...ticketCategories];
                                    next[idx].capacity = (next[idx].capacity || 0) + 1;
                                    setTicketCategories(next);
                                  }}
                                  className="px-2.5 py-2 rounded-r-lg border border-l-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                                  title="+1 pax"
                                >
                                  +
                                </button>
                              </div>
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                                Perks / Keuntungan
                              </label>
                              <input
                                type="text"
                                value={tc.perks}
                                onChange={(e) => {
                                  const next = [...ticketCategories];
                                  next[idx].perks = e.target.value;
                                  setTicketCategories(next);
                                }}
                                placeholder="Snack, Wristband, Fast-track"
                                className="w-full rounded-lg border border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                              />
                            </div>
                          </div>

                          {/* What's Included / Fasilitas Tiket (Detail Cetak E-Ticket) */}
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400 flex items-center gap-1">
                              <span>✨ What's Included / Fasilitas Tiket</span>
                              <span className="text-[9px] text-amber-600 dark:text-amber-400 font-semibold">(Dicetak di E-Ticket Penonton)</span>
                            </label>
                            <input
                              type="text"
                              value={tc.whatsIncluded || ''}
                              onChange={(e) => {
                                const next = [...ticketCategories];
                                next[idx].whatsIncluded = e.target.value;
                                setTicketCategories(next);
                              }}
                              placeholder="Contoh: Gelang Festival Wristband, Merchandise Resmi, Akses Jalur Antrean VIP"
                              className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                            />
                          </div>

                          {/* Kebijakan Refund ON / OFF Toggle */}
                          <div className="flex items-center justify-between rounded-xl bg-neutral-50 dark:bg-[#200c10]/60 p-3 border border-neutral-200 dark:border-[#381015]">
                            <div>
                              <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] block">
                                Kebijakan Refund Tiket (ON / OFF)
                              </span>
                              <p className="text-[11px] text-neutral-500 mt-0.5">
                                {tc.isRefundable
                                  ? '🟢 Bisa Refund: Pengunjung dapat mengajukan pengembalian dana.'
                                  : '🔴 Non-Refundable: Tiket tidak dapat direfund setelah dibayar.'}
                              </p>
                            </div>
                            <label className="relative inline-flex items-center cursor-pointer">
                              <input
                                type="checkbox"
                                checked={!!tc.isRefundable}
                                onChange={(e) => {
                                  const next = [...ticketCategories];
                                  next[idx].isRefundable = e.target.checked;
                                  setTicketCategories(next);
                                }}
                                className="sr-only peer"
                              />
                              <div className="w-11 h-6 bg-neutral-300 peer-focus:outline-none rounded-full peer dark:bg-[#381015] peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-neutral-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-neutral-600 peer-checked:bg-emerald-600"></div>
                            </label>
                          </div>

                          {/* Periode War Tiket Input */}
                          <div className="p-3 rounded-xl bg-neutral-50 dark:bg-[#200c10]/60 border border-neutral-200 dark:border-[#381015] space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-black uppercase text-red-600 dark:text-red-400 flex items-center gap-1">
                                <Clock className="h-3 w-3" /> Periode Sesi War Tiket
                              </span>
                              <span className="text-[9px] text-neutral-500">
                                Penjualan dibuka s/d ditutup
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                              <div>
                                <label className="text-[10px] font-bold text-neutral-500">Mulai War Tiket</label>
                                <input
                                  type="datetime-local"
                                  value={toDatetimeLocal(tc.saleStartAt)}
                                  onChange={(e) => {
                                    const next = [...ticketCategories];
                                    next[idx].saleStartAt = e.target.value;
                                    setTicketCategories(next);
                                  }}
                                  className="w-full rounded-lg border border-[#ebdcc4] p-1.5 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] font-bold text-neutral-500">Selesai War Tiket</label>
                                <input
                                  type="datetime-local"
                                  value={toDatetimeLocal(tc.saleEndAt)}
                                  onChange={(e) => {
                                    const next = [...ticketCategories];
                                    next[idx].saleEndAt = e.target.value;
                                    setTicketCategories(next);
                                  }}
                                  className="w-full rounded-lg border border-[#ebdcc4] p-1.5 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                                />
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Seating Layout Blueprint (3:4 Aspect Ratio) & Automated Legend */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-xs text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-amber-600" />
                      <span>Blueprint Denah Kursi (Rasio 3:4)</span>
                    </h4>
                    <span className="text-[10px] font-bold text-red-600 bg-red-100 dark:bg-red-950/60 px-2.5 py-0.5 rounded-full border border-red-200 dark:border-red-900">
                      Aspect Ratio 3:4
                    </span>
                  </div>

                  <div className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-4 space-y-4 shadow-xs">
                    {/* Upload Mode Selector */}
                    <div className="flex items-center gap-1 bg-neutral-100 dark:bg-[#200c10] p-1 rounded-xl border border-neutral-200 dark:border-[#381015]">
                      <button
                        type="button"
                        onClick={() => setBlueprintUploadMode('UPLOAD')}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${blueprintUploadMode === 'UPLOAD'
                            ? 'bg-white dark:bg-[#2e1217] text-[#2c1710] dark:text-white shadow-xs'
                            : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                          }`}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Upload Gambar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlueprintUploadMode('URL')}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${blueprintUploadMode === 'URL'
                            ? 'bg-white dark:bg-[#2e1217] text-[#2c1710] dark:text-white shadow-xs'
                            : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                          }`}
                      >
                        <LinkIcon className="h-3.5 w-3.5" />
                        <span>Tautan URL</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBlueprintUploadMode('PRESET')}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${blueprintUploadMode === 'PRESET'
                            ? 'bg-white dark:bg-[#2e1217] text-[#2c1710] dark:text-white shadow-xs'
                            : 'text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                          }`}
                      >
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                        <span>Template 3:4</span>
                      </button>
                    </div>

                    {/* Mode: Direct Upload */}
                    {blueprintUploadMode === 'UPLOAD' && (
                      <div className="space-y-2 text-xs">
                        <input
                          ref={blueprintFileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleBlueprintFileChange}
                          className="hidden"
                        />
                        <div
                          onClick={() => blueprintFileInputRef.current?.click()}
                          className="border-2 border-dashed border-amber-500/40 hover:border-amber-500 rounded-xl p-4 text-center cursor-pointer bg-amber-50/30 dark:bg-amber-950/10 transition group"
                        >
                          <UploadCloud className="h-7 w-7 text-amber-600 mx-auto group-hover:scale-110 transition" />
                          <p className="font-bold text-[#2c1710] dark:text-[#fff8eb] mt-1 text-xs">
                            {isUploadingBlueprint ? 'Memproses Gambar...' : 'Klik untuk Upload Gambar Denah (Rasio 3:4)'}
                          </p>
                          <p className="text-[10px] text-neutral-500 mt-0.5">
                            Format: PNG, JPG, JPEG, WEBP. Tampilan vertikal berstandar 3:4.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Mode: URL input */}
                    {blueprintUploadMode === 'URL' && (
                      <div className="space-y-1 text-xs">
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                          Tautan URL Gambar Denah Kursi
                        </label>
                        <input
                          type="text"
                          value={seatLayoutUrl}
                          onChange={(e) => setSeatLayoutUrl(e.target.value)}
                          placeholder="https://domain.com/denah_arena_3_4.jpg"
                          className="w-full rounded-lg border border-[#ebdcc4] p-2 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        />
                      </div>
                    )}

                    {/* Mode: Preset Templates */}
                    {blueprintUploadMode === 'PRESET' && (
                      <div className="space-y-2 text-xs">
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                          Pilih Template Denah Rasio 3:4 Siap Pakai
                        </label>
                        <div className="grid grid-cols-1 gap-2">
                          {BLUEPRINT_PRESETS.map((bp, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => setSeatLayoutUrl(bp.url)}
                              className={`p-2.5 rounded-xl border text-left flex items-center justify-between transition ${seatLayoutUrl === bp.url
                                  ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30'
                                  : 'border-[#ebdcc4] dark:border-[#381015] hover:bg-neutral-50 dark:hover:bg-neutral-900'
                                }`}
                            >
                              <div>
                                <p className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{bp.name}</p>
                                <p className="text-[10px] text-neutral-500">{bp.desc}</p>
                              </div>
                              {seatLayoutUrl === bp.url && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500 text-white">
                                  Aktif
                                </span>
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Baris & Kolom Penomoran Kursi */}
                    <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-[#ebdcc4]/50 dark:border-[#381015]">
                      <div>
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                          Estimasi Baris Kursi
                        </label>
                        <div className="flex items-center mt-1">
                          <button
                            type="button"
                            onClick={() => setSeatRows((prev) => Math.max(1, prev - 1))}
                            className="px-2.5 py-2 rounded-l-lg border border-r-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={seatRows === 0 ? '' : seatRows}
                            onChange={(e) => setSeatRows(e.target.value === '' ? 0 : Math.max(1, parseInt(e.target.value, 10) || 0))}
                            placeholder="1"
                            className="w-full text-center border-y border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white text-xs font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            onClick={() => setSeatRows((prev) => prev + 1)}
                            className="px-2.5 py-2 rounded-r-lg border border-l-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold text-neutral-500 dark:text-neutral-400">
                          Estimasi Kolom Kursi
                        </label>
                        <div className="flex items-center mt-1">
                          <button
                            type="button"
                            onClick={() => setSeatCols((prev) => Math.max(1, prev - 1))}
                            className="px-2.5 py-2 rounded-l-lg border border-r-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                          >
                            -
                          </button>
                          <input
                            type="number"
                            min="1"
                            value={seatCols === 0 ? '' : seatCols}
                            onChange={(e) => setSeatCols(e.target.value === '' ? 0 : Math.max(1, parseInt(e.target.value, 10) || 0))}
                            placeholder="1"
                            className="w-full text-center border-y border-[#ebdcc4] p-2 dark:border-[#45141b] dark:bg-[#200c10] dark:text-white text-xs font-bold [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            onClick={() => setSeatCols((prev) => prev + 1)}
                            className="px-2.5 py-2 rounded-r-lg border border-l-0 border-[#ebdcc4] bg-[#f8f1e7] dark:border-[#45141b] dark:bg-[#2a0e14] hover:bg-neutral-200 dark:hover:bg-[#200c10] text-xs font-bold select-none cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Visualizer 3:4 Container */}
                    <div className="relative w-full aspect-[3/4] max-h-[400px] mx-auto rounded-2xl overflow-hidden border-2 border-amber-500/30 bg-neutral-950 flex flex-col justify-between p-3 text-white shadow-inner">
                      {seatLayoutUrl ? (
                        <img
                          src={seatLayoutUrl}
                          alt="Seating Blueprint 3:4"
                          className="absolute inset-0 w-full h-full object-cover opacity-90"
                        />
                      ) : null}

                      <div className="relative z-10 w-full py-1.5 px-3 rounded-xl bg-black/80 backdrop-blur-md text-center border border-white/20 flex items-center justify-between shadow-lg">
                        <span className="font-black text-xs text-amber-400 tracking-widest uppercase">
                          🎤 ARAH PANGGUNG (STAGE)
                        </span>
                        <span className="text-[10px] font-bold bg-amber-500/30 border border-amber-400/40 text-amber-200 px-2 py-0.5 rounded-full">
                          Rasio 3:4
                        </span>
                      </div>

                      {/* Center Zone Info Overlay */}
                      <div className="relative z-10 my-auto text-center space-y-1 bg-black/60 backdrop-blur-sm p-3 rounded-xl border border-white/10 mx-auto max-w-[260px]">
                        <p className="font-bold text-xs text-white">Visual Blueprint Arena</p>
                        <p className="text-[10px] text-neutral-300">
                          {ticketCategories.length > 0
                            ? `${ticketCategories.length} Kategori Tiket Terpetakan`
                            : 'Tambahkan kategori tiket di samping'}
                        </p>
                        <span className="inline-block font-mono text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded-full font-bold">
                          {totalTicketSeats} Kursi/Tiket Total
                        </span>
                      </div>

                      <div className="relative z-10 w-full py-1 px-2 rounded-lg bg-black/80 backdrop-blur-md text-center text-[10px] text-neutral-300 border border-white/10 flex items-center justify-between">
                        <span>📍 Pintu Masuk / FOH Control</span>
                        <span className="font-mono">{seatRows} Baris × {seatCols} Kolom</span>
                      </div>
                    </div>

                    {/* KETERANGAN OTOMATIS SESUAI KATEGORI TIKET */}
                    <div className="pt-2 border-t border-[#ebdcc4] dark:border-[#381015] space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h5 className="font-black text-xs text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-1.5">
                          <FileText className="h-3.5 w-3.5 text-amber-600" />
                          <span>Keterangan & Legenda Denah Otomatis</span>
                        </h5>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                          {totalTicketSeats} Total Kursi
                        </span>
                      </div>
                      <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                        Keterangan di bawah ini otomatis terhubung dari kategori tiket yang Anda buat di sebelah kiri. Pengunjung di web akan melihat denah gambar dan daftar zona tiket ini secara sinkron.
                      </p>

                      {ticketCategories.length === 0 ? (
                        <div className="p-3.5 rounded-xl border border-dashed border-neutral-300 dark:border-[#381015] bg-neutral-50 dark:bg-[#200c10]/40 text-center text-[11px] text-neutral-500">
                          Belum ada kategori tiket. Tambahkan kategori tiket di sebelah kiri untuk melihat pemetaan zona dan kuota kursi otomatis.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1">
                          {ticketCategories.map((tc, idx) => {
                            const color = CATEGORY_COLORS[idx % CATEGORY_COLORS.length];
                            const pct = totalTicketSeats > 0 ? Math.round((tc.capacity / totalTicketSeats) * 100) : 0;
                            return (
                              <div
                                key={idx}
                                className="p-2.5 rounded-xl border border-[#ebdcc4] dark:border-[#381015] bg-neutral-50/80 dark:bg-[#1a0a0d] flex items-center justify-between gap-3 text-xs"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className={`h-3 w-3 rounded-full shrink-0 ${color.bg}`} />
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#2c1710] dark:text-[#fff8eb] truncate">
                                      {tc.name}
                                    </p>
                                    <p className="text-[10px] text-neutral-500 truncate">
                                      {tc.posture === 'DUDUK' ? '💺 Duduk Bernomor' : '🧍 Festival Berdiri'} ·{' '}
                                      <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                                        {tc.whatsIncluded || tc.perks || 'Akses Acara'}
                                      </span>
                                    </p>
                                  </div>
                                </div>

                                <div className="text-right shrink-0">
                                  <p className="font-black text-amber-700 dark:text-amber-400">
                                    {tc.capacity} Kursi ({pct}%)
                                  </p>
                                  <p className="text-[10px] font-bold text-neutral-600 dark:text-neutral-400">
                                    Rp {Number(tc.price).toLocaleString('id-ID')}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: RUNDOWN ACARA & SESI */}
          {currentStep === 4 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-blue-500/10 border border-blue-500/25 p-4 text-xs flex items-center justify-between">
                <div>
                  <h4 className="font-black text-sm text-blue-900 dark:text-blue-300">
                    Susunan Rundown Acara & Sesi Penonton
                  </h4>
                  <p className="text-neutral-600 dark:text-neutral-300 mt-0.5">
                    Pastikan setiap sesi waktu acara tercatat dengan jelas agar alur penonton dan verifikasi tiket gate sinkron.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSchedules([
                      ...schedules,
                      {
                        name: `Sesi Baru ${schedules.length + 1}`,
                        startTime: '20:00',
                        endTime: '21:00',
                      },
                    ])
                  }
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 shadow-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Sesi Rundown</span>
                </button>
              </div>

              <div className="grid gap-3">
                {schedules.map((sc, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] shadow-xs"
                  >
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 border border-blue-500/30 text-blue-700 dark:text-blue-300 font-black text-xs">
                        #{idx + 1}
                      </div>
                      <div className="flex-1">
                        <label className="text-[10px] font-bold text-neutral-500 dark:text-neutral-400">
                          Nama Agenda / Sesi
                        </label>
                        <input
                          type="text"
                          value={sc.name}
                          onChange={(e) => {
                            const next = [...schedules];
                            next[idx].name = e.target.value;
                            setSchedules(next);
                          }}
                          className="w-full font-bold text-xs text-[#2c1710] dark:text-[#fff8eb] bg-transparent border-b border-neutral-300 dark:border-[#45141b] pb-1 focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                      <div className="flex items-center gap-2 text-xs">
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500">Mulai</label>
                          <input
                            type="time"
                            value={sc.startTime}
                            onChange={(e) => {
                              const next = [...schedules];
                              next[idx].startTime = e.target.value;
                              setSchedules(next);
                            }}
                            className="rounded-lg border border-[#ebdcc4] p-1.5 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                        <span className="text-neutral-400 mt-4">s/d</span>
                        <div>
                          <label className="text-[10px] font-bold text-neutral-500">Selesai</label>
                          <input
                            type="time"
                            value={sc.endTime}
                            onChange={(e) => {
                              const next = [...schedules];
                              next[idx].endTime = e.target.value;
                              setSchedules(next);
                            }}
                            className="rounded-lg border border-[#ebdcc4] p-1.5 text-xs dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                        </div>
                      </div>

                      {schedules.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSchedules(schedules.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700 p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="Hapus Sesi"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STEP 5: PINTU GATE MASUK RESMI TERDAFTAR (SELECTION ONLY) */}
          {currentStep === 5 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-sm text-amber-900 dark:text-amber-300 flex items-center gap-2">
                    <Lock className="h-4 w-4 text-amber-600" />
                    <span>Pemilihan & Pendaftaran Pintu Gate Masuk</span>
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddCustomGate(!showAddCustomGate)}
                      className="px-3 py-1.5 rounded-xl bg-neutral-900 dark:bg-white text-amber-400 dark:text-neutral-900 font-bold hover:opacity-90 text-xs shadow-xs flex items-center gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{showAddCustomGate ? 'Tutup Form' : 'Daftarkan Gate Baru'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (gates.length === availableGates.length) {
                          setGates([]);
                        } else {
                          setGates(
                            availableGates.map((gt) => ({
                              id: gt.id,
                              name: gt.name,
                              location: gt.location || 'Area Entrance Acara',
                              accessCode: gt.accessCode || `GATE-${(gt.name || '01').toUpperCase().replace(/\s+/g, '-')}`,
                              staffName: gt.staffName || 'Staff Scanner Gate',
                              staffPhone: gt.staffPhone || '08123456789',
                              scanStartTime: gt.scanStartTime || startTime || '16:00',
                              scanEndTime: gt.scanEndTime || endTime || '23:00',
                            }))
                          );
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-600 text-white font-bold hover:bg-amber-700 text-xs shadow-xs"
                    >
                      {gates.length === availableGates.length ? 'Lepas Semua Gate' : 'Pilih Semua Gate'}
                    </button>
                  </div>
                </div>
                <p className="text-neutral-600 dark:text-neutral-300">
                  Pintu gate dapat dipilih dari gerbang venue atau didaftarkan langsung melalui <strong>Form Cepat Gate</strong> di atas. Setiap gate yang terpasang otomatis menghasilkan kode akses scanner dan disinkronkan ke aplikasi mobile Gate Staff.
                </p>
              </div>

              {/* Form Cepat Buat Gate Kustom */}
              {showAddCustomGate && (
                <form onSubmit={handleAddCustomGate} className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-1.5">
                      <Plus className="h-4 w-4 text-amber-600" />
                      <span>Form Cepat Daftarkan Pintu Gate Baru</span>
                    </h5>
                    <button
                      type="button"
                      onClick={() => setShowAddCustomGate(false)}
                      className="text-xs text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                        Nama Gate <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={newGateName}
                        onChange={(e) => setNewGateName(e.target.value)}
                        placeholder="Contoh: Gate VIP Barat"
                        className="w-full rounded-xl border border-[#ebdcc4] bg-white px-3 py-2 text-xs text-[#2c1710] dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-1 focus:ring-amber-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                        Lokasi Fisik
                      </label>
                      <input
                        type="text"
                        value={newGateLocation}
                        onChange={(e) => setNewGateLocation(e.target.value)}
                        placeholder="Contoh: Lantai 1 Sayap Barat"
                        className="w-full rounded-xl border border-[#ebdcc4] bg-white px-3 py-2 text-xs text-[#2c1710] dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                        Kode Akses Scanner (Opsional)
                      </label>
                      <input
                        type="text"
                        value={newGateAccessCode}
                        onChange={(e) => setNewGateAccessCode(e.target.value.toUpperCase())}
                        placeholder="Otomatis digenerate jika kosong"
                        className="w-full rounded-xl border border-[#ebdcc4] bg-white px-3 py-2 text-xs font-mono text-[#2c1710] dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                        Nama Petugas Staff PIC (Opsional)
                      </label>
                      <input
                        type="text"
                        value={newGateStaffName}
                        onChange={(e) => setNewGateStaffName(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full rounded-xl border border-[#ebdcc4] bg-white px-3 py-2 text-xs text-[#2c1710] dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                        No HP / WhatsApp PIC
                      </label>
                      <input
                        type="text"
                        value={newGateStaffPhone}
                        onChange={(e) => setNewGateStaffPhone(e.target.value)}
                        placeholder="Contoh: 081234567890"
                        className="w-full rounded-xl border border-[#ebdcc4] bg-white px-3 py-2 text-xs text-[#2c1710] dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-1 focus:ring-amber-500"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                          Mulai Scan
                        </label>
                        <input
                          type="time"
                          value={newGateStartTime}
                          onChange={(e) => setNewGateStartTime(e.target.value)}
                          className="w-full rounded-xl border border-[#ebdcc4] bg-white px-2.5 py-2 text-xs text-[#2c1710] dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-700 dark:text-neutral-300 mb-1">
                          Selesai Scan
                        </label>
                        <input
                          type="time"
                          value={newGateEndTime}
                          onChange={(e) => setNewGateEndTime(e.target.value)}
                          className="w-full rounded-xl border border-[#ebdcc4] bg-white px-2.5 py-2 text-xs text-[#2c1710] dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb]"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowAddCustomGate(false)}
                      className="px-3 py-1.5 rounded-xl border border-neutral-300 dark:border-[#45141b] text-xs font-bold"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs"
                    >
                      + Simpan & Pasang Gate Ini
                    </button>
                  </div>
                </form>
              )}

              {/* Counter Badge */}
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                  Daftar Gate Terdaftar ({availableGates.length} Gate Tersedia)
                </span>
                <span className="font-black text-amber-700 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/60 px-2.5 py-1 rounded-full border border-amber-300 dark:border-amber-800">
                  🚪 {gates.length} Gate Terpasang untuk Event Ini
                </span>
              </div>

              {/* Grid of Registered Gate Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {availableGates.map((gt, idx) => {
                  const isSelected = gates.some((g) => g.name.toLowerCase() === gt.name.toLowerCase());
                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border transition shadow-xs flex flex-col justify-between gap-3 ${isSelected
                          ? 'border-amber-500 bg-amber-50/40 dark:bg-amber-950/20 ring-1 ring-amber-500/30'
                          : 'border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] hover:border-amber-400/50'
                        }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-900 text-amber-400 font-mono font-bold text-xs">
                              🚪 #{idx + 1}
                            </div>
                            <div>
                              <h5 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                {gt.name}
                              </h5>
                              <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                {gt.location || 'Entrance Pintu Masuk'}
                              </p>
                            </div>
                          </div>
                          {isSelected ? (
                            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-amber-600 text-white shadow-xs">
                              Terpasang
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-200 dark:bg-[#200c10] text-neutral-600 dark:text-neutral-400">
                              Tersedia
                            </span>
                          )}
                        </div>

                        <div className="p-2.5 rounded-xl bg-neutral-100/80 dark:bg-[#200c10]/60 border border-neutral-200 dark:border-[#381015] text-[11px] space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-500">Kode Akses Scanner:</span>
                            <span className="font-mono font-bold text-amber-600 dark:text-amber-400">
                              {gt.accessCode || `GATE-0${idx + 1}`}
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-500">Staff PIC:</span>
                            <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                              {gt.staffName || 'Staff Scanner Gate'} ({gt.staffPhone || '08123456789'})
                            </span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-neutral-500">Jam Operasional Scan:</span>
                            <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                              {gt.scanStartTime || startTime || '16:00'} s/d {gt.scanEndTime || endTime || '23:00'} WIB
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (isSelected) {
                            setGates(gates.filter((g) => g.name.toLowerCase() !== gt.name.toLowerCase()));
                          } else {
                            setGates([
                              ...gates,
                              {
                                id: gt.id,
                                name: gt.name,
                                location: gt.location || 'Area Entrance Acara',
                                accessCode: gt.accessCode || `GATE-${(gt.name || '01').toUpperCase().replace(/\s+/g, '-')}`,
                                staffName: gt.staffName || 'Staff Scanner Gate',
                                staffPhone: gt.staffPhone || '08123456789',
                                scanStartTime: gt.scanStartTime || startTime || '16:00',
                                scanEndTime: gt.scanEndTime || endTime || '23:00',
                              },
                            ]);
                          }
                        }}
                        className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 ${isSelected
                            ? 'bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30'
                            : 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                          }`}
                      >
                        {isSelected ? (
                          <>
                            <X className="h-3.5 w-3.5" />
                            <span>Lepas Gate dari Event Ini</span>
                          </>
                        ) : (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Aktifkan Gate Ini untuk Event</span>
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 6: MITRA VENDOR EKSKLUSIF TERKONFIRMASI (SELECTION ONLY) */}
          {currentStep === 6 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/25 p-4 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <h4 className="font-black text-sm text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                    <Store className="h-4 w-4 text-emerald-600" />
                    <span>Alokasi Mitra Vendor Resmi Event (Terkonfirmasi)</span>
                  </h4>
                  <span className="font-black text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-1 rounded-full border border-emerald-300 dark:border-emerald-800">
                    🏪 {vendors.length} Booth Terpasang
                  </span>
                </div>
                <p className="text-neutral-600 dark:text-neutral-300">
                  <strong className="text-amber-700 dark:text-amber-400">⚡ Langkah ini bersifat opsional.</strong> Anda dapat melewati tahap ini dan mengatur mitra vendor kapan saja setelah event dibuat, selama event belum mulai. Vendor/booth tidak harus dikonfigurasi sebelum war tiket dibuka.
                </p>
              </div>

              {/* Confirmed Vendors List */}
              {confirmedVendors && confirmedVendors.length > 0 ? (
                <div className="space-y-3">
                  <h5 className="font-bold text-xs text-emerald-900 dark:text-emerald-300">
                    Mitra Vendor Terkonfirmasi di Sistem RamaiKan ({confirmedVendors.length} Mitra)
                  </h5>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {confirmedVendors.map((cv) => {
                      const isAdded = vendors.some((v) => v.name.toLowerCase() === cv.name.toLowerCase());
                      return (
                        <div
                          key={cv.id}
                          className={`p-4 rounded-2xl border transition shadow-xs flex flex-col justify-between gap-3 ${isAdded
                              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30'
                              : 'border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] hover:border-emerald-400/50'
                            }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-lg">🏪</span>
                              {isAdded ? (
                                <span className="text-[10px] font-bold text-emerald-600 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950">
                                  Terpasang
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-neutral-500 px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-[#200c10]">
                                  Tersedia
                                </span>
                              )}
                            </div>
                            <p className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb]">
                              {cv.name}
                            </p>
                            <p className="text-[10px] text-neutral-500">
                              {cv.category || 'F&B Kuliner'} · PIC: {cv.picName || 'PIC Vendor'} ({cv.picPhone || '628123456789'})
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              if (isAdded) {
                                setVendors(vendors.filter((v) => v.name.toLowerCase() !== cv.name.toLowerCase()));
                              } else {
                                setVendors([
                                  ...vendors,
                                  {
                                    name: cv.name,
                                    category: cv.category || 'Tenant Booth',
                                    picName: cv.picName || 'PIC Vendor',
                                    picPhone: cv.picPhone || '628123456789',
                                  },
                                ]);
                              }
                            }}
                            className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 ${isAdded
                                ? 'bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/30'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                              }`}
                          >
                            {isAdded ? (
                              <>
                                <X className="h-3.5 w-3.5" />
                                <span>Lepas Booth</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                <span>+ Pasang Booth</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="p-8 rounded-2xl border-2 border-dashed border-neutral-300 dark:border-[#381015] bg-white/60 dark:bg-[#1a0a0d]/60 text-center space-y-3">
                  <Store className="h-8 w-8 text-neutral-400 mx-auto" />
                  <div>
                    <p className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      Belum ada mitra vendor terkonfirmasi di sistem
                    </p>
                    <p className="text-[11px] text-neutral-500 mt-0.5 max-w-md mx-auto">
                      Mitra vendor dapat mendaftar melalui portal vendor atau undangan resmi penyelenggara. Setelah disetujui, mitra vendor akan otomatis muncul di daftar ini untuk dipilih.
                    </p>
                  </div>
                </div>
              )}

              {/* Active Allocated Booths Overview with WhatsApp Contacts */}
              {vendors.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#ebdcc4] dark:border-[#381015]">
                  <h5 className="font-bold text-xs text-[#2c1710] dark:text-[#fff8eb] flex items-center justify-between">
                    <span>Daftar Booth Terpasang ({vendors.length} Vendor)</span>
                  </h5>
                  <div className="grid gap-3">
                    {vendors.map((vn, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold text-base">
                            🏪
                          </div>
                          <div>
                            <h5 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                              {vn.name}
                            </h5>
                            <p className="text-xs text-neutral-500">
                              Kategori: <span className="font-semibold text-emerald-600">{vn.category}</span> · PIC: {vn.picName} ({vn.picPhone})
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {vn.picPhone && (
                            <a
                              href={`https://wa.me/${vn.picPhone.replace(/\D/g, '')}?text=Halo%20${encodeURIComponent(vn.picName)}%2C%20kami%20dari%20tim%20penyelenggara%20event%20${encodeURIComponent(title || 'RamaiKan')}%20mengonfirmasi%20kehadiran%20booth%20Anda.`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 shadow-xs"
                            >
                              <span>Hubungi WhatsApp</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => setVendors(vendors.filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-700 p-2 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/40"
                            title="Lepas Vendor"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 7: REVIEW & TERBITKAN (STRICT PUBLICATION GATEKEEPING) */}
          {currentStep === 7 && (
            <div className="space-y-6 animate-fadeIn">
              {/* Mandatory Checklist & Gatekeeping Box */}
              {!canPublish ? (
                <div className="rounded-2xl border-2 border-red-500/50 bg-red-500/10 p-5 space-y-3 animate-fadeIn">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
                    <h4 className="font-black text-sm text-red-900 dark:text-red-300">
                      Event Belum Dapat Dipublikasikan ({unmetPublicationRequirements.length} Syarat Belum Lengkap)
                    </h4>
                  </div>
                  <p className="text-xs text-red-800 dark:text-red-300">
                    Sesuai sistem regulasi RamaiKan, event hanya dapat dipublikasikan jika seluruh data utama, regulasi dokumen (URL/File/Foto), master venue, dan tiket telah terisi lengkap. Anda tetap dapat menyimpan event ini sebagai <strong>DRAFT</strong> kapan saja.
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                    {unmetPublicationRequirements.map((item, i) => (
                      <div key={i} className="flex items-center gap-2 p-2.5 rounded-xl bg-white/80 dark:bg-[#200c10] border border-red-500/20 text-xs text-red-700 dark:text-red-400">
                        <span className="text-red-500 font-bold shrink-0">❌</span>
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-xs text-emerald-950 dark:text-emerald-200 space-y-1">
                  <h4 className="font-black text-sm flex items-center gap-2">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    Semua Komponen Event Terintegrasi & Siap Diajukan Review
                  </h4>
                  <p className="leading-relaxed">
                    Seluruh persyaratan wajib dan dokumen regulasi telah lengkap. Anda dapat mengajukan review event ini ke Superadmin untuk verifikasi kelayakan publikasi.
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Skala & Kategori</p>
                  <p className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {scale === 'LARGE' ? '🏟️ Skala Besar' : '☕ Skala Kecil'}
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {EVENT_CATEGORIES.find((c) => c.id === category)?.name}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Master Venue</p>
                  <p className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {selectedVenue?.name || 'Venue Belum Dipilih'}
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {selectedVenue ? `${selectedVenue.city} (${selectedVenue.capacity.toLocaleString()} pax)` : '-'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Kepatuhan Regulasi</p>
                  <p className="font-black text-sm text-emerald-600">
                    {currentReqCheckedCount} / {activeRequirements.length} Syarat Terpenuhi
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {isAllComplianceMet ? 'Lengkap & Sesuai Izin' : 'Ada syarat belum tercentang'}
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] space-y-1">
                  <p className="text-[11px] font-bold text-neutral-500">Integrasi Pintu & Vendor</p>
                  <p className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {gates.length} Gate · {vendors.length} Booth
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {ticketCategories.length} Kategori Tiket ({totalSeatedCapacity} Kursi Duduk + {totalStandingCapacity} Festival Berdiri)
                  </p>
                </div>
              </div>

              {/* Event Preview Card */}
              <div className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-white dark:bg-[#1a0a0d] p-5 space-y-3">
                <h4 className="font-bold text-xs text-[#5a3825] dark:text-[#decbaa] uppercase tracking-wider">
                  Review Kartu Event Pengunjung
                </h4>
                <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  <img
                    src={bannerUrl || 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=600&auto=format&fit=crop&q=80'}
                    alt="Preview"
                    className="h-24 w-36 rounded-xl object-cover shrink-0 border border-[#ebdcc4] dark:border-[#381015]"
                  />
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">
                        {title || 'Nama Event Belum Diisi'}
                      </h3>
                      <span className="rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 text-[10px] font-black px-2 py-0.5 uppercase">
                        DRAFT
                      </span>
                    </div>
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      Waktu: {startDate || '-'} ({startTime} WIB) s/d {endDate || '-'} ({endTime} WIB)
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300 line-clamp-2">
                      {description || 'Tidak ada deskripsi.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Studio Bottom Bar Actions (Separated Draft vs Direct Publish vs Admin Review) */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-[#ebdcc4] dark:border-[#2a0e13] bg-white dark:bg-[#1a0a0d] shadow-lg">
          {/* Sisi Kiri: Simpan Sebagai DRAFT & Navigasi Mundur */}
          <div className="flex items-center gap-3">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={() => setCurrentStep((prev) => prev - 1)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-neutral-300 dark:border-[#45141b] text-xs font-bold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-[#200c10] transition cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Kembali</span>
              </button>
            )}

            {/* Tombol Simpan DRAFT */}
            <button
              type="button"
              onClick={() => handleSaveAction('DRAFT')}
              disabled={isSubmitting}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-amber-600/40 bg-amber-500/10 text-amber-900 dark:text-amber-300 text-xs font-black hover:bg-amber-500/20 transition shadow-xs cursor-pointer"
            >
              <Save className="h-4 w-4 text-amber-600" />
              <span>{isSubmitting ? 'Menyimpan...' : '💾 Simpan DRAFT'}</span>
            </button>
          </div>

          {/* Sisi Kanan: Lanjut Langkah ATAU Publikasikan Event */}
          <div className="flex items-center gap-2.5">
            {currentStep < 7 ? (
              <button
                type="button"
                onClick={() => {
                  if (currentStep === 3 && isCapacityExceeded) {
                    alert(`Kapasitas kuota tiket (${totalAllocatedTickets.toLocaleString('id-ID')} pax) melebihi kapasitas venue (${venueCapacity.toLocaleString('id-ID')} pax)! Kurangi kuota tiket terlebih dahulu.`);
                    return;
                  }
                  setCurrentStep((prev) => prev + 1);
                }}
                disabled={currentStep === 3 && isCapacityExceeded}
                className={`flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-black transition shadow-sm ${
                  currentStep === 3 && isCapacityExceeded
                    ? 'bg-neutral-300 text-neutral-500 cursor-not-allowed dark:bg-[#200c10] dark:text-neutral-500'
                    : 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900 hover:opacity-90 cursor-pointer'
                }`}
              >
                <span>Lanjut: {STEPS.find((s) => s.id === currentStep + 1)?.title}</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPublishActionType('DIRECT_PUBLISH');
                    setShowPublishConfirm(true);
                  }}
                  disabled={isSubmitting || !canPublish}
                  title="Terbitkan langsung ke publik tanpa verifikasi admin (Badge Belum Terverifikasi)"
                  className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black transition shadow-sm ${canPublish
                      ? 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                      : 'bg-neutral-300 text-neutral-500 dark:bg-[#200c10] dark:text-neutral-500 cursor-not-allowed'
                    }`}
                >
                  <Zap className="h-4 w-4" />
                  <span>⚡ Terbitkan Langsung</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPublishActionType('REQUEST_REVIEW');
                    setShowPublishConfirm(true);
                  }}
                  disabled={isSubmitting || !canPublish}
                  title="Ajukan ke Superadmin untuk verifikasi resmi"
                  className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition shadow-lg ${canPublish
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white hover:from-red-700 hover:to-rose-700 shadow-red-500/30 cursor-pointer'
                      : 'bg-neutral-300 text-neutral-500 dark:bg-[#200c10] dark:text-neutral-500 cursor-not-allowed shadow-none'
                    }`}
                >
                  <Rocket className="h-4 w-4" />
                  <span>🛡️ Ajukan Verifikasi ke Admin</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal Konfirmasi Publikasi / Ajukan Review */}
      <ConfirmActionModal
        isOpen={showPublishConfirm}
        onClose={() => setShowPublishConfirm(false)}
        onConfirm={() => handleSaveAction(publishActionType)}
        title={
          publishActionType === 'DIRECT_PUBLISH'
            ? 'Konfirmasi Terbitkan Langsung'
            : 'Konfirmasi Pengajuan Verifikasi ke Admin'
        }
        description={
          publishActionType === 'DIRECT_PUBLISH'
            ? `Event "${title || 'Event Ini'}" akan langsung DITERBITKAN ke publik tanpa verifikasi Superadmin. Event akan berstatus AKTIF dengan lencana "Belum Terverifikasi Resmi", dan tiket langsung dapat dibeli.`
            : `Event "${title || 'Event Ini'}" akan diajukan ke Superadmin. Admin akan memverifikasi kelengkapan izin, kapasitas kursi, venue, dan gate sebelum event mendapatkan lencana "Terverifikasi Resmi".`
        }
        confirmButtonLabel={
          publishActionType === 'DIRECT_PUBLISH'
            ? 'Ya, Terbitkan Langsung'
            : 'Ya, Ajukan ke Superadmin'
        }
        variant={publishActionType === 'DIRECT_PUBLISH' ? 'warning' : 'primary'}
        isLoading={isSubmitting}
      />
    </div>
  );
};
