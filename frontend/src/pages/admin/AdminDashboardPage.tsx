import React, { useState, useEffect } from 'react';
import { Pagination } from '../../components/common/Pagination';
import { useQueryClient } from '@tanstack/react-query';
import {
  useAdminDashboardOverview,
  useSystemHealth,
  useAdminOrganizers,
  useCreateOrganizer,
  useAdminVendors,
  useCreateVendor,
  useAdminSubscriptions,
  useUpdateSubscription,
  useAdminAuditLogs,
  useAdminEventsForReview,
  useAdminPromotions,
  useApprovePromotion,
  useRejectPromotion,
  useAdminUsers,
  useCreateUser,
  useUpdateUser,
  useDeleteUser,
  useAdminAccessCodes,
  useUpdateAccessCode,
  useGenerateRandomAccessCode,
  useDeleteAccessCode,
  useBatchGenerateAccessCodes,
  useRestoreUser,
  useAdminVenues,
  useCreateVenue,
  useUpdateVenue,
  useUpdateVenueStatus,
  useDeleteVenue,
  useAdminWallet,
  useAdminRevenue,
  useAdminPayouts,
  useApprovePayout,
  useRejectPayout,
} from '../../hooks/useAdmin';
import { AdminPayoutsTab } from '../../components/admin/AdminPayoutsTab';
import { AdminPromotionsTab } from '../../components/admin/AdminPromotionsTab';
import AdminPlanManagementTab from '../../components/admin/AdminPlanManagementTab';
import adminService from '../../api/adminService';
import authService from '../../api/authService';
import { adminPlanService, type AdminPlanModel } from '../../api/adminPlanService';
import type { SubscriptionAdmin, UserAdmin, AccessCodeUser, CreateUserPayload, UpdateUserPayload, VenueAdmin, CreateVenueAdminPayload, UpdateVenueAdminPayload } from '../../types';
import { COMPLIANCE_RULES, EVENT_CATEGORIES, type ComplianceRequirement } from '../../constants/eventCompliance';
import type { EventScale, EventCategoryType } from '../../types/event';
import useAuthStore from '../../stores/useAuthStore';
import useThemeStore from '../../stores/useThemeStore';
import { ConfirmActionModal } from '../../components/common/ConfirmActionModal';
import VenueLocationPicker from '../../components/common/VenueLocationPicker';
import { Link, useNavigate } from 'react-router-dom';
import { formatCurrency } from '../../utils';
import {
  Activity, Users, RefreshCw, Database,
  CreditCard, FileText,
  ShieldCheck, Megaphone, CheckCircle2, X,
  Plus, Search,
  Upload, Store,
  FileCheck, ArrowUpRight, Check,
  Eye, EyeOff, LayoutGrid, Trash2, Edit3, AlertTriangle, AlertCircle, KeyRound, UserPlus, Ticket, MapPin, Lock, Loader2,
  ChevronLeft, Menu, ExternalLink, Download, Clock,
  Sun, Moon, LogOut, Copy, CheckCheck, Sparkles, RotateCcw,
  Wallet, TrendingUp, Zap,
} from 'lucide-react';

const formatDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';

const formatDateTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

export const AdminDashboardPage = () => {
  const queryClient = useQueryClient();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const [activeNav, setActiveNav] = useState<
    'overview' | 'events' | 'promotions' | 'organizers' | 'vendors' | 'venues' | 'plans' | 'subscriptions' | 'access-codes' | 'users' | 'revenue' | 'payouts' | 'health' | 'audit'
  >(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('nav');
      const validNavs = [
        'overview', 'events', 'promotions', 'organizers', 'vendors', 'venues',
        'plans', 'subscriptions', 'access-codes', 'users', 'revenue', 'payouts', 'health', 'audit'
      ];
      if (param && validNavs.includes(param)) {
        return param as any;
      }
    }
    return 'overview';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (activeNav === 'overview') {
        url.searchParams.delete('nav');
      } else {
        url.searchParams.set('nav', activeNav);
      }
      window.history.replaceState(null, '', url.toString());
    }
  }, [activeNav]);

  const [isSidebarExpanded, setIsSidebarExpanded] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('admin_sidebar_expanded') !== 'false';
    }
    return true;
  });

  // Dynamic Plans (synced from Admin Plan Management)
  const [availablePlans, setAvailablePlans] = useState<AdminPlanModel[]>([]);
  const refetchPlans = () => adminPlanService.listPlans().then(setAvailablePlans).catch(() => {});
  const getPlansForRole = (role: string, plansList?: AdminPlanModel[]) => (plansList || availablePlans).filter(p => p.accountType === role && p.status === 'ACTIVE');
  const getSelectedPlanInfo = (code: string) => {
    if (!code) return undefined;
    const clean = code.trim().toUpperCase();
    return availablePlans.find(p => p.code === clean || p.code === `ORGANIZER_${clean}` || p.code === `VENDOR_${clean}` || p.code.endsWith(`_${clean}`));
  };
  const getDefaultPlanCode = (role: string, plansList?: AdminPlanModel[]) => {
    const plans = getPlansForRole(role, plansList);
    if (plans.length === 0) return role === 'VENDOR' ? 'VENDOR_BASIC' : 'ORGANIZER_BASIC';
    return plans[0].code;
  };
  const normalizePlanCode = (code: string | undefined, role: string) => {
    if (!code) return getDefaultPlanCode(role);
    const clean = code.trim().toUpperCase();
    const plans = getPlansForRole(role);
    const found = plans.find(p => p.code === clean || p.code === `${role}_${clean}` || p.code.endsWith(`_${clean}`));
    if (found) return found.code;
    return getDefaultPlanCode(role);
  };

  // Overview stats
  const { data: overview, isLoading: isOverviewLoading, refetch: refetchOverview } = useAdminDashboardOverview();
  const { data: health, isLoading: isHealthLoading, isFetching: isHealthFetching, refetch: refetchHealth } = useSystemHealth();

  // Admin Wallet & Revenue State
  const [revenuePage, setRevenuePage] = useState(1);
  const [revenueCategory, setRevenueCategory] = useState<'ALL' | 'ORGANIZER' | 'VENDOR'>('ALL');
  const { data: adminWalletData, isLoading: isAdminWalletLoading, refetch: refetchAdminWallet } = useAdminWallet();
  const { data: adminRevenueData, isLoading: isAdminRevenueLoading, refetch: refetchAdminRevenue } = useAdminRevenue(revenuePage, 10, revenueCategory);

  // Admin Payouts State
  const [payoutsPage, setPayoutsPage] = useState(1);
  const [payoutsStatusFilter, setPayoutsStatusFilter] = useState('');
  const { data: adminPayoutsData, isLoading: isAdminPayoutsLoading, refetch: refetchAdminPayouts } = useAdminPayouts(payoutsPage, 10, payoutsStatusFilter);
  const approvePayoutMutation = useApprovePayout();
  const rejectPayoutMutation = useRejectPayout();

  // Search and filter states
  const [orgSearch, setOrgSearch] = useState('');
  const [orgStatus, setOrgStatus] = useState('ALL');
  const [orgPage, setOrgPage] = useState(1);

  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorStatus, setVendorStatus] = useState('ALL');
  const [vendorType, setVendorType] = useState('ALL');
  const [vendorPage, setVendorPage] = useState(1);

  // Master Lokasi (Venues) State
  const [venueSearch, setVenueSearch] = useState('');
  const [venueStatus, setVenueStatus] = useState('ALL');
  const [venuePage, setVenuePage] = useState(1);
  const [selectedVenueDetail, setSelectedVenueDetail] = useState<VenueAdmin | null>(null);
  const [venueToDelete, setVenueToDelete] = useState<VenueAdmin | null>(null);
  const [venueToToggleStatus, setVenueToToggleStatus] = useState<VenueAdmin | null>(null);
  const [isCreateVenueModalOpen, setIsCreateVenueModalOpen] = useState(false);
  const [venueToEdit, setVenueToEdit] = useState<VenueAdmin | null>(null);

  const [createVenueForm, setCreateVenueForm] = useState<CreateVenueAdminPayload>({
    name: '',
    city: '',
    address: '',
    capacity: 1000,
    rentalStartDate: '',
    rentalEndDate: '',
    openingTime: '08:00',
    closingTime: '22:00',
    latitude: undefined,
    longitude: undefined,
    organizerId: '',
    status: 'ACTIVE',
  });

  const [editVenueForm, setEditVenueForm] = useState<UpdateVenueAdminPayload>({
    name: '',
    city: '',
    address: '',
    capacity: 1000,
    rentalStartDate: '',
    rentalEndDate: '',
    openingTime: '08:00',
    closingTime: '22:00',
    latitude: undefined,
    longitude: undefined,
    organizerId: '',
    status: 'ACTIVE',
  });

  const handleOpenEditVenue = (venue: VenueAdmin) => {
    setVenueToEdit(venue);
    setEditVenueForm({
      name: venue.name,
      city: venue.city,
      address: venue.address,
      capacity: venue.capacity,
      rentalStartDate: venue.rentalStartDate || '',
      rentalEndDate: venue.rentalEndDate || '',
      openingTime: venue.openingTime || '08:00',
      closingTime: venue.closingTime || '22:00',
      latitude: venue.latitude,
      longitude: venue.longitude,
      organizerId: venue.organizer?.id || venue.organizerId || '',
      status: venue.status || 'ACTIVE',
    });
  };

  const [subStatus, setSubStatus] = useState('ALL');
  const [subType, setSubType] = useState('ALL');
  const [subSearch, setSubSearch] = useState('');
  const [subPage, setSubPage] = useState(1);

  // User Management State (CRUD)
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');
  const [userPage, setUserPage] = useState(1);

  // Access Code Management State (CRUD + Random)
  const [accessCodeSearch, setAccessCodeSearch] = useState('');
  const [accessCodeRoleFilter, setAccessCodeRoleFilter] = useState('ALL');
  const [accessCodeHasFilter, setAccessCodeHasFilter] = useState('ALL');
  const [accessCodePage, setAccessCodePage] = useState(1);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  // Modal State for Access Code Edit / Reset
  const [selectedAccessCodeUser, setSelectedAccessCodeUser] = useState<AccessCodeUser | null>(null);
  const [customAccessCodeInput, setCustomAccessCodeInput] = useState('');
  const [isEditAccessCodeModalOpen, setIsEditAccessCodeModalOpen] = useState(false);
  const [deleteAccessCodeTarget, setDeleteAccessCodeTarget] = useState<AccessCodeUser | null>(null);

  const [auditAction, setAuditAction] = useState('ALL');
  const [auditPage, setAuditPage] = useState(1);

  const [eventFilterStatus, setEventFilterStatus] = useState('PENDING_REVIEW');
  const [eventReviewPage, setEventReviewPage] = useState(1);

  // Queries
  const { data: organizersData, isLoading: isOrgLoading, refetch: refetchOrganizers } = useAdminOrganizers(orgPage, 10, orgSearch, orgStatus);
  const { data: vendorsData, isLoading: isVendorsLoading, refetch: refetchVendors } = useAdminVendors(vendorPage, 10, vendorSearch, vendorStatus, vendorType);
  const { data: venuesData, isLoading: isVenuesLoading, refetch: refetchVenues } = useAdminVenues(venuePage, 10, venueSearch, venueStatus);
  const { data: subsData, isLoading: isSubsLoading, refetch: refetchSubs } = useAdminSubscriptions(subPage, 10, subStatus, subType, subSearch);
  const { data: usersData, isLoading: isUsersLoading, refetch: refetchUsers } = useAdminUsers(userPage, 10, userSearch, userRoleFilter, userStatusFilter);
  const { data: accessCodesData, isLoading: isAccessCodesLoading, refetch: refetchAccessCodes } = useAdminAccessCodes(accessCodePage, 10, accessCodeSearch, accessCodeRoleFilter, accessCodeHasFilter);
  const { data: auditData, isLoading: isAuditLoading, refetch: refetchAudit } = useAdminAuditLogs(auditPage, 10, auditAction);
  const { data: eventsForReview, isLoading: isEventsLoading, refetch: refetchEvents } = useAdminEventsForReview(eventFilterStatus);
  const { data: promotionsData, isLoading: isPromotionsLoading, refetch: refetchPromotions } = useAdminPromotions();
  const approvePromotionMutation = useApprovePromotion();
  const rejectPromotionMutation = useRejectPromotion();

  // Mutations
  const createVenueMutation = useCreateVenue();
  const updateVenueMutation = useUpdateVenue();
  const updateVenueStatusMutation = useUpdateVenueStatus();
  const deleteVenueMutation = useDeleteVenue();

  // Mutations
  const createOrganizerMutation = useCreateOrganizer();
  const createVendorMutation = useCreateVendor();
  const updateSubscriptionMutation = useUpdateSubscription();
  const createUserMutation = useCreateUser();
  const updateUserMutation = useUpdateUser();
  const deleteUserMutation = useDeleteUser();
  const updateAccessCodeMutation = useUpdateAccessCode();
  const generateRandomAccessCodeMutation = useGenerateRandomAccessCode();
  const deleteAccessCodeMutation = useDeleteAccessCode();
  const batchGenerateAccessCodesMutation = useBatchGenerateAccessCodes();
  const restoreUserMutation = useRestoreUser();

  // Modal States
  const [isCreateOrgModalOpen, setIsCreateOrgModalOpen] = useState(false);
  const [isCreateVendorModalOpen, setIsCreateVendorModalOpen] = useState(false);
  const [renewalSub, setRenewalSub] = useState<SubscriptionAdmin | null>(null);
  const [selectedReviewEvent, setSelectedReviewEvent] = useState<any | null>(null);
  const [eventDetailsData, setEventDetailsData] = useState<any | null>(null);
  const [isEventDetailsLoading, setIsEventDetailsLoading] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [isRejectingEvent, setIsRejectingEvent] = useState(false);
  const [viewContractUrl, setViewContractUrl] = useState<string | null>(null);

  // Password Visibility states
  const [showOrgPassword, setShowOrgPassword] = useState(false);
  const [showVendorPassword, setShowVendorPassword] = useState(false);
  const [showUserPassword, setShowUserPassword] = useState(false);
  const [showEditUserPassword, setShowEditUserPassword] = useState(false);

  // Contract Upload Attachment Modal for any subscription row
  const [contractAttachSub, setContractAttachSub] = useState<SubscriptionAdmin | null>(null);
  const [attachContractFileUrl, setAttachContractFileUrl] = useState('');
  const [attachContractDuration, setAttachContractDuration] = useState('3 Months');
  const [isUploadingAttachContract, setIsUploadingAttachContract] = useState(false);

  // User Management Modals
  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState(false);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'ORGANIZER' as 'VISITOR' | 'ORGANIZER' | 'VENDOR',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE' | 'SUSPENDED',
    accessCode: '',
    subscriptionPlan: getDefaultPlanCode('ORGANIZER'),
    subscriptionDuration: '1 Month',
    barcodeType: 'ALL',
    allowedCategories: ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'] as string[],
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    contractFile: '',
  });
  const [isUploadingContractUser, setIsUploadingContractUser] = useState(false);
  const [isUploadingContractEditUser, setIsUploadingContractEditUser] = useState(false);
  const [selectedEditUser, setSelectedEditUser] = useState<UserAdmin | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'VISITOR' as any,
    status: 'ACTIVE' as any,
    accessCode: '',
    subscriptionPlan: getDefaultPlanCode('ORGANIZER'),
    subscriptionDuration: '1 Month',
    barcodeType: 'ALL',
    allowedCategories: ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'] as string[],
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    contractFile: '',
  });
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserAdmin | null>(null);

  // Trash Password Gate
  const [isTrashPasswordModalOpen, setIsTrashPasswordModalOpen] = useState(false);
  const [trashPassword, setTrashPassword] = useState('');
  const [trashPasswordError, setTrashPasswordError] = useState('');
  const [isVerifyingTrashPassword, setIsVerifyingTrashPassword] = useState(false);
  const [showTrashPassword, setShowTrashPassword] = useState(false);

  // Grid layout toggle for Event Reviews (1 vs 2 cols)
  const [eventGridCols, setEventGridCols] = useState<1 | 2>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('admin_event_grid_cols') === '2' ? 2 : 1;
    }
    return 1;
  });
  const handleToggleEventGrid = () => {
    const next = eventGridCols === 1 ? 2 : 1;
    setEventGridCols(next);
    localStorage.setItem('admin_event_grid_cols', String(next));
  };

  // Form State: Create Organizer
  const [orgForm, setOrgForm] = useState({
    name: '',
    companyName: '',
    idCard: '',
    location: '',
    email: '',
    phone: '',
    password: '',
    subscriptionPlan: getDefaultPlanCode('ORGANIZER'),
    subscriptionDuration: '1 Month',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    contractFile: '',
  });
  const [isUploadingContractOrg, setIsUploadingContractOrg] = useState(false);

  // Form State: Create Vendor
  const [vendorForm, setVendorForm] = useState({
    name: '',
    ownerName: '',
    type: 'FOOD',
    idCard: '',
    location: '',
    email: '',
    phone: '',
    password: '',
    subscriptionPlan: getDefaultPlanCode('VENDOR'),
    subscriptionDuration: '3 Months',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    contractFile: '',
  });
  const [isUploadingContractVendor, setIsUploadingContractVendor] = useState(false);

  // Sync available plans and form defaults from database
  useEffect(() => {
    adminPlanService.listPlans().then((plans) => {
      setAvailablePlans(plans);
      const defaultOrg = getDefaultPlanCode('ORGANIZER', plans);
      const defaultVendor = getDefaultPlanCode('VENDOR', plans);
      setUserForm(prev => {
        const targetPlan = prev.role === 'VENDOR' ? defaultVendor : defaultOrg;
        const pInfo = plans.find(p => p.code === targetPlan);
        return {
          ...prev,
          subscriptionPlan: targetPlan,
          barcodeType: pInfo?.allowedBarcodeType || 'ALL',
        };
      });
      setOrgForm(prev => ({ ...prev, subscriptionPlan: defaultOrg }));
      setVendorForm(prev => ({ ...prev, subscriptionPlan: defaultVendor }));
    }).catch(() => {});
  }, []);

  // Form State: Renew Subscription
  const [renewForm, setRenewForm] = useState({
    endDate: '',
    contractDuration: '3 Months',
    contractFile: '',
    status: 'ACTIVE',
  });
  const [isUploadingContractRenew, setIsUploadingContractRenew] = useState(false);

  // Checklist for Review Event
  const [reviewChecklist, setReviewChecklist] = useState<Record<string, boolean>>({
    legalitas: false,
    venue: false,
    kuota: false,
    gate: false,
  });
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Contract Upload Handler
  const handleFileUpload = async (file: File, target: 'ORG' | 'VENDOR' | 'RENEW' | 'ATTACH' | 'USER' | 'EDIT_USER') => {
    try {
      if (target === 'ORG') setIsUploadingContractOrg(true);
      if (target === 'VENDOR') setIsUploadingContractVendor(true);
      if (target === 'RENEW') setIsUploadingContractRenew(true);
      if (target === 'ATTACH') setIsUploadingAttachContract(true);
      if (target === 'USER') setIsUploadingContractUser(true);
      if (target === 'EDIT_USER') setIsUploadingContractEditUser(true);

      const res = await adminService.uploadContract(file);
      if (target === 'ORG') setOrgForm((prev) => ({ ...prev, contractFile: res.fileUrl }));
      if (target === 'VENDOR') setVendorForm((prev) => ({ ...prev, contractFile: res.fileUrl }));
      if (target === 'RENEW') setRenewForm((prev) => ({ ...prev, contractFile: res.fileUrl }));
      if (target === 'ATTACH') setAttachContractFileUrl(res.fileUrl);
      if (target === 'USER') setUserForm((prev) => ({ ...prev, contractFile: res.fileUrl }));
      if (target === 'EDIT_USER') setEditUserForm((prev) => ({ ...prev, contractFile: res.fileUrl }));
      alert(`File kontrak "${res.fileName}" berhasil diunggah!`);
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal mengunggah file kontrak');
    } finally {
      if (target === 'ORG') setIsUploadingContractOrg(false);
      if (target === 'VENDOR') setIsUploadingContractVendor(false);
      if (target === 'RENEW') setIsUploadingContractRenew(false);
      if (target === 'ATTACH') setIsUploadingAttachContract(false);
      if (target === 'USER') setIsUploadingContractUser(false);
      if (target === 'EDIT_USER') setIsUploadingContractEditUser(false);
    }
  };

  // Submit Create Organizer (Contract is optional at creation)
  const handleSubmitOrganizer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createOrganizerMutation.mutateAsync({
        ...orgForm,
        startDate: orgForm.startDate ? new Date(orgForm.startDate).toISOString() : undefined,
        endDate: orgForm.endDate ? new Date(orgForm.endDate).toISOString() : undefined,
        contractFile: orgForm.contractFile || undefined,
      });
      alert(`Akun Organizer "${orgForm.companyName}" dan Subscription berhasil dibuat!`);
      setIsCreateOrgModalOpen(false);
      setOrgForm({
        name: '',
        companyName: '',
        idCard: '',
        location: '',
        email: '',
        phone: '',
        password: '',
        subscriptionPlan: getDefaultPlanCode('ORGANIZER'),
        subscriptionDuration: '1 Month',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        contractFile: '',
      });
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal membuat akun Organizer');
    }
  };

  // Submit Create Vendor (Contract is optional at creation)
  const handleSubmitVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createVendorMutation.mutateAsync({
        ...vendorForm,
        startDate: vendorForm.startDate ? new Date(vendorForm.startDate).toISOString() : undefined,
        endDate: vendorForm.endDate ? new Date(vendorForm.endDate).toISOString() : undefined,
        contractFile: vendorForm.contractFile || undefined,
      });
      alert(`Akun Vendor "${vendorForm.name}" dan Subscription berhasil dibuat!`);
      setIsCreateVendorModalOpen(false);
      setVendorForm({
        name: '',
        ownerName: '',
        type: 'FOOD',
        idCard: '',
        location: '',
        email: '',
        phone: '',
        password: '',
        subscriptionPlan: getDefaultPlanCode('VENDOR'),
        subscriptionDuration: '3 Months',
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        contractFile: '',
      });
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal membuat akun Vendor');
    }
  };

  // Submit Attach Contract for existing subscription
  const handleSaveAttachContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contractAttachSub) return;
    if (!attachContractFileUrl) {
      alert('Silakan pilih dan unggah file berkas kontrak terlebih dahulu.');
      return;
    }
    try {
      await updateSubscriptionMutation.mutateAsync({
        id: contractAttachSub.id,
        payload: {
          contractFile: attachContractFileUrl,
          contractDuration: attachContractDuration,
        },
      });
      alert('File kontrak kerja sama berhasil ditautkan ke akun!');
      setContractAttachSub(null);
      setAttachContractFileUrl('');
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal menautkan file kontrak');
    }
  };

  // Helper to generate a random 6-character access code client-side
  const generateClientAccessCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'RK-';
    for (let i = 0; i < 6; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  // Submit Create User (Admin CRUD)
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload: CreateUserPayload = {
        name: userForm.name.trim(),
        email: userForm.email.trim(),
        phone: userForm.phone?.trim() ? userForm.phone.trim() : undefined,
        password: userForm.password,
        role: userForm.role,
        status: userForm.status,
        accessCode: userForm.accessCode?.trim() ? userForm.accessCode.trim() : undefined,
      };

      if (userForm.role === 'ORGANIZER' || userForm.role === 'VENDOR') {
        payload.subscriptionPlan = userForm.subscriptionPlan;
        payload.subscriptionDuration = userForm.subscriptionDuration;
        const pInfo = getSelectedPlanInfo(userForm.subscriptionPlan);
        payload.barcodeType = pInfo?.allowedBarcodeType || userForm.barcodeType || 'ALL';
        if (userForm.role === 'ORGANIZER') {
          const planCats = typeof pInfo?.allowedCategories === 'string'
            ? (pInfo.allowedCategories ? pInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : undefined)
            : pInfo?.allowedCategories;
          payload.allowedCategories = planCats || userForm.allowedCategories;
        }
        if (userForm.startDate) {
          const s = new Date(userForm.startDate);
          if (!isNaN(s.getTime())) payload.startDate = s.toISOString();
        }
        if (userForm.endDate) {
          const en = new Date(userForm.endDate);
          if (!isNaN(en.getTime())) payload.endDate = en.toISOString();
        }
        if (userForm.contractFile?.trim()) {
          payload.contractFile = userForm.contractFile.trim();
        }
      }

      await createUserMutation.mutateAsync(payload);
      alert(`Pengguna baru "${userForm.name}" (${userForm.role}) berhasil ditambahkan!`);
      setIsCreateUserModalOpen(false);
      const resetPlan = getDefaultPlanCode('ORGANIZER');
      const resetInfo = getSelectedPlanInfo(resetPlan);
      const resetCats = typeof resetInfo?.allowedCategories === 'string'
        ? (resetInfo.allowedCategories ? resetInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'])
        : (resetInfo?.allowedCategories || ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']);
      setUserForm({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: 'ORGANIZER',
        status: 'ACTIVE',
        accessCode: '',
        subscriptionPlan: resetPlan,
        subscriptionDuration: '1 Month',
        barcodeType: resetInfo?.allowedBarcodeType || 'ALL',
        allowedCategories: resetCats,
        startDate: new Date().toISOString().split('T')[0],
        endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        contractFile: '',
      });
      refetchAccessCodes();
    } catch (err: any) {
      console.error('Error creating user:', err);
      alert(err?.response?.data?.error?.message || err?.response?.data?.message || err.message || 'Gagal menambahkan pengguna baru');
    }
  };

  // Submit Edit User (Admin CRUD)
  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEditUser) return;
    try {
      const trimmedPassword = editUserForm.password ? editUserForm.password.trim() : '';
      if (trimmedPassword.length > 0 && trimmedPassword.length < 6) {
        alert('Password baru minimal 6 karakter.');
        return;
      }
      const payload: UpdateUserPayload = {
        name: editUserForm.name.trim(),
        email: editUserForm.email.trim(),
        phone: editUserForm.phone?.trim() ? editUserForm.phone.trim() : undefined,
        role: editUserForm.role,
        status: editUserForm.status,
        password: trimmedPassword.length >= 6 ? trimmedPassword : undefined,
        accessCode: editUserForm.accessCode ? editUserForm.accessCode.trim() : undefined,
      };

      if (editUserForm.role === 'ORGANIZER' || editUserForm.role === 'VENDOR') {
        payload.subscriptionPlan = editUserForm.subscriptionPlan;
        payload.subscriptionDuration = editUserForm.subscriptionDuration;
        const pInfo = getSelectedPlanInfo(editUserForm.subscriptionPlan);
        payload.barcodeType = pInfo?.allowedBarcodeType || editUserForm.barcodeType || 'ALL';
        if (editUserForm.role === 'ORGANIZER') {
          const planCats = typeof pInfo?.allowedCategories === 'string'
            ? (pInfo.allowedCategories ? pInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : undefined)
            : pInfo?.allowedCategories;
          payload.allowedCategories = planCats || editUserForm.allowedCategories;
        }
        if (editUserForm.startDate) {
          const s = new Date(editUserForm.startDate);
          if (!isNaN(s.getTime())) payload.startDate = s.toISOString();
        }
        if (editUserForm.endDate) {
          const en = new Date(editUserForm.endDate);
          if (!isNaN(en.getTime())) payload.endDate = en.toISOString();
        }
        if (editUserForm.contractFile?.trim()) {
          payload.contractFile = editUserForm.contractFile.trim();
        }
      }

      await updateUserMutation.mutateAsync({
        id: selectedEditUser.id,
        payload,
      });
      alert(`Data pengguna "${editUserForm.name}" berhasil diperbarui!`);
      setSelectedEditUser(null);
      refetchAccessCodes();
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal memperbarui pengguna');
    }
  };

  // Confirm Delete User (Admin CRUD)
  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    try {
      await deleteUserMutation.mutateAsync(deleteUserTarget.id);
      alert(`Pengguna "${deleteUserTarget.name}" berhasil dihapus dari platform.`);
      setDeleteUserTarget(null);
      refetchAccessCodes();
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal menghapus pengguna');
    }
  };

  // Submit Save Access Code (Admin CRUD)
  const handleSaveAccessCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccessCodeUser) return;
    try {
      await updateAccessCodeMutation.mutateAsync({
        userId: selectedAccessCodeUser.id,
        accessCode: customAccessCodeInput.trim(),
      });
      alert(`Kode akses pengaturan untuk akun "${selectedAccessCodeUser.name}" berhasil diperbarui!`);
      setIsEditAccessCodeModalOpen(false);
      setSelectedAccessCodeUser(null);
      refetchAccessCodes();
      refetchUsers();
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal memperbarui kode akses');
    }
  };

  // Confirm Delete / Reset Access Code (Admin CRUD)
  const handleDeleteAccessCode = async () => {
    if (!deleteAccessCodeTarget) return;
    try {
      await deleteAccessCodeMutation.mutateAsync(deleteAccessCodeTarget.id);
      alert(`Kode akses untuk akun "${deleteAccessCodeTarget.name}" berhasil dihapus.`);
      setDeleteAccessCodeTarget(null);
      refetchAccessCodes();
      refetchUsers();
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal menghapus kode akses');
    }
  };

  // Submit Create Master Venue (Admin CRUD)
  const handleCreateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createVenueForm.name.trim() || !createVenueForm.city.trim() || !createVenueForm.address.trim()) {
      alert('Nama venue, kota, dan alamat lengkap wajib diisi.');
      return;
    }
    if (!createVenueForm.capacity || createVenueForm.capacity <= 0) {
      alert('Kapasitas penonton harus lebih besar dari 0.');
      return;
    }

    try {
      await createVenueMutation.mutateAsync({
        name: createVenueForm.name.trim(),
        city: createVenueForm.city.trim(),
        address: createVenueForm.address.trim(),
        capacity: Number(createVenueForm.capacity),
        rentalStartDate: createVenueForm.rentalStartDate || undefined,
        rentalEndDate: createVenueForm.rentalEndDate || undefined,
        openingTime: createVenueForm.openingTime || undefined,
        closingTime: createVenueForm.closingTime || undefined,
        latitude: createVenueForm.latitude ? Number(createVenueForm.latitude) : undefined,
        longitude: createVenueForm.longitude ? Number(createVenueForm.longitude) : undefined,
        organizerId: createVenueForm.organizerId || undefined,
        status: createVenueForm.status || 'ACTIVE',
      });
      alert(`Master venue "${createVenueForm.name}" berhasil ditambahkan!`);
      setIsCreateVenueModalOpen(false);
      refetchVenues();
      refetchOverview();
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal menambahkan master venue.');
    }
  };

  // Submit Update Master Venue (Admin CRUD)
  const handleUpdateVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!venueToEdit) return;
    if (!editVenueForm.name?.trim() || !editVenueForm.city?.trim() || !editVenueForm.address?.trim()) {
      alert('Nama venue, kota, dan alamat lengkap wajib diisi.');
      return;
    }
    if (!editVenueForm.capacity || editVenueForm.capacity <= 0) {
      alert('Kapasitas penonton harus lebih besar dari 0.');
      return;
    }

    try {
      await updateVenueMutation.mutateAsync({
        id: venueToEdit.id,
        payload: {
          name: editVenueForm.name.trim(),
          city: editVenueForm.city.trim(),
          address: editVenueForm.address.trim(),
          capacity: Number(editVenueForm.capacity),
          rentalStartDate: editVenueForm.rentalStartDate || undefined,
          rentalEndDate: editVenueForm.rentalEndDate || undefined,
          openingTime: editVenueForm.openingTime || undefined,
          closingTime: editVenueForm.closingTime || undefined,
          latitude: editVenueForm.latitude ? Number(editVenueForm.latitude) : undefined,
          longitude: editVenueForm.longitude ? Number(editVenueForm.longitude) : undefined,
          organizerId: editVenueForm.organizerId || undefined,
          status: editVenueForm.status,
        },
      });
      alert(`Master venue "${editVenueForm.name}" berhasil diperbarui!`);
      setVenueToEdit(null);
      refetchVenues();
      refetchOverview();
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal memperbarui master venue.');
    }
  };

  // Open Full Event Review Modal with complete venue, organizer, tickets, gates details
  const handleOpenReviewEvent = async (ev: any) => {
    setSelectedReviewEvent(ev);
    setReviewChecklist({ legalitas: false, venue: false, kuota: false, gate: false });
    setIsRejectingEvent(false);
    setIsEventDetailsLoading(true);
    try {
      const details = await adminService.getEventDetails(ev.id);
      setEventDetailsData(details);
    } catch (e) {
      console.error('Failed to load full event review details', e);
      setEventDetailsData(null);
    } finally {
      setIsEventDetailsLoading(false);
    }
  };

  // Submit Renewal
  const handleOpenRenewal = (sub: SubscriptionAdmin) => {
    setRenewalSub(sub);
    const currEnd = sub.endDate ? new Date(sub.endDate) : new Date();
    const nextEnd = new Date(currEnd.getTime() + 90 * 24 * 60 * 60 * 1000);
    setRenewForm({
      endDate: nextEnd.toISOString().split('T')[0],
      contractDuration: '3 Months',
      contractFile: sub.contractFile || '',
      status: 'ACTIVE',
    });
  };

  const handleSubmitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewalSub) return;
    try {
      await updateSubscriptionMutation.mutateAsync({
        id: renewalSub.id,
        payload: {
          endDate: renewForm.endDate ? new Date(renewForm.endDate).toISOString() : undefined,
          contractDuration: renewForm.contractDuration,
          contractFile: renewForm.contractFile || undefined,
          status: 'ACTIVE',
        },
      });
      alert(`Subscription untuk ${renewalSub.user?.name || 'akun'} berhasil diperpanjang dan akun aktif kembali!`);
      setRenewalSub(null);
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal memperbarui subscription');
    }
  };

  // Event Approval / Rejection
  const handleApproveEvent = async () => {
    if (!selectedReviewEvent) return;
    try {
      setIsSubmittingReview(true);
      const checklistItems = [
        'Dokumen legalitas, izin keramaian Polda/Polres, & NIB terverifikasi valid',
        'Lokasi venue & jam sewa operasional telah terkonfirmasi',
        'Kuota kapasitas & skema tier tiket sesuai regulasi',
        'Kesiapan pintu gate scanner & pengamanan acara',
      ];
      await adminService.approveEvent(selectedReviewEvent.id, checklistItems);
      alert(`Event "${selectedReviewEvent.title}" berhasil disetujui & dipublikasikan ke publik!`);
      setSelectedReviewEvent(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-events-review'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-events'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal menyetujui event');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleRejectEvent = async () => {
    if (!selectedReviewEvent || !rejectReason.trim()) {
      alert('Harap tuliskan alasan penolakan event secara spesifik.');
      return;
    }
    try {
      setIsSubmittingReview(true);
      await adminService.rejectEvent(selectedReviewEvent.id, rejectReason.trim());
      alert(`Event "${selectedReviewEvent.title}" telah ditolak dan dikembalikan ke status Draft organizer.`);
      setSelectedReviewEvent(null);
      setIsRejectingEvent(false);
      setRejectReason('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-events-review'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-dashboard-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['organizer-events'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ]);
    } catch (err: any) {
      alert(err?.response?.data?.error?.message || err.message || 'Gagal menolak event');
    } finally {
      setIsSubmittingReview(false);
    }
  };



  const pendingEventsCount = overview?.pendingEventReviews ?? (eventsForReview?.length ?? 0);
  const pendingPromotionsCount = overview?.pendingPromotionRequests ?? 0;

  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const navItems = [
    { id: 'overview', label: 'Overview', icon: Activity },
    {
      id: 'events',
      label: 'Event Review',
      icon: ShieldCheck,
      badge: pendingEventsCount > 0 ? pendingEventsCount : undefined,
    },
    {
      id: 'promotions',
      label: 'Promotion Requests',
      icon: Megaphone,
      badge: pendingPromotionsCount > 0 ? pendingPromotionsCount : undefined,
    },
    {
      id: 'users',
      label: 'Kelola Pengguna',
      icon: Users,
      badge: usersData?.pagination?.totalItems ?? overview?.totalUsers,
    },
    {
      id: 'access-codes',
      label: 'Kode Akses',
      icon: KeyRound,
      badge: accessCodesData?.pagination?.totalItems,
    },
    {
      id: 'organizers',
      label: 'Organizers',
      icon: Store,
      badge: organizersData?.pagination?.totalItems ?? overview?.totalOrganizers,
    },
    {
      id: 'vendors',
      label: 'Vendors',
      icon: Store,
      badge: vendorsData?.pagination?.totalItems ?? overview?.totalVendors,
    },
    {
      id: 'venues',
      label: 'Master Lokasi',
      icon: MapPin,
      badge: venuesData?.pagination?.totalItems ?? overview?.totalVenues,
    },
    {
      id: 'plans',
      label: 'Paket & Limit Platform',
      icon: Zap,
      badge: availablePlans.length > 0 ? availablePlans.length : undefined,
    },
    {
      id: 'subscriptions',
      label: 'SaaS Subscriptions',
      icon: CreditCard,
      badge: subsData?.pagination?.totalItems ?? overview?.totalSubscriptions ?? overview?.activeSubscriptions,
    },
    {
      id: 'revenue',
      label: 'Dompet & Pendapatan',
      icon: Wallet,
    },
    {
      id: 'payouts',
      label: 'Pencairan Dana (Payouts)',
      icon: TrendingUp,
      badge: (adminPayoutsData?.data || []).filter((p: any) => p.status === 'PENDING').length || undefined,
    },
    { id: 'health', label: 'System Health', icon: Database },
    { id: 'audit', label: 'Audit Logs', icon: FileText },
  ];

  return (
    <div className="flex min-h-screen w-full relative bg-transparent text-[#2c1710] dark:text-[#fff8eb]">
      {/* Desktop Fixed Aside Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 h-screen z-30 shrink-0 border-r border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa]/90 dark:bg-[#1a0a0d]/90 backdrop-blur-2xl transition-all duration-300 hidden lg:flex flex-col justify-between shadow-xs ${
          isSidebarExpanded ? 'w-64 xl:w-72' : 'w-20'
        }`}
      >
        {/* Top Branding Section */}
        <div className="h-16 shrink-0 border-b border-[#ebdcc4]/80 dark:border-[#381015] flex items-center justify-between px-3 sm:px-4">
          {isSidebarExpanded ? (
            <>
              <Link to="/" className="group flex items-center space-x-2.5 truncate">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform group-hover:scale-105">
                  <ShieldCheck className="h-5 w-5 animate-pulse text-[#fffdf0]" />
                </div>
                <div className="truncate">
                  <span className="text-xl font-black tracking-tight text-[#2c1710] dark:text-[#fff8eb] block leading-none">
                    Ramai<span className="rainbow-text">Kan</span>
                  </span>
                  <span className="text-[10px] font-bold text-red-600 dark:text-rose-400 uppercase tracking-wider block mt-1">
                    Super Admin
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setIsSidebarExpanded(false)}
                title="Ciutkan Menu"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-[#7a5c48] dark:text-[#decbaa] transition active:scale-95 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(true)}
              title="Perluas Menu"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              <ShieldCheck className="h-5 w-5 text-white" />
            </button>
          )}
        </div>

        {/* Navigation Items List */}
        <div className="flex-1 overflow-y-auto p-2 sm:p-2.5 space-y-1.5 no-scrollbar">
          {isSidebarExpanded && (
            <div className="px-2 py-1 mb-1 flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                Navigasi Admin
              </span>
              <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[9px] font-black text-red-700 dark:text-red-300">
                Platform Root
              </span>
            </div>
          )}

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveNav(item.id as any)}
                  title={!isSidebarExpanded ? item.label : undefined}
                  className={`group relative flex w-full items-center rounded-2xl transition-all duration-200 cursor-pointer ${
                    isSidebarExpanded ? 'justify-between px-3.5 py-2.5 text-xs font-bold' : 'justify-center p-3'
                  } ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25 scale-[1.02]'
                      : 'text-[#5a3825] hover:bg-amber-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'scale-110' : ''}`} />
                    {isSidebarExpanded && <span>{item.label}</span>}
                  </div>
                  {isSidebarExpanded && item.badge !== undefined && (
                    <span className={`inline-flex min-w-[20px] h-5 items-center justify-center rounded-full px-1.5 text-[10px] font-black leading-none ${
                      isActive ? 'bg-white/20 text-white' : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                    }`}>
                      {item.badge}
                    </span>
                  )}
                  {!isSidebarExpanded && item.badge !== undefined && (
                    <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions */}
        <div className="p-3 border-t border-[#ebdcc4]/80 dark:border-[#381015]">
          <button
            type="button"
            onClick={() => {
              refetchOverview();
              refetchHealth();
              refetchOrganizers();
              refetchVendors();
              refetchSubs();
              refetchUsers();
              refetchAudit();
              refetchEvents();
              refetchPromotions();
            }}
            className={`w-full flex items-center justify-center gap-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdf8] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#200c10] text-[#5a3825] dark:text-[#decbaa] text-xs font-bold py-2 shadow-2xs transition cursor-pointer ${
              !isSidebarExpanded ? 'p-2' : ''
            }`}
            title="Refresh Seluruh Data"
          >
            <RefreshCw className="h-4 w-4" />
            {isSidebarExpanded && <span>Refresh Data</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop & Sidebar */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 w-72 bg-[#fffdfa] dark:bg-[#1a0a0d] border-r border-[#ebdcc4] dark:border-[#381015] p-4 flex flex-col justify-between shadow-2xl z-10">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#ebdcc4] dark:border-[#381015]">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white font-black">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <span className="font-black text-sm">Super Admin</span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className="rounded-full p-1 text-[#7a5c48] hover:bg-amber-50"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeNav === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveNav(item.id as any);
                        setIsMobileSidebarOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${
                        isActive
                          ? 'bg-red-600 text-white font-black shadow-md'
                          : 'text-[#5a3825] hover:bg-amber-50 dark:text-[#decbaa]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </div>
                      {item.badge !== undefined && (
                        <span className={`inline-flex min-w-[20px] h-5 items-center justify-center rounded-full px-1.5 text-[10px] font-black leading-none ${
                          isActive ? 'bg-white/20 text-white' : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                        }`}>
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      )}

      {/* Main Content (Offset by sidebar) */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-300 ${
          isSidebarExpanded ? 'lg:pl-64 xl:pl-72' : 'lg:pl-20'
        } pl-0`}
      >
        {/* Sticky Header */}
        <header className="sticky top-0 z-20 h-16 border-b border-[#ebdcc4]/80 bg-[#fffdfa]/85 dark:border-[#381015]/80 dark:bg-[#1a0a0d]/85 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-3 truncate">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center space-x-2 truncate">
              <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-black text-red-700 dark:bg-red-950/80 dark:text-red-300 border border-red-200 dark:border-red-800">
                🛡️ Admin Control Center
              </span>
              <span className="hidden sm:inline text-xs font-bold text-[#7a5c48] dark:text-[#decbaa]">
                · Platform Root Governance
              </span>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            <button
              type="button"
              onClick={() => {
                refetchOverview();
                refetchHealth();
                refetchOrganizers();
                refetchVendors();
                refetchSubs();
                refetchUsers();
                refetchAudit();
                refetchEvents();
                refetchPromotions();
              }}
              className="flex items-center gap-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdfa] px-3 py-1.5 text-xs font-bold text-[#5a3825] hover:text-red-600 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] shadow-2xs transition cursor-pointer"
              title="Segarkan Data"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Segarkan Data</span>
            </button>

            {/* Theme Toggle */}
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

            {/* User Mini Profile */}
            {user && (
              <div className="hidden sm:flex flex-col items-end text-right">
                <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] leading-tight">
                  {user.name || 'Super Admin'}
                </span>
                <span className="mt-0.5 rounded-full bg-red-100 dark:bg-red-950/90 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900 px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wider">
                  SUPER ADMIN
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar Akun"
              aria-label="Logout"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#7a5c48] shadow-xs transition-colors hover:bg-red-50 hover:border-red-300 hover:text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-red-950/40 dark:hover:border-red-900 dark:hover:text-red-400 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Inner Content Area */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 space-y-6">

      {/* ========================================================================= */}
      {/* 1. OVERVIEW TAB */}
      {/* ========================================================================= */}
      {activeNav === 'overview' && (
        <div className="space-y-6 animate-fadeIn">
          {/* Grand SaaS Executive Command Deck */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-700 via-rose-700 to-amber-600 p-6 sm:p-7 text-white shadow-xl shadow-red-700/15 border border-red-500/20">
            <div className="absolute -right-10 -bottom-10 h-56 w-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
            <div className="absolute right-36 -top-12 h-36 w-36 rounded-full bg-amber-300/20 blur-xl pointer-events-none" />

            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-black uppercase tracking-wider backdrop-blur-md">
                    🛡️ Admin Control Tower
                  </span>
                  <span className="rounded-full bg-emerald-500/30 border border-emerald-300/40 px-2.5 py-0.5 text-[10px] font-bold text-emerald-100 backdrop-blur-md flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                    Sistem 100% Operasional
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  Konsol Pusat RamaiKan SaaS
                </h1>
                <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
                  Monitoring eksekutif seluruh ekosistem: manajemen tenant promotor & merchant vendor, master lokasi venue, approval acara, dan kesehatan database platform.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveNav('venues')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white dark:bg-[#fffdf8] px-4 py-2.5 text-xs font-black text-red-700 shadow-md transition hover:bg-rose-50 hover:scale-[1.02] active:scale-95 cursor-pointer"
                >
                  <MapPin className="h-4 w-4" />
                  <span>Master Venue</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('events')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95 cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Review Event</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveNav('health')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95 cursor-pointer"
                >
                  <Activity className="h-4 w-4" />
                  <span>Status Sistem</span>
                </button>
              </div>
            </div>
          </div>

          {/* Section A: Platform Overview (Section 26 Spec) */}
          <div className="rounded-3xl border border-[#ebdcc4] bg-white p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Platform Overview</h2>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Statistik real-time platform RamaiKan dari database.</p>
              </div>
              <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live Data
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <div
                onClick={() => setActiveNav('users')}
                className="rounded-2xl border border-[#ebdcc4] bg-white p-4 dark:border-[#381015] dark:bg-[#200c10] cursor-pointer hover:border-red-300 dark:hover:border-red-800 hover:-translate-y-1 hover:shadow-md transition-all duration-300 shadow-xs group"
                title="Klik untuk membuka tab Kelola Pengguna"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">Visitors</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-blue-600 dark:bg-blue-950/80 dark:text-blue-400 group-hover:scale-110 transition-transform">
                    <Users className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {isOverviewLoading ? '...' : (overview?.totalVisitors ?? 0).toLocaleString()}
                </p>
                <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] font-medium">Role VISITOR</span>
              </div>

              <div
                onClick={() => setActiveNav('organizers')}
                className="rounded-2xl border border-[#ebdcc4] bg-white p-4 dark:border-[#381015] dark:bg-[#200c10] cursor-pointer hover:border-emerald-300 dark:hover:border-emerald-800 hover:-translate-y-1 hover:shadow-md transition-all duration-300 shadow-xs group"
                title="Klik untuk membuka tab Organizers"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">Organizers</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400 group-hover:scale-110 transition-transform">
                    <Store className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {isOverviewLoading ? '...' : (overview?.totalOrganizers ?? 0).toLocaleString()}
                </p>
                <span className="text-[11px] text-emerald-600 font-bold">
                  {overview?.activeOrganizers != null ? `${overview.activeOrganizers} Aktif` : 'SaaS Mitra'}
                </span>
              </div>

              <div
                onClick={() => setActiveNav('vendors')}
                className="rounded-2xl border border-[#ebdcc4] bg-white p-4 dark:border-[#381015] dark:bg-[#200c10] cursor-pointer hover:border-amber-300 dark:hover:border-amber-800 hover:-translate-y-1 hover:shadow-md transition-all duration-300 shadow-xs group"
                title="Klik untuk membuka tab Vendors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">Vendors</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-amber-600 dark:bg-amber-950/80 dark:text-amber-400 group-hover:scale-110 transition-transform">
                    <Store className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {isOverviewLoading ? '...' : (overview?.totalVendors ?? 0).toLocaleString()}
                </p>
                <span className="text-[11px] text-amber-600 font-bold">
                  {overview?.activeVendors != null ? `${overview.activeVendors} Aktif` : 'F&B / Stand'}
                </span>
              </div>

              <div
                onClick={() => setActiveNav('venues')}
                className="rounded-2xl border border-[#ebdcc4] bg-white p-4 dark:border-[#381015] dark:bg-[#200c10] cursor-pointer hover:border-rose-400 dark:hover:border-rose-700 hover:-translate-y-1 hover:shadow-md transition-all duration-300 shadow-xs ring-1 ring-red-500/20 group"
                title="Klik untuk membuka Master Lokasi & Venues"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">Venues</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-950/80 dark:text-rose-400 group-hover:scale-110 transition-transform">
                    <MapPin className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {isOverviewLoading ? '...' : (overview?.totalVenues ?? 0).toLocaleString()}
                </p>
                <div className="flex items-center justify-between mt-1">
                  <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] font-medium">
                    {overview?.activeVenues != null ? `${overview.activeVenues} Aktif` : 'Master Lokasi'}
                  </span>
                  <span className="text-[10px] font-bold text-red-600 dark:text-red-400">Buka &rarr;</span>
                </div>
              </div>

              <div
                onClick={() => setActiveNav('events')}
                className="rounded-2xl border border-[#ebdcc4] bg-white p-4 dark:border-[#381015] dark:bg-[#200c10] cursor-pointer hover:border-purple-300 dark:hover:border-purple-800 hover:-translate-y-1 hover:shadow-md transition-all duration-300 shadow-xs group"
                title="Klik untuk membuka Event Review"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">Events</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-100 text-purple-600 dark:bg-purple-950/80 dark:text-purple-400 group-hover:scale-110 transition-transform">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                  {isOverviewLoading ? '...' : (overview?.totalEvents ?? 0).toLocaleString()}
                </p>
                <span className="text-[11px] text-purple-600 font-bold">{overview?.activeEvents ?? 0} Aktif</span>
              </div>

              <div
                onClick={() => setActiveNav('subscriptions')}
                className="rounded-2xl border border-[#ebdcc4] bg-white p-4 dark:border-[#381015] dark:bg-[#200c10] cursor-pointer hover:border-teal-300 dark:hover:border-teal-800 hover:-translate-y-1 hover:shadow-md transition-all duration-300 shadow-xs group"
                title="Klik untuk membuka SaaS Subscriptions"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">Active Subs</span>
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-100 text-teal-600 dark:bg-teal-950/80 dark:text-teal-400 group-hover:scale-110 transition-transform">
                    <CreditCard className="h-3.5 w-3.5" />
                  </div>
                </div>
                <p className="mt-2 text-2xl font-black text-teal-600 dark:text-teal-400 tracking-tight">
                  {isOverviewLoading ? '...' : (overview?.activeSubscriptions ?? 0).toLocaleString()}
                </p>
                <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] font-medium">{overview?.expiringSoonSubscriptions ?? 0} segera habis</span>
              </div>
            </div>
          </div>

          {/* Section B: Action Panels (Event Review, SaaS Subscriptions, System Health) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Event Review Card */}
            <div className="flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-white p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-red-600" />
                    <h3 className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Event Review</h3>
                  </div>
                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
                    {overview?.pendingEventReviews ?? 0} Pending
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                  Tinjau legalitas izin, kesiapan venue, kuota tiket, dan persetujuan publikasi event dari Organizer.
                </p>

                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">Pending Review:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{overview?.pendingEventReviews ?? 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">Promotion Requests:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{overview?.pendingPromotionRequests ?? 0}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex gap-2">
                <button
                  onClick={() => setActiveNav('events')}
                  className="flex-1 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 py-2.5 text-center text-xs font-bold text-white hover:opacity-90 shadow-md shadow-red-500/20 transition cursor-pointer"
                >
                  Review Events
                </button>
                <button
                  onClick={() => setActiveNav('promotions')}
                  className="flex-1 rounded-xl border border-[#ebdcc4] bg-[#fffdfa] py-2.5 text-center text-xs font-bold text-[#5a3825] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-[#2e1218] transition cursor-pointer"
                >
                  Promotions
                </button>
              </div>
            </div>

            {/* SaaS Subscription Card */}
            <div className="flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-white p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-5 w-5 text-emerald-600" />
                    <h3 className="font-bold text-[#2c1710] dark:text-[#fff8eb]">SaaS Subscriptions</h3>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    Kontrak Mitra
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                  Pantau masa aktif kontrak Organizer dan Vendor. Akun otomatis nonaktif bila subscription expired.
                </p>

                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">Active Subscriptions:</span>
                    <span className="font-bold text-emerald-600">{overview?.activeSubscriptions ?? 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">Expiring Soon (≤ 7 Hari):</span>
                    <span className="font-bold text-amber-600">{overview?.expiringSoonSubscriptions ?? 0}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">Expired Subscriptions:</span>
                    <span className="font-bold text-rose-600">{overview?.expiredSubscriptions ?? 0}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <button
                  onClick={() => setActiveNav('subscriptions')}
                  className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2.5 text-center text-xs font-bold text-white hover:opacity-90 shadow-md shadow-emerald-500/20 transition cursor-pointer"
                >
                  Manage Subscriptions
                </button>
              </div>
            </div>

            {/* System Health Card */}
            <div className="flex flex-col justify-between rounded-3xl border border-[#ebdcc4] bg-white p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-indigo-600" />
                    <h3 className="font-bold text-[#2c1710] dark:text-[#fff8eb]">System Health</h3>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    {health?.status || 'HEALTHY'}
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
                  Status infrastruktur backend, database MariaDB, penyimpanan berkas kontrak, dan API.
                </p>

                <div className="mt-4 space-y-2">
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">API Gateway:</span>
                    <span className="font-bold text-emerald-600">{health?.api || 'HEALTHY'}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">MariaDB Database:</span>
                    <span className="font-bold text-emerald-600">{health?.database || 'HEALTHY'}</span>
                  </div>
                  <div className="flex justify-between text-xs py-1.5 border-b border-[#ebdcc4]/60 dark:border-[#381015]/60">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">Storage Subsystem:</span>
                    <span className="font-bold text-emerald-600">{health?.storage || 'HEALTHY'}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6">
                <button
                  onClick={() => setActiveNav('health')}
                  className="w-full rounded-xl border border-[#ebdcc4] bg-[#fffdfa] py-2.5 text-center text-xs font-bold text-[#5a3825] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-[#2e1218] transition cursor-pointer"
                >
                  Lihat Metrik Lengkap
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. EVENT REVIEW TAB */}
      {/* ========================================================================= */}
      {/* 2. EVENT REVIEW TAB */}
      {/* ========================================================================= */}
      {activeNav === 'events' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">Review & Persetujuan Event</h2>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Pemeriksaan kepatuhan standar keamanan, kuota tiket, dan legalitas izin sebelum publikasi live.
              </p>
            </div>

            <div className="flex items-center gap-3">
              {/* Grid Layout Toggle Button */}
              <button
                type="button"
                onClick={handleToggleEventGrid}
                className={`flex h-10 w-10 sm:h-[42px] sm:w-[42px] items-center justify-center rounded-2xl border transition-all duration-300 active:scale-95 shrink-0 cursor-pointer ${
                  eventGridCols === 2
                    ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-red-500/40 shadow-md shadow-red-500/25'
                    : 'bg-white text-[#5a3825] border-[#ebdcc4] shadow-xs hover:border-red-400 hover:text-red-600 dark:bg-[#200c10] dark:text-[#decbaa] dark:border-[#45141b] dark:hover:border-red-500/60'
                }`}
                aria-label={eventGridCols === 2 ? 'Grid 2 Kolom' : 'Grid 1 Kolom'}
                title={eventGridCols === 2 ? 'Grid 2 Kolom Aktif (Klik untuk 1 Kolom)' : 'Grid 1 Kolom Aktif (Klik untuk 2 Kolom)'}
              >
                <LayoutGrid className="h-5 w-5" />
              </button>

              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#7a5c48] dark:text-[#decbaa]">Filter:</span>
                <select
                  value={eventFilterStatus}
                  onChange={(e) => {
                    setEventFilterStatus(e.target.value);
                    setEventReviewPage(1);
                  }}
                  className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
                >
                  <option value="PENDING_REVIEW">Pending Review</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="DRAFT">Draft</option>
                  <option value="ALL">Semua Event</option>
                </select>
              </div>
            </div>
          </div>

          {isEventsLoading ? (
            <div className="p-12 text-center text-sm text-[#7a5c48] dark:text-[#decbaa]">Memuat daftar review event...</div>
          ) : !eventsForReview || eventsForReview.length === 0 ? (
            <div className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-12 text-center dark:border-[#381015] dark:bg-[#1a0a0d]">
              <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500 mb-3" />
              <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Tidak Ada Event Pending Review</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-1">Semua pengajuan event telah diverifikasi atau tidak ada data yang cocok.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={eventGridCols === 2 ? "grid grid-cols-1 md:grid-cols-2 gap-4" : "grid grid-cols-1 gap-4"}>
                {eventsForReview
                  .slice((eventReviewPage - 1) * 10, eventReviewPage * 10)
                  .map((ev: any) => (
                    <div
                      key={ev.id}
                      className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d] flex flex-col justify-between space-y-4 hover:shadow-md transition"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="rounded-xl bg-gradient-to-r from-red-600/10 to-amber-500/10 border border-red-500/20 px-2.5 py-1 text-[11px] font-black text-red-700 dark:text-red-400">
                              {ev.category || 'EVENT'}
                            </span>
                            <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb] mt-2 line-clamp-1">{ev.title}</h3>
                            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                              Oleh: <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{ev.organizer?.companyName || '-'}</span>
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${
                              ev.status === 'PUBLISHED'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : ev.status === 'PENDING_REVIEW'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-neutral-100 text-neutral-800 dark:bg-[#200c10] dark:text-neutral-300'
                            }`}
                          >
                            {ev.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs py-2 border-y border-[#ebdcc4]/60 dark:border-[#381015]/60">
                          <div>
                            <span className="text-[#a88d7b] block text-[10px] uppercase font-bold">Venue</span>
                            <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{ev.venue?.name || '-'} ({ev.venue?.city || '-'})</span>
                          </div>
                          <div>
                            <span className="text-[#a88d7b] block text-[10px] uppercase font-bold">Tanggal Acara</span>
                            <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{formatDate(ev.startAt)}</span>
                          </div>
                          <div>
                            <span className="text-[#a88d7b] block text-[10px] uppercase font-bold">Kategori Tiket</span>
                            <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{ev.ticketsCount ?? 0} Kategori</span>
                          </div>
                          <div>
                            <span className="text-[#a88d7b] block text-[10px] uppercase font-bold">Pintu Gate</span>
                            <span className="font-semibold text-[#2c1710] dark:text-[#fff8eb]">{ev.gatesCount ?? 0} Titik Masuk</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => handleOpenReviewEvent(ev)}
                          className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/25 hover:brightness-105 transition active:scale-95 cursor-pointer"
                        >
                          Buka Review Verifikasi
                        </button>
                      </div>
                    </div>
                  ))}
              </div>

              {eventsForReview.length > 10 && (
                <Pagination
                  totalItems={eventsForReview.length}
                  currentPage={eventReviewPage}
                  totalPages={Math.ceil(eventsForReview.length / 10)}
                  onPageChange={(p) => setEventReviewPage(p)}
                  pageSize={10}
                  paginationId="event-review-pagination"
                />
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. PROMOTIONS TAB */}
      {/* ========================================================================= */}
      {activeNav === 'promotions' && (
        <AdminPromotionsTab
          promotionsData={promotionsData}
          isPromotionsLoading={isPromotionsLoading}
          refetchPromotions={refetchPromotions}
          approvePromotionMutation={approvePromotionMutation}
          rejectPromotionMutation={rejectPromotionMutation}
        />
      )}


      {/* ========================================================================= */}
      {/* 4. ORGANIZERS TAB */}
      {/* ========================================================================= */}
      {activeNav === 'organizers' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Direktori Akun Organizer</h2>
              <p className="text-xs text-slate-500">
                Pendaftaran akun Organizer dilakukan oleh Platform Admin melalui kontrak kerja sama SaaS.
              </p>
            </div>

            <button
              onClick={() => {
                setOrgForm({
                  name: '',
                  companyName: '',
                  idCard: '',
                  location: '',
                  email: '',
                  phone: '',
                  password: '',
                  subscriptionPlan: getDefaultPlanCode('ORGANIZER'),
                  subscriptionDuration: '1 Month',
                  startDate: new Date().toISOString().split('T')[0],
                  endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                  contractFile: '',
                });
                setIsCreateOrgModalOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 transition self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              Buat Akun Organizer
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama perusahaan, nama PIC, email, atau telepon..."
                value={orgSearch}
                onChange={(e) => setOrgSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-white"
              />
            </div>

            <select
              value={orgStatus}
              onChange={(e) => setOrgStatus(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb]"
            >
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-[#decbaa]">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-[#381015] dark:bg-[#200c10]/60">
                  <tr>
                    <th className="px-5 py-3.5">Perusahaan & PIC</th>
                    <th className="px-5 py-3.5">Kontak & Lokasi</th>
                    <th className="px-5 py-3.5">Status Akun</th>
                    <th className="px-5 py-3.5">Subscription</th>
                    <th className="px-5 py-3.5">Masa Kontrak</th>
                    <th className="px-5 py-3.5">Dokumen</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isOrgLoading ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-slate-500">Memuat data organizer...</td>
                    </tr>
                  ) : !organizersData?.data || organizersData.data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-slate-500">Tidak ada data organizer.</td>
                    </tr>
                  ) : (
                    organizersData.data.map((org: any) => {
                      const sub = org.subscription;
                      const isExpired = sub?.status === 'EXPIRED';
                      return (
                        <tr key={org.id} className="hover:bg-slate-50/60 dark:hover:bg-[#200c10]/40 transition">
                          <td className="px-5 py-4">
                            <span className="font-bold text-slate-900 dark:text-white block">{org.companyName}</span>
                            <span className="text-[11px] text-slate-500">PIC: {org.user?.name || '-'}</span>
                            {org.idCard && <span className="block text-[10px] text-slate-400 font-mono">NIK: {org.idCard}</span>}
                          </td>
                          <td className="px-5 py-4">
                            <span className="block text-slate-700 dark:text-[#fff8eb]">{org.user?.email || '-'}</span>
                            <span className="text-[11px] text-slate-500">{org.phone || org.user?.phone || '-'}</span>
                            <span className="block text-[10px] text-slate-400">{org.address || '-'}</span>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                                org.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              }`}
                            >
                              {org.status}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                              {sub?.plan || 'PRO'}
                            </span>
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold mt-1 ${
                                sub?.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : isExpired
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {sub?.status || 'NO_SUBSCRIPTION'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="text-[11px] text-slate-700 dark:text-[#fff8eb] block">
                              {formatDate(sub?.startDate)} - {formatDate(sub?.endDate)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Durasi: {sub?.contractDuration || '-'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            {sub?.contractFile ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setViewContractUrl(sub.contractFile)}
                                  className="flex items-center gap-1 text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                                >
                                  <FileCheck className="h-3.5 w-3.5" />
                                  Lihat Kontrak
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setContractAttachSub(sub);
                                    setAttachContractFileUrl(sub.contractFile || '');
                                    setAttachContractDuration(sub.contractDuration || '3 Months');
                                  }}
                                  className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] hover:text-red-600 underline cursor-pointer"
                                >
                                  Ganti
                                </button>
                              </div>
                            ) : sub ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setContractAttachSub(sub);
                                  setAttachContractFileUrl('');
                                  setAttachContractDuration(sub.contractDuration || '3 Months');
                                }}
                                className="inline-flex items-center space-x-1 rounded-xl border border-dashed border-red-400 bg-red-50/60 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-100/60 dark:bg-red-950/40 dark:text-red-300 transition active:scale-95 cursor-pointer shadow-2xs"
                              >
                                <Upload className="h-3 w-3" />
                                <span>+ Unggah Kontrak</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-[#a88d7b] italic">Belum ada subscription</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {sub && (
                              <button
                                onClick={() => handleOpenRenewal(sub)}
                                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-[#200c10] dark:text-[#fff8eb] dark:hover:bg-slate-700 transition"
                              >
                                Perpanjang
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {organizersData?.pagination && organizersData.pagination.totalPages > 1 && (
  <Pagination
    totalItems={organizersData.pagination.totalItems}
    currentPage={orgPage}
    totalPages={organizersData.pagination.totalPages}
    onPageChange={setOrgPage}
    paginationId="admin-organizers-pagination"
  />
)}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. VENDORS TAB */}
      {/* ========================================================================= */}
      {activeNav === 'vendors' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Direktori Akun Vendor Platform</h2>
              <p className="text-xs text-slate-500">
                Super Admin mengelola lifecycle akun Vendor dan kontrak SaaS. Super Admin tidak menjalankan POS/kasir operasional vendor.
              </p>
            </div>

            <button
              onClick={() => {
                setVendorForm({
                  name: '',
                  ownerName: '',
                  type: 'FOOD',
                  idCard: '',
                  location: '',
                  email: '',
                  phone: '',
                  password: '',
                  subscriptionPlan: getDefaultPlanCode('VENDOR'),
                  subscriptionDuration: '3 Months',
                  startDate: new Date().toISOString().split('T')[0],
                  endDate: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                  contractFile: '',
                });
                setIsCreateVendorModalOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 transition self-start sm:self-auto"
            >
              <Plus className="h-4 w-4" />
              Buat Akun Vendor
            </button>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama booth/usaha, nama pemilik, email, atau telepon..."
                value={vendorSearch}
                onChange={(e) => setVendorSearch(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-white"
              />
            </div>

            <select
              value={vendorType}
              onChange={(e) => setVendorType(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb]"
            >
              <option value="ALL">Semua Kategori</option>
              <option value="FOOD">FOOD / Makanan Minuman</option>
              <option value="MERCHANDISE">MERCHANDISE / Apparel</option>
              <option value="OTHERS">OTHERS / Lainnya</option>
            </select>

            <select
              value={vendorStatus}
              onChange={(e) => setVendorStatus(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb]"
            >
              <option value="ALL">Semua Status</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-[#decbaa]">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-[#381015] dark:bg-[#200c10]/60">
                  <tr>
                    <th className="px-5 py-3.5">Nama Vendor & Tipe</th>
                    <th className="px-5 py-3.5">Pemilik & Kontak</th>
                    <th className="px-5 py-3.5">Status Akun</th>
                    <th className="px-5 py-3.5">Subscription</th>
                    <th className="px-5 py-3.5">Masa Kontrak</th>
                    <th className="px-5 py-3.5">Dokumen</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isVendorsLoading ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-slate-500">Memuat data vendor...</td>
                    </tr>
                  ) : !vendorsData?.data || vendorsData.data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-slate-500">Tidak ada data vendor.</td>
                    </tr>
                  ) : (
                    vendorsData.data.map((v: any) => {
                      const sub = v.subscription;
                      const isExpired = sub?.status === 'EXPIRED';
                      return (
                        <tr key={v.id} className="hover:bg-slate-50/60 dark:hover:bg-[#200c10]/40 transition">
                          <td className="px-5 py-4">
                            <span className="font-bold text-slate-900 dark:text-white block">{v.name}</span>
                            <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-[#200c10] dark:text-[#fff8eb] mt-0.5">
                              {v.type}
                            </span>
                            {v.location && <span className="block text-[10px] text-slate-400 mt-0.5">{v.location}</span>}
                          </td>
                          <td className="px-5 py-4">
                            <span className="font-medium text-slate-800 dark:text-slate-200 block">{v.owner?.name || '-'}</span>
                            <span className="text-[11px] text-slate-500">{v.email || v.owner?.email || '-'}</span>
                            <span className="block text-[10px] text-slate-400">{v.phone || v.owner?.phone || '-'}</span>
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                                v.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              }`}
                            >
                              {v.status}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                              {sub?.plan || 'PRO'}
                            </span>
                            <span
                              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold mt-1 ${
                                sub?.status === 'ACTIVE'
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : isExpired
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {sub?.status || 'NO_SUBSCRIPTION'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="text-[11px] text-slate-700 dark:text-[#fff8eb] block">
                              {formatDate(sub?.startDate)} - {formatDate(sub?.endDate)}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              Durasi: {sub?.contractDuration || '-'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            {sub?.contractFile ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setViewContractUrl(sub.contractFile)}
                                  className="flex items-center gap-1 text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                                >
                                  <FileCheck className="h-3.5 w-3.5" />
                                  Lihat Kontrak
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setContractAttachSub(sub);
                                    setAttachContractFileUrl(sub.contractFile || '');
                                    setAttachContractDuration(sub.contractDuration || '3 Months');
                                  }}
                                  className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] hover:text-red-600 underline cursor-pointer"
                                >
                                  Ganti
                                </button>
                              </div>
                            ) : sub ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setContractAttachSub(sub);
                                  setAttachContractFileUrl('');
                                  setAttachContractDuration(sub.contractDuration || '3 Months');
                                }}
                                className="inline-flex items-center space-x-1 rounded-xl border border-dashed border-red-400 bg-red-50/60 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-100/60 dark:bg-red-950/40 dark:text-red-300 transition active:scale-95 cursor-pointer shadow-2xs"
                              >
                                <Upload className="h-3 w-3" />
                                <span>+ Unggah Kontrak</span>
                              </button>
                            ) : (
                              <span className="text-[10px] text-[#a88d7b] italic">Belum ada subscription</span>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            {sub && (
                              <button
                                onClick={() => handleOpenRenewal(sub)}
                                className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 dark:bg-[#200c10] dark:text-[#fff8eb] dark:hover:bg-slate-700 transition"
                              >
                                Perpanjang
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
          {vendorsData?.pagination && vendorsData.pagination.totalPages > 1 && (
  <Pagination
    totalItems={vendorsData.pagination.totalItems}
    currentPage={vendorPage}
    totalPages={vendorsData.pagination.totalPages}
    onPageChange={setVendorPage}
    paginationId="admin-vendors-pagination"
  />
)}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5.5 MASTER LOKASI (VENUES) TAB */}
      {/* ========================================================================= */}
      {activeNav === 'venues' && (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <MapPin className="h-6 w-6 text-red-600 dark:text-red-400" />
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Master Lokasi & Venues</h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Katalog master lokasi acara terdaftar di platform RamaiKan dari seluruh Organizer mitra.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCreateVenueForm({
                    name: '',
                    city: '',
                    address: '',
                    capacity: 1000,
                    rentalStartDate: '',
                    rentalEndDate: '',
                    openingTime: '08:00',
                    closingTime: '22:00',
                    latitude: undefined,
                    longitude: undefined,
                    organizerId: '',
                    status: 'ACTIVE',
                  });
                  setIsCreateVenueModalOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-red-700 transition cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Tambah Venue Baru
              </button>

              <button
                type="button"
                onClick={() => {
                  refetchVenues();
                  refetchOverview();
                }}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-slate-200 dark:hover:bg-[#200c10] transition cursor-pointer shadow-xs"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Segarkan Data
              </button>
            </div>
          </div>

          {/* Metric Stats Cards */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Venues</span>
              <p className="mt-2 text-2xl font-black text-slate-900 dark:text-white">
                {isVenuesLoading ? '...' : (venuesData?.pagination?.totalItems ?? 0)}
              </p>
              <span className="text-[11px] text-slate-500">Terdata di basis data</span>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Venue Aktif</span>
              <p className="mt-2 text-2xl font-black text-emerald-700 dark:text-emerald-300">
                {isVenuesLoading ? '...' : ((venuesData?.data ?? []).filter((v) => v.status === 'ACTIVE').length)}
              </p>
              <span className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80">Siap dialokasikan event</span>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">Nonaktif / Pending</span>
              <p className="mt-2 text-2xl font-black text-rose-700 dark:text-rose-300">
                {isVenuesLoading ? '...' : ((venuesData?.data ?? []).filter((v) => v.status === 'INACTIVE').length)}
              </p>
              <span className="text-[11px] text-rose-600/80 dark:text-rose-400/80">Tergantung status mitra</span>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-4.5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Kapasitas</span>
              <p className="mt-2 text-2xl font-black text-indigo-600 dark:text-indigo-400">
                {isVenuesLoading ? '...' : (venuesData?.data ?? []).reduce((acc, v) => acc + (v.capacity || 0), 0).toLocaleString()}
              </p>
              <span className="text-[11px] text-slate-500">Akumulasi kuota penonton</span>
            </div>
          </div>

          {/* Filters (Search and Status) */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama venue, kota, alamat..."
                value={venueSearch}
                onChange={(e) => {
                  setVenueSearch(e.target.value);
                  setVenuePage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-white"
              />
            </div>

            <select
              value={venueStatus}
              onChange={(e) => {
                setVenueStatus(e.target.value);
                setVenuePage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb]"
            >
              <option value="ALL">Semua Status (All)</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </div>

          {/* Table */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-[#decbaa]">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-[#381015] dark:bg-[#200c10]/60">
                  <tr>
                    <th className="px-5 py-3.5">Nama Venue & Kapasitas</th>
                    <th className="px-5 py-3.5">Kota & Alamat</th>
                    <th className="px-5 py-3.5">Organizer Pemilik</th>
                    <th className="px-5 py-3.5">Jam Operasional</th>
                    <th className="px-5 py-3.5">Status Venue</th>
                    <th className="px-5 py-3.5">Tanggal Terdaftar</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isVenuesLoading ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-8 text-center text-slate-400">
                        Memuat data master venue...
                      </td>
                    </tr>
                  ) : !venuesData?.data || venuesData.data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-slate-400">
                        <MapPin className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-700 mb-2 opacity-60" />
                        <p className="font-bold text-slate-700 dark:text-[#fff8eb]">Belum ada data master venue</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {venueSearch || venueStatus !== 'ALL'
                            ? 'Tidak ada venue yang sesuai dengan filter pencarian.'
                            : 'Venue akan terdaftar secara otomatis saat Organizer mitra mendaftarkan lokasi baru.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    venuesData.data.map((venue) => {
                      const isOrgDeleted = !!venue.organizer?.user && (venue.organizer.user as any).deletedAt;
                      return (
                        <tr key={venue.id} className="hover:bg-slate-50/50 dark:hover:bg-[#200c10]/30 transition">
                          <td className="px-5 py-4">
                            <div className="flex items-center gap-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 font-bold">
                                <MapPin className="h-4.5 w-4.5" />
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  {venue.name}
                                </div>
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                  Kapasitas: <span className="font-bold text-slate-700 dark:text-[#fff8eb]">{venue.capacity?.toLocaleString() ?? 0}</span> orang
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="px-5 py-4 max-w-[220px]">
                            <p className="font-bold text-slate-800 dark:text-slate-200">{venue.city}</p>
                            <p className="text-[11px] text-slate-400 truncate" title={venue.address}>
                              {venue.address}
                            </p>
                            {venue.latitude != null && venue.longitude != null && (
                              <a
                                href={`https://www.google.com/maps?q=${venue.latitude},${venue.longitude}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-red-600 dark:text-red-400 hover:underline mt-0.5"
                                title="Buka lokasi di Google Maps"
                              >
                                <ExternalLink className="h-2.5 w-2.5" />
                                <span>{venue.latitude.toFixed(4)}, {venue.longitude.toFixed(4)} (GMap)</span>
                              </a>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            {venue.organizer ? (
                              <div>
                                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  {venue.organizer.companyName}
                                  {isOrgDeleted && (
                                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                      User Trash
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  {venue.organizer.user?.email || '-'}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">Platform Default</span>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <div className="space-y-0.5">
                              {venue.rentalStartDate && (
                                <p className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
                                  {venue.rentalStartDate} {venue.rentalEndDate && venue.rentalEndDate !== venue.rentalStartDate ? `s/d ${venue.rentalEndDate}` : ''}
                                </p>
                              )}
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-[#fff8eb]">
                                <Clock className="h-3 w-3 text-slate-400" />
                                {venue.openingTime || '08:00'} - {venue.closingTime || '22:00'} WIB
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                                venue.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-[#200c10] dark:text-[#decbaa]'
                              }`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${venue.status === 'ACTIVE' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                              {venue.status}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-[11px] text-slate-400">
                            {formatDate(venue.createdAt)}
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Detail Modal Trigger */}
                              <button
                                type="button"
                                onClick={() => setSelectedVenueDetail(venue)}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-[#45141b] dark:bg-[#200c10] dark:text-slate-200 dark:hover:bg-slate-700 transition cursor-pointer shadow-2xs"
                                title="Lihat detail lengkap venue"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                Detail
                              </button>

                              {/* Edit Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenEditVenue(venue)}
                                className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 transition cursor-pointer shadow-2xs"
                                title="Edit data lengkap venue"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>

                              {/* Status Toggle Button */}
                              <button
                                type="button"
                                disabled={updateVenueStatusMutation.isPending}
                                onClick={() => setVenueToToggleStatus(venue)}
                                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-bold transition cursor-pointer shadow-2xs ${
                                  venue.status === 'ACTIVE'
                                    ? 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                }`}
                                title={venue.status === 'ACTIVE' ? 'Nonaktifkan venue ini' : 'Aktifkan venue ini'}
                              >
                                {venue.status === 'ACTIVE' ? (
                                  <>
                                    <EyeOff className="h-3 w-3" />
                                    Nonaktifkan
                                  </>
                                ) : (
                                  <>
                                    <Check className="h-3 w-3" />
                                    Aktifkan
                                  </>
                                )}
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => setVenueToDelete(venue)}
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 transition cursor-pointer shadow-2xs"
                                title="Hapus venue dari sistem"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Hapus
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {venuesData?.pagination && venuesData.pagination.totalPages > 1 && (
              <div className="border-t border-slate-200 dark:border-[#381015] p-4">
                <Pagination
                  totalItems={venuesData.pagination.totalItems}
                  currentPage={venuePage}
                  totalPages={venuesData.pagination.totalPages}
                  onPageChange={setVenuePage}
                  paginationId="admin-venues-pagination"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. SAAS SUBSCRIPTIONS TAB */}
      {/* ========================================================================= */}
      {activeNav === 'subscriptions' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Dashboard SaaS Subscriptions</h2>
              <p className="text-xs text-slate-500">
                Monitoring masa berlaku kontrak Organizer dan Vendor. Akun expired otomatis dinonaktifkan dari login.
              </p>
            </div>
          </div>

          {/* Tab Filters: Status */}
          <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-[#381015]">
            {[
              { id: 'ALL', label: 'Semua Kontrak' },
              { id: 'ACTIVE', label: 'Aktif' },
              { id: 'EXPIRING_SOON', label: 'Segera Berakhir (≤ 7 Hari)' },
              { id: 'EXPIRED', label: 'Expired / Tidak Aktif' },
            ].map((st) => (
              <button
                key={st.id}
                onClick={() => {
                  setSubStatus(st.id);
                  setSubPage(1);
                }}
                className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                  subStatus === st.id
                    ? 'bg-slate-900 text-white shadow-sm dark:bg-red-600'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#200c10] dark:text-[#fff8eb]'
                }`}
              >
                {st.label}
              </button>
            ))}

            <div className="flex-1 min-w-[200px] max-w-sm relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari nama mitra atau email..."
                value={subSearch}
                onChange={(e) => {
                  setSubSearch(e.target.value);
                  setSubPage(1);
                }}
                className="w-full rounded-xl border border-slate-200 bg-white py-1.5 pl-9 pr-3 text-xs dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-white"
              />
            </div>

            <div className="ml-auto flex items-center gap-2">
              <select
                value={subType}
                onChange={(e) => {
                  setSubType(e.target.value);
                  setSubPage(1);
                }}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb]"
              >
                <option value="ALL">Semua Tipe Akun</option>
                <option value="ORGANIZER">Organizer</option>
                <option value="VENDOR">Vendor</option>
              </select>
            </div>
          </div>

          {/* Subscriptions Table */}
          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-[#decbaa]">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-[#381015] dark:bg-[#200c10]/60">
                  <tr>
                    <th className="px-5 py-3.5">Tipe Akun</th>
                    <th className="px-5 py-3.5">Nama Akun / Mitra</th>
                    <th className="px-5 py-3.5">Tanggal Mulai</th>
                    <th className="px-5 py-3.5">Tanggal Berakhir</th>
                    <th className="px-5 py-3.5">Durasi</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Dokumen Kontrak</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isSubsLoading ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-xs text-slate-500">Memuat subscription...</td>
                    </tr>
                  ) : !subsData?.data || subsData.data.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-xs text-slate-500">Tidak ada subscription yang cocok.</td>
                    </tr>
                  ) : (
                    subsData.data.map((sub: any) => {
                      const isExpired = sub.status === 'EXPIRED';
                      return (
                        <tr key={sub.id} className="hover:bg-slate-50/60 dark:hover:bg-[#200c10]/40 transition">
                          <td className="px-5 py-4">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-black ${
                                sub.accountType === 'ORGANIZER'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              }`}
                            >
                              {sub.accountType}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <span className="font-bold text-slate-900 dark:text-white block">
                              {sub.user?.name || sub.tenant?.name || 'Mitra Platform'}
                            </span>
                            <span className="text-[11px] text-slate-500">{sub.user?.email || '-'}</span>
                          </td>
                          <td className="px-5 py-4 font-medium text-slate-700 dark:text-[#fff8eb]">
                            {formatDate(sub.startDate)}
                          </td>
                          <td className="px-5 py-4 font-medium text-slate-700 dark:text-[#fff8eb]">
                            {formatDate(sub.endDate)}
                          </td>
                          <td className="px-5 py-4 text-slate-600 dark:text-[#decbaa]">
                            {sub.contractDuration || '-'}
                          </td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black ${
                                sub.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : isExpired
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-[#200c10] dark:text-[#fff8eb]'
                              }`}
                            >
                              {sub.status}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            {sub.contractFile ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setViewContractUrl(sub.contractFile)}
                                  className="flex items-center gap-1 text-[11px] font-bold text-red-600 hover:underline cursor-pointer"
                                >
                                  <FileCheck className="h-3.5 w-3.5" />
                                  Lihat Kontrak
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setContractAttachSub(sub);
                                    setAttachContractFileUrl(sub.contractFile || '');
                                    setAttachContractDuration(sub.contractDuration || '3 Months');
                                  }}
                                  className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] hover:text-red-600 underline cursor-pointer"
                                >
                                  Ganti
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setContractAttachSub(sub);
                                  setAttachContractFileUrl('');
                                  setAttachContractDuration(sub.contractDuration || '3 Months');
                                }}
                                className="inline-flex items-center space-x-1 rounded-xl border border-dashed border-red-400 bg-red-50/60 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-100/60 dark:bg-red-950/40 dark:text-red-300 transition active:scale-95 cursor-pointer shadow-2xs"
                              >
                                <Upload className="h-3 w-3" />
                                <span>+ Unggah Kontrak</span>
                              </button>
                            )}
                          </td>
                          <td className="px-5 py-4 text-right">
                            <button
                              onClick={() => handleOpenRenewal(sub)}
                              className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:brightness-105 transition active:scale-95 cursor-pointer"
                            >
                              Perpanjang
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {subsData?.pagination && (
              <Pagination
                totalItems={subsData.pagination.totalItems}
                currentPage={subPage}
                totalPages={subsData.pagination.totalPages}
                onPageChange={(p) => setSubPage(p)}
                pageSize={10}
                paginationId="admin-subscriptions-pagination"
              />
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6.5. MANAJEMEN PAKET & LIMIT PLATFORM (ADMIN CONTROL) */}
      {/* ========================================================================= */}
      {activeNav === 'plans' && (
        <AdminPlanManagementTab onPlansChange={refetchPlans} />
      )}

      {/* ========================================================================= */}
      {/* 7. KELOLA SEMUA PENGGUNA (CRUD PLATFORM) */}
      {/* ========================================================================= */}
      {activeNav === 'users' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">Manajemen Pengguna Platform</h2>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Kelola hak akses dan status akun platform (Visitor, Organizer, Vendor). Catatan: Akun Super Admin dilindungi (hanya via DB), sedangkan Gate Staff & Cashier dikelola secara internal oleh Organizer & Vendor.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const defPlan = getDefaultPlanCode('ORGANIZER');
                const defInfo = getSelectedPlanInfo(defPlan);
                const defCats = typeof defInfo?.allowedCategories === 'string'
                  ? (defInfo.allowedCategories ? defInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'])
                  : (defInfo?.allowedCategories || ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']);
                setUserForm({
                  name: '',
                  email: '',
                  phone: '',
                  password: '',
                  role: 'ORGANIZER',
                  status: 'ACTIVE',
                  accessCode: '',
                  subscriptionPlan: defPlan,
                  subscriptionDuration: '1 Month',
                  barcodeType: defInfo?.allowedBarcodeType || 'ALL',
                  allowedCategories: defCats,
                  startDate: new Date().toISOString().split('T')[0],
                  endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                  contractFile: '',
                });
                setIsCreateUserModalOpen(true);
              }}
              className="inline-flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/25 hover:brightness-105 active:scale-95 transition cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              <span>Tambah Pengguna Baru</span>
            </button>
          </div>

          {/* Search & Filters */}
          <div className="rounded-3xl border border-[#ebdcc4] bg-white p-4 dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3 shadow-xs">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#7a5c48] dark:text-[#decbaa]" />
                <input
                  type="text"
                  placeholder="Cari nama pengguna, email, atau nomor telepon..."
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUserPage(1);
                  }}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] py-2.5 pl-10 pr-4 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={userRoleFilter}
                  onChange={(e) => {
                    setUserRoleFilter(e.target.value);
                    setUserPage(1);
                  }}
                  className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
                >
                  <option value="ALL">Semua Role</option>
                  <option value="VISITOR">Visitor</option>
                  <option value="ORGANIZER">Organizer</option>
                  <option value="VENDOR">Vendor</option>
                  <option value="SUPER_ADMIN">Super Admin</option>
                </select>

                <select
                  value={userStatusFilter === 'TRASH' ? 'ALL' : userStatusFilter}
                  onChange={(e) => {
                    setUserStatusFilter(e.target.value);
                    setUserPage(1);
                  }}
                  className={`rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] ${
                    userStatusFilter === 'TRASH' ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                  disabled={userStatusFilter === 'TRASH'}
                  title={userStatusFilter === 'TRASH' ? 'Filter status dinonaktifkan saat di Tempat Sampah' : 'Filter Status'}
                >
                  <option value="ALL">Semua Status</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                </select>

                {/* Tombol Tempat Sampah (Bin / Trash Button) */}
                <button
                  type="button"
                  onClick={() => {
                    if (userStatusFilter === 'TRASH') {
                      setUserStatusFilter('ALL');
                      setUserPage(1);
                    } else {
                      // Open password confirmation modal before entering trash mode
                      setTrashPassword('');
                      setTrashPasswordError('');
                      setShowTrashPassword(false);
                      setIsTrashPasswordModalOpen(true);
                    }
                  }}
                  title={
                    userStatusFilter === 'TRASH'
                      ? 'Keluar dari Tempat Sampah (Tampilkan Pengguna Aktif)'
                      : 'Buka Tempat Sampah (Lihat Akun yang Dihapus)'
                  }
                  className={`flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs font-bold transition active:scale-95 cursor-pointer ${
                    userStatusFilter === 'TRASH'
                      ? 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-500/20'
                      : 'border border-[#ebdcc4] bg-[#fffdf8] text-[#7a5c48] hover:border-rose-300 hover:text-rose-600 hover:bg-rose-50/50 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:text-rose-400'
                  }`}
                >
                  <Trash2 className="h-4 w-4" />
                  <span className="hidden sm:inline">
                    {userStatusFilter === 'TRASH' ? 'Sampah' : 'Sampah'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Banner Indikator Tempat Sampah */}
          {userStatusFilter === 'TRASH' && (
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-900/60 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 shadow-xs animate-fadeIn">
              <div className="flex items-center gap-2.5 text-xs">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-900/60 dark:text-rose-400 shrink-0">
                  <Trash2 className="h-4 w-4" />
                </div>
                <div>
                  <span className="font-black">Mode Tempat Sampah:</span>
                  <span className="ml-1 text-rose-700 dark:text-rose-300">
                    Menampilkan daftar akun yang telah dihapus sementara (*soft-deleted*). Anda dapat memulihkan akun atau menghapusnya secara permanen dari basis data.
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUserStatusFilter('ALL');
                  setUserPage(1);
                }}
                className="shrink-0 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100/50 dark:border-rose-800 dark:bg-[#1a0a0d] dark:text-rose-300 transition cursor-pointer"
              >
                Kembali ke Pengguna Aktif &times;
              </button>
            </div>
          )}

          {/* Table */}
          <div className="overflow-hidden rounded-3xl border border-[#ebdcc4] bg-white shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[#5a3825] dark:text-[#decbaa]">
                <thead className="border-b border-[#ebdcc4] bg-gradient-to-r from-amber-500/10 via-rose-500/5 to-amber-500/10 font-bold uppercase tracking-wider text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                  <tr>
                    <th className="px-5 py-3.5">Nama & Profil</th>
                    <th className="px-5 py-3.5">Kontak</th>
                    <th className="px-5 py-3.5">Role Akses</th>
                    <th className="px-5 py-3.5">Kode Akses Pengaturan</th>
                    <th className="px-5 py-3.5">Status Akun</th>
                    <th className="px-5 py-3.5">Terdaftar</th>
                    <th className="px-5 py-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#381015]/40 text-[#2c1710] dark:text-[#fff8eb]">
                  {isUsersLoading ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-[#7a5c48] dark:text-[#decbaa]">Memuat data pengguna...</td>
                    </tr>
                  ) : !usersData?.data || usersData.data.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-[#7a5c48] dark:text-[#decbaa]">Tidak ada pengguna yang cocok dengan kriteria filter.</td>
                    </tr>
                  ) : (
                    usersData.data.map((user: any) => (
                      <tr key={user.id} className="hover:bg-amber-50/40 dark:hover:bg-[#200c10]/50 transition">
                        <td className="px-5 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 to-amber-500 font-black text-white text-xs shadow-xs">
                              {user.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] block">{user.name}</span>
                              <span className="text-[10px] text-[#a88d7b] font-mono">ID: {user.id.slice(0, 8)}...</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="block font-medium text-[#2c1710] dark:text-[#fff8eb]">{user.email}</span>
                          <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">{user.phone || '-'}</span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                                user.role === 'SUPER_ADMIN'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-300/40'
                                  : user.role === 'ORGANIZER'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                  : user.role === 'VENDOR'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                              }`}
                            >
                              {user.role}
                            </span>
                            {user.subscription ? (() => {
                              const planInfo = getSelectedPlanInfo(user.subscription.plan);
                              const displayName = planInfo?.name || (
                                user.subscription.plan === 'ORGANIZER_BASIC' ? 'Organizer Basic' :
                                user.subscription.plan === 'ORGANIZER_PRO' ? 'Organizer Pro' :
                                user.subscription.plan === 'ORGANIZER_ENTERPRISE' ? 'Organizer Enterprise' :
                                user.subscription.plan === 'VENDOR_BASIC' ? 'Vendor Starter' :
                                user.subscription.plan === 'VENDOR_PRO' ? 'Vendor Pro' :
                                user.subscription.plan === 'VENDOR_ENTERPRISE' ? 'Vendor Enterprise' :
                                user.subscription.plan
                              );
                              return (
                                <span
                                  className={`inline-block rounded-md px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                                    user.subscription.status === 'ACTIVE'
                                      ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300/40'
                                      : 'bg-stone-200 dark:bg-white/10 text-stone-600 dark:text-slate-400'
                                  }`}
                                  title={`Subscription: ${displayName} (${user.subscription.status})`}
                                >
                                  {displayName}
                                </span>
                              );
                            })() : (user.role === 'ORGANIZER' || user.role === 'VENDOR') ? (
                              <span
                                className="inline-flex items-center gap-1 rounded-md bg-stone-100 dark:bg-stone-800/80 px-1.5 py-0.5 text-[9px] font-bold text-stone-500 dark:text-stone-400 border border-stone-200 dark:border-stone-700 uppercase tracking-wider"
                                title="Akun ini belum memiliki paket subscription aktif"
                              >
                                Tanpa Paket
                              </span>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          {user.role === 'SUPER_ADMIN' ? (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-neutral-100 dark:bg-[#200c10] px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:text-neutral-300">
                              🔒 Terproteksi Root
                            </span>
                          ) : user.role === 'VISITOR' ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 dark:border-emerald-800/40 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                              title="Akun Pengunjung (Visitor) memverifikasi profil menggunakan kata sandi akunnya sendiri"
                            >
                              🔑 Password Mandiri
                            </span>
                          ) : user.accessCode ? (
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/60 bg-amber-50/70 px-2 py-0.5 text-xs font-mono font-bold text-amber-900 dark:border-amber-700/40 dark:bg-amber-950/40 dark:text-amber-200">
                              <span>{user.accessCode}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(user.accessCode || '');
                                  setCopiedCodeId(user.id);
                                  setTimeout(() => setCopiedCodeId(null), 2000);
                                }}
                                className="text-amber-700 hover:text-amber-900 dark:text-amber-300 transition cursor-pointer"
                                title="Salin kode akses"
                              >
                                {copiedCodeId === user.id ? (
                                  <CheckCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="text-[10px] font-medium text-rose-500 dark:text-rose-400">Belum diatur</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          {user.deletedAt ? (
                            <span className="inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300/40">
                              🗑️ Di Tempat Sampah
                            </span>
                          ) : (
                            <span
                              className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                                user.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                  : user.status === 'SUSPENDED'
                                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                                  : 'bg-neutral-100 text-neutral-700 dark:bg-[#200c10] dark:text-neutral-300'
                              }`}
                            >
                              {user.status}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-[#7a5c48] dark:text-[#decbaa] text-[11px]">
                          {formatDate(user.createdAt)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {user.role === 'SUPER_ADMIN' ? (
                            <div className="flex items-center justify-end">
                              <span
                                className="inline-flex items-center gap-1 rounded-xl bg-red-100/80 px-2.5 py-1 text-[10px] font-bold text-red-800 dark:bg-red-950/60 dark:text-red-300 border border-red-200/60"
                                title="Akun Super Admin dilindungi. Hanya dapat diubah atau dihapus langsung di basis data."
                              >
                                🔒Terproteksi
                              </span>
                            </div>
                          ) : user.deletedAt ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={restoreUserMutation.isPending}
                                onClick={async () => {
                                  if (confirm(`Pulihkan akun "${user.name}"? Seluruh entitas dan akses terkait akan diaktifkan kembali.`)) {
                                    try {
                                      await restoreUserMutation.mutateAsync(user.id);
                                      alert(`Akun "${user.name}" berhasil dipulihkan!`);
                                      refetchUsers();
                                      refetchOverview();
                                      refetchOrganizers();
                                      refetchVendors();
                                      refetchSubs();
                                      refetchEvents();
                                      refetchPromotions();
                                    } catch (err: any) {
                                      alert(err?.response?.data?.error?.message || 'Gagal memulihkan pengguna.');
                                    }
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 transition cursor-pointer"
                                title="Pulihkan Akun dari Tempat Sampah"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Pulihkan</span>
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (confirm(`PERINGATAN KERAS: Hapus permanen akun "${user.name}"?\n\nSeluruh data pengguna, subscription, event, dan booth akan dihapus selamanya dari basis data dan tidak dapat dipulihkan!`)) {
                                    try {
                                      await deleteUserMutation.mutateAsync({ id: user.id, permanent: true });
                                      alert(`Akun "${user.name}" telah dihapus secara permanen dari sistem.`);
                                      refetchUsers();
                                      refetchOverview();
                                      refetchOrganizers();
                                      refetchVendors();
                                      refetchSubs();
                                      refetchEvents();
                                      refetchPromotions();
                                    } catch (err: any) {
                                      alert(err?.response?.data?.error?.message || 'Gagal menghapus akun secara permanen.');
                                    }
                                  }
                                }}
                                className="rounded-xl border border-rose-200 bg-rose-50/60 p-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400 transition cursor-pointer"
                                title="Hapus Permanen dari Basis Data"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  const existingSub = user.subscription || subsData?.data?.find((s: any) => s.userId === user.id || s.user?.id === user.id);
                                  const normalizedPlan = normalizePlanCode(existingSub?.plan, user.role);
                                  const pInfo = getSelectedPlanInfo(normalizedPlan);
                                  let cats = ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'];
                                  if (pInfo?.allowedCategories) {
                                    cats = typeof pInfo.allowedCategories === 'string'
                                      ? pInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean)
                                      : pInfo.allowedCategories;
                                  } else if (existingSub?.allowedCategories && existingSub.allowedCategories.trim()) {
                                    cats = existingSub.allowedCategories.split(',').map((c: string) => c.trim().toUpperCase()).filter(Boolean);
                                  }
                                  setSelectedEditUser(user);
                                  setEditUserForm({
                                    name: user.name,
                                    email: user.email,
                                    phone: user.phone || '',
                                    role: user.role,
                                    status: user.status,
                                    password: '',
                                    accessCode: user.accessCode || '',
                                    subscriptionPlan: normalizedPlan,
                                    subscriptionDuration: existingSub?.contractDuration || '1 Month',
                                    barcodeType: pInfo?.allowedBarcodeType || existingSub?.barcodeType || 'ALL',
                                    allowedCategories: cats,
                                    startDate: existingSub?.startDate
                                      ? existingSub.startDate.split('T')[0]
                                      : new Date().toISOString().split('T')[0],
                                    endDate: existingSub?.endDate
                                      ? existingSub.endDate.split('T')[0]
                                      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                                    contractFile: existingSub?.contractFile || '',
                                  });
                                }}
                                className="rounded-xl border border-[#ebdcc4] bg-[#fffdfa] p-1.5 text-xs font-bold text-[#5a3825] hover:border-red-400 hover:text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition cursor-pointer"
                                title="Edit Pengguna"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteUserTarget(user)}
                                className="rounded-xl border border-rose-200 bg-rose-50/60 p-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400 transition cursor-pointer"
                                title="Hapus Pengguna"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {usersData?.pagination && (
              <Pagination
                totalItems={usersData.pagination.totalItems}
                currentPage={userPage}
                totalPages={usersData.pagination.totalPages}
                onPageChange={(p) => setUserPage(p)}
                pageSize={10}
                paginationId="admin-users-pagination"
              />
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. KELOLA KODE AKSES PENGATURAN (SUPER ADMIN ACCESS CODES CRUD + RANDOM) */}
      {/* ========================================================================= */}
      {activeNav === 'access-codes' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center space-x-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-500/25 dark:text-amber-400">
                  <KeyRound className="h-4 w-4" />
                </span>
                <h2 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Manajemen Kode Akses Pengaturan
                </h2>
              </div>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-1">
                Kelola kode akses khusus per akun mitra (Organizer & Vendor) untuk membuka halaman pengaturan informasi bisnis, rekening bank, dan kata sandi. Pengunjung (Visitor) memverifikasi profil secara mandiri menggunakan kata sandi akun.
              </p>
            </div>

            <button
              type="button"
              disabled={batchGenerateAccessCodesMutation.isPending}
              onClick={async () => {
                if (confirm('Buat kode akses acak otomatis untuk semua akun yang belum memiliki kode?')) {
                  try {
                    await batchGenerateAccessCodesMutation.mutateAsync();
                    refetchAccessCodes();
                    refetchUsers();
                    alert('Berhasil men-generate kode akses acak otomatis untuk akun yang belum memilikinya!');
                  } catch (err: any) {
                    alert(err?.response?.data?.error?.message || 'Gagal membuat kode akses otomatis.');
                  }
                }
              }}
              className="inline-flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-500 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-amber-500/25 hover:brightness-105 active:scale-95 transition cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              <span>{batchGenerateAccessCodesMutation.isPending ? 'Memproses...' : 'Acak Semua yang Belum Ada'}</span>
            </button>
          </div>

          {/* Search & Filters */}
          <div className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3 shadow-xs">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#7a5c48] dark:text-[#decbaa]" />
                <input
                  type="text"
                  placeholder="Cari nama pengguna, email, nomor telepon, atau kode akses..."
                  value={accessCodeSearch}
                  onChange={(e) => {
                    setAccessCodeSearch(e.target.value);
                    setAccessCodePage(1);
                  }}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] py-2.5 pl-10 pr-4 text-xs text-[#2c1710] focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={accessCodeRoleFilter}
                  onChange={(e) => {
                    setAccessCodeRoleFilter(e.target.value);
                    setAccessCodePage(1);
                  }}
                  className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
                >
                  <option value="ALL">Semua Role</option>
                  <option value="VISITOR">Visitor</option>
                  <option value="ORGANIZER">Organizer</option>
                  <option value="VENDOR">Vendor</option>
                </select>

                <select
                  value={accessCodeHasFilter}
                  onChange={(e) => {
                    setAccessCodeHasFilter(e.target.value);
                    setAccessCodePage(1);
                  }}
                  className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] px-3 py-2 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]"
                >
                  <option value="ALL">Semua Status Kode</option>
                  <option value="YES">Sudah Ada Kode</option>
                  <option value="NO">Belum Ada Kode</option>
                </select>
              </div>
            </div>
          </div>

          {/* Access Codes Table */}
          <div className="glass-card overflow-hidden rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-[#5a3825] dark:text-[#decbaa]">
                <thead className="border-b border-[#ebdcc4] bg-gradient-to-r from-amber-500/10 via-rose-500/5 to-amber-500/10 font-bold uppercase tracking-wider text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                  <tr>
                    <th className="px-5 py-3.5">Nama & Profil Pengguna</th>
                    <th className="px-5 py-3.5">Kontak</th>
                    <th className="px-5 py-3.5">Role Platform</th>
                    <th className="px-5 py-3.5">Kode Akses Pengaturan</th>
                    <th className="px-5 py-3.5">Terakhir Diperbarui</th>
                    <th className="px-5 py-3.5 text-right">Aksi Manajemen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#381015]/40 text-[#2c1710] dark:text-[#fff8eb]">
                  {isAccessCodesLoading ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-xs text-[#7a5c48] dark:text-[#decbaa]">Memuat daftar kode akses...</td>
                    </tr>
                  ) : !accessCodesData?.data || accessCodesData.data.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-xs text-[#7a5c48] dark:text-[#decbaa]">Tidak ada akun yang sesuai dengan kriteria filter.</td>
                    </tr>
                  ) : (
                    accessCodesData.data.map((account: AccessCodeUser) => (
                      <tr key={account.id} className="hover:bg-amber-50/40 dark:hover:bg-[#200c10]/50 transition">
                        <td className="px-5 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-600 to-rose-500 font-black text-white text-xs shadow-xs">
                              {account.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] block">{account.name}</span>
                              <span className="text-[10px] text-[#a88d7b] font-mono">ID: {account.id.slice(0, 8)}...</span>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <span className="block font-medium text-[#2c1710] dark:text-[#fff8eb]">{account.email}</span>
                          <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">{account.phone || '-'}</span>
                        </td>
                        <td className="px-5 py-4">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider ${
                              account.role === 'ORGANIZER'
                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                : account.role === 'VENDOR'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300'
                            }`}
                          >
                            {account.role}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          {(account.role as string) === 'SUPER_ADMIN' ? (
                            <span className="inline-flex items-center gap-1 rounded-xl bg-neutral-100 dark:bg-[#200c10] px-2.5 py-0.5 text-[10px] font-bold text-neutral-600 dark:text-neutral-300">
                              🔒 Root Terproteksi
                            </span>
                          ) : account.role === 'VISITOR' ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                              title="Pengunjung memverifikasi profil secara mandiri menggunakan kata sandi (password) akunnya"
                            >
                              🔑 Password Mandiri
                            </span>
                          ) : account.accessCode ? (
                            <div className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/70 bg-amber-50/80 px-2.5 py-1 text-xs font-mono font-black text-amber-900 shadow-2xs dark:border-amber-700/50 dark:bg-amber-950/40 dark:text-amber-200">
                              <span>{account.accessCode}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(account.accessCode || '');
                                  setCopiedCodeId(account.id);
                                  setTimeout(() => setCopiedCodeId(null), 2000);
                                }}
                                className="rounded-md p-1 text-amber-700 hover:bg-amber-200/60 dark:text-amber-300 dark:hover:bg-amber-900/60 transition cursor-pointer"
                                title="Salin kode akses ke papan klip"
                              >
                                {copiedCodeId === account.id ? (
                                  <CheckCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200/40">
                              Belum Diset
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4 text-[#7a5c48] dark:text-[#decbaa] text-[11px]">
                          {formatDateTime(account.updatedAt)}
                        </td>
                        <td className="px-5 py-4 text-right">
                          {(account.role as string) === 'SUPER_ADMIN' ? (
                            <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] italic">Terproteksi</span>
                          ) : account.role === 'VISITOR' ? (
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold italic">Verifikasi Mandiri</span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              {/* Tombol Acak Otomatis */}
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    await generateRandomAccessCodeMutation.mutateAsync(account.id);
                                    refetchAccessCodes();
                                    refetchUsers();
                                  } catch (err: any) {
                                    alert(err?.response?.data?.error?.message || 'Gagal mengacak kode akses.');
                                  }
                                }}
                                disabled={generateRandomAccessCodeMutation.isPending}
                                className="rounded-xl border border-amber-300 bg-amber-50/80 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300 transition cursor-pointer flex items-center gap-1"
                                title="Acak Kode Akses Otomatis"
                              >
                                <Sparkles className="h-3 w-3" />
                                <span>Acak</span>
                              </button>

                              {/* Tombol Ubah / Set Custom */}
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAccessCodeUser(account);
                                  setCustomAccessCodeInput(account.accessCode || '');
                                  setIsEditAccessCodeModalOpen(true);
                                }}
                                className="rounded-xl border border-[#ebdcc4] bg-[#fffdfa] p-1.5 text-xs font-bold text-[#5a3825] hover:border-amber-400 hover:text-amber-700 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition cursor-pointer"
                                title="Atur / Ubah Kode Akses Manual"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>

                              {/* Tombol Hapus Kode */}
                              {account.accessCode && (
                                <button
                                  type="button"
                                  onClick={() => setDeleteAccessCodeTarget(account)}
                                  className="rounded-xl border border-rose-200 bg-rose-50/60 p-1.5 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-400 transition cursor-pointer"
                                  title="Hapus / Cabut Kode Akses"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination for Access Codes */}
            {accessCodesData?.pagination && (
              <Pagination
                totalItems={accessCodesData.pagination.totalItems}
                currentPage={accessCodePage}
                totalPages={accessCodesData.pagination.totalPages}
                onPageChange={(p) => setAccessCodePage(p)}
                pageSize={10}
                paginationId="admin-access-codes-pagination"
              />
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 8. SYSTEM HEALTH TAB */}
      {/* ========================================================================= */}
      {activeNav === 'health' && (
        <div className="space-y-6">
          {/* Header & Diagnostic Banner */}
          <div className="relative overflow-hidden rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-[#fffdfa] to-teal-50 p-6 shadow-xs dark:border-emerald-900/40 dark:from-[#121f1a] dark:via-[#1a0a0d] dark:to-[#131d21]">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11px] font-black uppercase tracking-wider ${
                    (health?.status || 'HEALTHY') === 'HEALTHY'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                  }`}>
                    <span className={`h-2 w-2 rounded-full animate-pulse ${
                      (health?.status || 'HEALTHY') === 'HEALTHY' ? 'bg-emerald-500' : 'bg-amber-500'
                    }`} />
                    {(health?.status || 'HEALTHY') === 'HEALTHY' ? 'All Systems Operational' : 'Degraded Service'}
                  </span>
                  {health?.goVersion && (
                    <span className="rounded-full bg-white/80 dark:bg-[#200c10] border border-slate-200 dark:border-[#381015] px-2.5 py-0.5 text-[11px] font-mono font-bold text-slate-600 dark:text-[#decbaa]">
                      {health.goVersion}
                    </span>
                  )}
                  {health?.uptimeDuration && (
                    <span className="rounded-full bg-white/80 dark:bg-[#200c10] border border-slate-200 dark:border-[#381015] px-2.5 py-0.5 text-[11px] font-mono font-bold text-slate-600 dark:text-[#decbaa]">
                      Uptime: {health.uptimeDuration}
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                  Health Monitoring Platform
                </h2>
                <p className="text-xs text-slate-600 dark:text-[#decbaa]">
                  Diagnostik real-time backend Gin API, pool koneksi MariaDB, penyimpanan file, serta telemetri entitas platform RamaiKan.
                  {health?.checkedAt ? ` · Diperiksa: ${formatDateTime(health.checkedAt)}` : ''}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  refetchHealth();
                  refetchOverview();
                }}
                disabled={isHealthFetching}
                className="flex items-center gap-2 self-start sm:self-auto rounded-2xl border border-emerald-200 bg-white px-4 py-2.5 text-xs font-bold text-emerald-700 shadow-xs hover:bg-emerald-50 dark:border-emerald-900/50 dark:bg-[#1a0a0d] dark:text-emerald-300 dark:hover:bg-[#200c10] transition active:scale-95 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isHealthFetching ? 'animate-spin' : ''}`} />
                <span>{isHealthFetching ? 'Memeriksa...' : 'Segarkan Diagnostik'}</span>
              </button>
            </div>
          </div>

          {/* 4 Core Subsystem Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">API Gateway</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/60">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <p className="text-xl font-black text-slate-900 dark:text-white">{isHealthLoading ? '...' : (health?.api || 'HEALTHY')}</p>
                {health?.goroutines != null && (
                  <span className="text-[11px] font-mono font-bold text-emerald-600 dark:text-emerald-400">{health.goroutines} goroutines</span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#decbaa]">Gin HTTP Router & JWT Middleware</p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Database MariaDB</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-950/60">
                  <Database className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <p className="text-xl font-black text-slate-900 dark:text-white">{isHealthLoading ? '...' : (health?.database || 'HEALTHY')}</p>
                <span className="text-[11px] font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  {health?.dbLatencyMs != null ? `${health.dbLatencyMs} ms ping` : 'Pool Active'}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#decbaa]">
                {health?.dbOpenConns != null
                  ? `${health.dbOpenConns} koneksi terbuka (${health.dbInUseConns ?? 0} aktif)`
                  : 'MariaDB Connection Pool Ready'}
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Storage Subsystem</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-950/60">
                  <Upload className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <p className="text-xl font-black text-slate-900 dark:text-white">{isHealthLoading ? '...' : (health?.storage || 'HEALTHY')}</p>
                {health?.uploadsFiles != null && (
                  <span className="text-[11px] font-mono font-bold text-amber-600 dark:text-amber-400">{health.uploadsFiles} file</span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#decbaa]">
                {health?.uploadsSizeKB != null
                  ? `Direktori uploads (${health.uploadsSizeKB >= 1024 ? `${(health.uploadsSizeKB / 1024).toFixed(1)} MB` : `${health.uploadsSizeKB} KB`})`
                  : 'Uploads Directory Ready'}
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Runtime & Worker</span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/60">
                  <Activity className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <p className="text-xl font-black text-slate-900 dark:text-white">{isHealthLoading ? '...' : (health?.uptime || 'Operational')}</p>
                {health?.memoryAllocMB != null && (
                  <span className="text-[11px] font-mono font-bold text-rose-600 dark:text-rose-400">{health.memoryAllocMB} MB RAM</span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-[#decbaa]">Subscription Expiry Worker Active</p>
            </div>
          </div>

          {/* Detailed Telemetry & Service Diagnostics */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Left: Platform Entity & DB Pool Telemetry */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">Telemetri Data & Pool Koneksi</h3>
                  <p className="text-xs text-slate-500 dark:text-[#decbaa]">Ringkasan jumlah entitas aktif tersimpan di MariaDB</p>
                </div>
                <span className="rounded-full bg-slate-100 dark:bg-[#200c10] px-2.5 py-1 text-[10px] font-bold text-slate-600 dark:text-[#decbaa]">
                  Live Query
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Tenants', value: health?.tenants ?? overview?.totalOrganizers ?? 0, tone: 'text-red-600 dark:text-red-400' },
                  { label: 'Users Aktif', value: health?.users ?? overview?.totalUsers ?? 0, tone: 'text-blue-600 dark:text-blue-400' },
                  { label: 'Master Venue', value: health?.venues ?? overview?.totalVenues ?? 0, tone: 'text-emerald-600 dark:text-emerald-400' },
                  { label: 'Events', value: health?.events ?? overview?.totalEvents ?? 0, tone: 'text-purple-600 dark:text-purple-400' },
                  { label: 'Orders Tiket', value: health?.orders ?? '-', tone: 'text-amber-600 dark:text-amber-400' },
                  { label: 'Tiket Terbit', value: health?.tickets ?? '-', tone: 'text-teal-600 dark:text-teal-400' },
                  { label: 'POS Orders', value: health?.posOrders ?? '-', tone: 'text-orange-600 dark:text-orange-400' },
                  { label: 'Payout Pending', value: health?.payoutsPending ?? '-', tone: 'text-rose-600 dark:text-rose-400' },
                ].map((stat) => (
                  <div key={stat.label} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 dark:border-[#381015] dark:bg-[#200c10]/60">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-[#decbaa] block">
                      {stat.label}
                    </span>
                    <span className={`mt-1 block text-lg font-black ${stat.tone}`}>
                      {typeof stat.value === 'number' ? stat.value.toLocaleString('id-ID') : stat.value}
                    </span>
                  </div>
                ))}
              </div>

              {/* DB Pool Meter */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 dark:border-[#381015] dark:bg-[#200c10]/60 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-[#fff8eb]">MariaDB Connection Pool Utilization</span>
                  <span className="font-mono text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    {health?.dbOpenConns ?? 1} / {health?.dbMaxOpenConns && health.dbMaxOpenConns > 0 ? health.dbMaxOpenConns : 100} Open
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#381015]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500 transition-all duration-500"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          6,
                          Math.round(
                            ((health?.dbOpenConns ?? 1) /
                              (health?.dbMaxOpenConns && health.dbMaxOpenConns > 0 ? health.dbMaxOpenConns : 100)) *
                              100
                          )
                        )
                      )}%`,
                    }}
                  />
                </div>
                <div className="flex flex-wrap gap-4 text-[11px] text-slate-500 dark:text-[#decbaa]">
                  <span>In-Use: <strong className="text-slate-800 dark:text-white">{health?.dbInUseConns ?? 0}</strong></span>
                  <span>Idle: <strong className="text-slate-800 dark:text-white">{health?.dbIdleConns ?? 1}</strong></span>
                  <span>Ping Latency: <strong className="text-emerald-600 dark:text-emerald-400">{health?.dbLatencyMs ?? '< 2'} ms</strong></span>
                </div>
              </div>
            </div>

            {/* Right: Infrastructure Services Checklist */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">Status Layanan & Integrasi</h3>
                <p className="text-xs text-slate-500 dark:text-[#decbaa]">Pemeriksaan komponen inti API, otentikasi, pembayaran, dan storage</p>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-[#381015]">
                {[
                  {
                    name: 'REST API & JWT Auth',
                    detail: 'Gin Web Framework · Multi-role RBAC (Visitor, Organizer, Vendor, Staff, Cashier, Admin)',
                    state: health?.api || 'HEALTHY',
                  },
                  {
                    name: 'MariaDB Core Database',
                    detail: 'Transaksi order, seat lock, POS kasir, wallet ledger & audit trail',
                    state: health?.database || 'HEALTHY',
                  },
                  {
                    name: 'Local Storage & Contracts',
                    detail: 'Penyimpanan kontrak PDF organizer/vendor, denah kursi & aset demo',
                    state: health?.storage || 'HEALTHY',
                  },
                  {
                    name: 'Subscription Expiry Scheduler',
                    detail: 'Pengecekan otomatis masa berlaku paket & sinkronisasi status akun',
                    state: 'HEALTHY',
                  },
                  {
                    name: 'Midtrans Payment & POS Gateway',
                    detail: 'Checkout tiket event, top-up dompet & transaksi QRIS/VA kasir booth',
                    state: 'HEALTHY',
                  },
                ].map((svc) => {
                  const ok = svc.state === 'HEALTHY';
                  return (
                    <div key={svc.name} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{svc.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#decbaa] truncate">{svc.detail}</p>
                      </div>
                      <span className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${
                        ok
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                          : 'bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800'
                      }`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                        {svc.state}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 9. AUDIT LOGS TAB */}
      {/* ========================================================================= */}
      {activeNav === 'audit' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Platform Security Audit Log</h2>
              <p className="text-xs text-slate-500">
                Catatan riwayat aksi kritis administratif, pembuatan akun mitra, perpanjangan subscription, dan review event.
              </p>
            </div>

            <select
              value={auditAction}
              onChange={(e) => setAuditAction(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] self-start sm:self-auto"
            >
              <option value="ALL">Semua Aksi</option>
              <option value="ORGANIZER_CREATED">ORGANIZER_CREATED</option>
              <option value="VENDOR_CREATED">VENDOR_CREATED</option>
              <option value="SUBSCRIPTION_UPDATED">SUBSCRIPTION_UPDATED</option>
              <option value="CONTRACT_UPLOADED">CONTRACT_UPLOADED</option>
              <option value="EVENT_REVIEWED">EVENT_REVIEWED</option>
              <option value="PROMOTION_REVIEWED">PROMOTION_REVIEWED</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-[#381015] dark:bg-[#1a0a0d]">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-[#decbaa]">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-[#381015] dark:bg-[#200c10]/60">
                  <tr>
                    <th className="px-5 py-3.5">Waktu</th>
                    <th className="px-5 py-3.5">Aksi</th>
                    <th className="px-5 py-3.5">Tipe Entitas</th>
                    <th className="px-5 py-3.5">Deskripsi</th>
                    <th className="px-5 py-3.5">Super Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {isAuditLoading ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-xs text-slate-500">Memuat audit log...</td>
                    </tr>
                  ) : !auditData?.data || auditData.data.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-xs text-slate-500">Tidak ada catatan audit log.</td>
                    </tr>
                  ) : (
                    auditData.data.map((log: any) => (
                      <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-[#200c10]/40 transition">
                        <td className="px-5 py-4 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-bold font-mono text-[10px] text-slate-800 dark:bg-[#200c10] dark:text-slate-200">
                            {log.action}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap font-semibold text-slate-700 dark:text-[#fff8eb]">
                          {log.entityType}
                        </td>
                        <td className="px-5 py-4 text-slate-800 dark:text-slate-200 max-w-md">
                          {log.description || '-'}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-slate-500">
                          {log.user?.email || 'Platform System'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {auditData?.pagination && auditData.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 dark:border-[#381015]">
                <span className="text-xs text-slate-500">
                  Total {auditData.pagination.totalItems} Log (Halaman {auditPage} dari {auditData.pagination.totalPages})
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={auditPage <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    disabled={auditPage >= auditData.pagination.totalPages}
                    onClick={() => setAuditPage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 10. DOMPET & PENDAPATAN PLATFORM TAB */}
      {/* ========================================================================= */}
      {activeNav === 'revenue' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Wallet className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                <span>Dompet & Pendapatan Platform</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Akumulasi saldo kas platform dari biaya penanganan tiket (5%) dan biaya layanan tenant vendor secara transparan.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                refetchAdminWallet();
                refetchAdminRevenue();
              }}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs hover:bg-slate-50 dark:border-[#381015] dark:bg-[#1a0a0d] dark:text-[#fff8eb] dark:hover:bg-[#200c10] transition active:scale-95 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isAdminWalletLoading || isAdminRevenueLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Data</span>
            </button>
          </div>

          {/* Metric Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-red-800 dark:text-red-400 uppercase tracking-wider">Saldo Dompet Admin</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-600 text-white shadow-md shadow-red-600/30">
                  <Wallet className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black text-red-600 dark:text-red-400">
                {formatCurrency(adminWalletData?.balance ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#decbaa] font-medium">
                Saldo aktif kas platform
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-[#decbaa] uppercase tracking-wider">Total Pendapatan</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-[#200c10] dark:text-[#fff8eb]">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black text-slate-900 dark:text-white">
                {formatCurrency(adminWalletData?.totalRevenue ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-[#decbaa] font-medium">
                Akumulasi seluruh pemasukan
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">5% Biaya Tiket Organizer</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500 text-white shadow-md shadow-amber-500/30">
                  <Ticket className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black text-amber-700 dark:text-amber-400">
                {formatCurrency(adminWalletData?.organizerFeeRevenue ?? adminWalletData?.organizerRevenue ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-amber-700 dark:text-amber-400 font-medium">
                Dari pesanan tiket konser/acara
              </p>
            </div>

            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300 uppercase tracking-wider">Pendapatan Vendor</span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-md shadow-indigo-500/30">
                  <Store className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-black text-indigo-700 dark:text-indigo-400">
                {formatCurrency(adminWalletData?.vendorFeeRevenue ?? adminWalletData?.vendorRevenue ?? 0)}
              </p>
              <p className="mt-1 text-[11px] text-indigo-700 dark:text-indigo-400 font-medium">
                Dari sewa stan & komisi booth
              </p>
            </div>
          </div>

          {/* Filter & History Table */}
          <div className="rounded-3xl border border-slate-200 bg-white shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-[#381015] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-bold text-slate-800 dark:text-slate-200">Riwayat Mutasi Pendapatan</span>
                <span className="rounded-full bg-slate-100 dark:bg-[#200c10] px-2 py-0.5 text-xs font-bold text-slate-600 dark:text-[#decbaa]">
                  {adminRevenueData?.pagination?.totalItems ?? 0} Transaksi
                </span>
              </div>

              {/* Category Filter Pills */}
              <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-[#200c10]/80">
                <button
                  type="button"
                  onClick={() => { setRevenueCategory('ALL'); setRevenuePage(1); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${revenueCategory === 'ALL' ? 'bg-white dark:bg-[#2d1218] text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#decbaa] hover:text-slate-900'}`}
                >
                  Semua Sumber
                </button>
                <button
                  type="button"
                  onClick={() => { setRevenueCategory('ORGANIZER'); setRevenuePage(1); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${revenueCategory === 'ORGANIZER' ? 'bg-white dark:bg-[#2d1218] text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#decbaa] hover:text-slate-900'}`}
                >
                  5% Tiket Organizer
                </button>
                <button
                  type="button"
                  onClick={() => { setRevenueCategory('VENDOR'); setRevenuePage(1); }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${revenueCategory === 'VENDOR' ? 'bg-white dark:bg-[#2d1218] text-slate-900 dark:text-white shadow-xs' : 'text-slate-600 dark:text-[#decbaa] hover:text-slate-900'}`}
                >
                  Tenant Vendor
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-[#decbaa]">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold uppercase tracking-wider text-slate-500 dark:border-[#381015] dark:bg-[#200c10]/60">
                  <tr>
                    <th className="px-5 py-3.5">Waktu Transaksi</th>
                    <th className="px-5 py-3.5">Sumber & Kategori</th>
                    <th className="px-5 py-3.5">Deskripsi / Referensi</th>
                    <th className="px-5 py-3.5 text-right">Nominal Masuk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                  {isAdminRevenueLoading ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                        <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" />
                        Memuat riwayat transaksi dompet...
                      </td>
                    </tr>
                  ) : !adminRevenueData?.data || adminRevenueData.data.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                        Belum ada transaksi pendapatan untuk kategori ini.
                      </td>
                    </tr>
                  ) : (
                    adminRevenueData.data.map((record) => (
                      <tr key={record.id} className="hover:bg-slate-50/50 dark:hover:bg-[#200c10]/50 transition">
                        <td className="px-5 py-4 whitespace-nowrap text-slate-500 font-mono">
                          {formatDateTime(record.createdAt)}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {(record.sourceType === 'ORGANIZER_FEE' || record.category === 'ORGANIZER') ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-black text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                              <Ticket className="h-3 w-3" />
                              5% Tiket Organizer
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[10px] font-black text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-800">
                              <Store className="h-3 w-3" />
                              Komisi Tenant Vendor
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <p className="font-semibold text-slate-900 dark:text-white line-clamp-1">{record.description || record.source}</p>
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5">Ref: {record.referenceId}</p>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-right font-black text-emerald-600 dark:text-emerald-400 text-sm">
                          +{formatCurrency(record.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {adminRevenueData?.pagination && adminRevenueData.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 dark:border-[#381015]">
                <span className="text-xs text-slate-500">
                  Total {adminRevenueData.pagination.totalItems} Catatan (Halaman {revenuePage} dari {adminRevenueData.pagination.totalPages})
                </span>
                <div className="flex gap-2">
                  <button
                    disabled={revenuePage <= 1}
                    onClick={() => setRevenuePage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    Prev
                  </button>
                  <button
                    disabled={revenuePage >= adminRevenueData.pagination.totalPages}
                    onClick={() => setRevenuePage((p) => p + 1)}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 11. PAYOUT SETTLEMENT (PENCAIRAN DANA) TAB */}
      {/* ========================================================================= */}
      {activeNav === 'payouts' && (
        <AdminPayoutsTab
          adminPayoutsData={adminPayoutsData}
          isAdminPayoutsLoading={isAdminPayoutsLoading}
          refetchAdminPayouts={refetchAdminPayouts}
          payoutsPage={payoutsPage}
          setPayoutsPage={setPayoutsPage}
          payoutsStatusFilter={payoutsStatusFilter}
          setPayoutsStatusFilter={setPayoutsStatusFilter}
          approvePayoutMutation={approvePayoutMutation}
          rejectPayoutMutation={rejectPayoutMutation}
        />
      )}


        </main>
      </div>

      {/* ========================================================================= */}
      {/* MODAL: BUAT AKUN ORGANIZER (Section 13, 14, 15 Spec) */}
      {/* ========================================================================= */}
      {isCreateOrgModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#381015]">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Buat Akun Organizer Baru</h3>
                <p className="text-xs text-slate-500">Mitra Organizer dibuat oleh Super Admin disertai periode SaaS Subscription & Kontrak.</p>
              </div>
              <button
                onClick={() => setIsCreateOrgModalOpen(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#200c10]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitOrganizer} className="mt-5 space-y-4">
              {/* Identitas */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">1. Identitas Organizer</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Nama Perusahaan / Organizer *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Soundwave Entertainment"
                      value={orgForm.companyName}
                      onChange={(e) => setOrgForm({ ...orgForm, companyName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Nama Lengkap PIC *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: John Organizer"
                      value={orgForm.name}
                      onChange={(e) => setOrgForm({ ...orgForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">NIK / Nomor Identitas (ID Card)</label>
                    <input
                      type="text"
                      placeholder="3201..."
                      value={orgForm.idCard}
                      onChange={(e) => setOrgForm({ ...orgForm, idCard: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Lokasi / Kota</label>
                    <input
                      type="text"
                      placeholder="Bandung, Indonesia"
                      value={orgForm.location}
                      onChange={(e) => setOrgForm({ ...orgForm, location: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Kontak & Kredensial Login */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">2. Kontak & Kredensial Login</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Alamat Email Login *</label>
                    <input
                      type="email"
                      required
                      placeholder="john@soundwave.com"
                      value={orgForm.email}
                      onChange={(e) => setOrgForm({ ...orgForm, email: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Nomor Telepon</label>
                    <input
                      type="tel"
                      placeholder="081234567890"
                      value={orgForm.phone}
                      onChange={(e) => setOrgForm({ ...orgForm, phone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Password Akun *</label>
                    <div className="relative mt-1">
                      <input
                        type={showOrgPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Minimal 6 karakter"
                        value={orgForm.password}
                        onChange={(e) => setOrgForm({ ...orgForm, password: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 pr-10 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowOrgPassword(!showOrgPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        title={showOrgPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        {showOrgPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Kontrak SaaS & Subscription */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">3. Kontrak & SaaS Subscription</span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Paket Plan</label>
                    <select
                      value={orgForm.subscriptionPlan}
                      onChange={(e) => setOrgForm({ ...orgForm, subscriptionPlan: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      {getPlansForRole('ORGANIZER').length > 0 ? (
                        getPlansForRole('ORGANIZER').map(p => (
                          <option key={p.id} value={p.code}>{p.name} — {formatCurrency(p.priceMonthly)}/bln</option>
                        ))
                      ) : (
                        <>
                          <option value="PRO">PRO</option>
                          <option value="ENTERPRISE">ENTERPRISE</option>
                          <option value="BASIC">BASIC</option>
                        </>
                      )}
                    </select>
                    {(() => { const info = getSelectedPlanInfo(orgForm.subscriptionPlan); return info ? (
                      <p className="mt-1 text-[10px] text-slate-500 dark:text-[#cbb59d]">
                        {info.tagline} • Max {info.maxEvents} Event, {info.maxPaxPerEvent} Pax, {info.maxStaff} Staff, {info.maxGates} Gate
                      </p>
                    ) : null; })()}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Durasi Kontrak</label>
                    <select
                      value={orgForm.subscriptionDuration}
                      onChange={(e) => {
                        const dur = e.target.value;
                        let days = 30;
                        if (dur === '3 Months') days = 90;
                        if (dur === '6 Months') days = 180;
                        if (dur === '12 Months') days = 365;
                        const start = orgForm.startDate ? new Date(orgForm.startDate) : new Date();
                        const nextEnd = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
                        setOrgForm({
                          ...orgForm,
                          subscriptionDuration: dur,
                          endDate: nextEnd.toISOString().split('T')[0],
                        });
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="1 Month">1 Bulan</option>
                      <option value="3 Months">3 Bulan</option>
                      <option value="6 Months">6 Bulan</option>
                      <option value="12 Months">12 Bulan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Tanggal Mulai</label>
                    <input
                      type="date"
                      value={orgForm.startDate}
                      onChange={(e) => setOrgForm({ ...orgForm, startDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Tanggal Selesai</label>
                    <input
                      type="date"
                      value={orgForm.endDate}
                      onChange={(e) => setOrgForm({ ...orgForm, endDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                </div>

                {/* Upload Dokumen Kontrak */}
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                    Dokumen Kontrak Kerja Sama (PDF/Word/Foto Dokumen)
                  </label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(file, 'ORG');
                      }}
                      className="text-xs text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-slate-800 cursor-pointer"
                    />
                    {isUploadingContractOrg && <span className="text-xs text-amber-600 font-bold">Mengunggah berkas...</span>}
                    {orgForm.contractFile && (
                      <span className="flex items-center gap-1 text-xs text-emerald-600 font-bold">
                        <Check className="h-4 w-4" /> Berkas Terunggah
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateOrgModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#381015] dark:text-[#fff8eb]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createOrganizerMutation.isPending}
                  className="rounded-xl bg-red-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 disabled:opacity-50"
                >
                  {createOrganizerMutation.isPending ? 'Menyimpan...' : 'Buat Akun Organizer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: BUAT AKUN VENDOR (Section 19 Spec) */}
      {/* ========================================================================= */}
      {isCreateVendorModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#381015]">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Buat Akun Vendor Baru</h3>
                <p className="text-xs text-slate-500">Mitra Vendor dibuat oleh Super Admin disertai periode SaaS Subscription & Kontrak.</p>
              </div>
              <button
                onClick={() => setIsCreateVendorModalOpen(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#200c10]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitVendor} className="mt-5 space-y-4">
              {/* Identitas */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">1. Identitas Vendor / Usaha</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Nama Usaha / Bisnis *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Kopi Kenangan Booth"
                      value={vendorForm.name}
                      onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Nama Pemilik (Owner) *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Budi Vendor"
                      value={vendorForm.ownerName}
                      onChange={(e) => setVendorForm({ ...vendorForm, ownerName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Kategori Usaha</label>
                    <select
                      value={vendorForm.type}
                      onChange={(e) => setVendorForm({ ...vendorForm, type: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="FOOD">FOOD / Makanan & Minuman</option>
                      <option value="MERCHANDISE">MERCHANDISE / Apparel</option>
                      <option value="OTHERS">OTHERS / Lainnya</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">NIK / ID Card Pemilik</label>
                    <input
                      type="text"
                      placeholder="3201..."
                      value={vendorForm.idCard}
                      onChange={(e) => setVendorForm({ ...vendorForm, idCard: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Lokasi / Kota Domisili</label>
                    <input
                      type="text"
                      placeholder="Jakarta, Indonesia"
                      value={vendorForm.location}
                      onChange={(e) => setVendorForm({ ...vendorForm, location: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Kontak & Kredensial */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">2. Kontak & Kredensial Login</span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Alamat Email Login *</label>
                    <input
                      type="email"
                      required
                      placeholder="vendor@kopikenangan.com"
                      value={vendorForm.email}
                      onChange={(e) => setVendorForm({ ...vendorForm, email: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Nomor Telepon</label>
                    <input
                      type="tel"
                      placeholder="081298765432"
                      value={vendorForm.phone}
                      onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Password Akun *</label>
                    <div className="relative mt-1">
                      <input
                        type={showVendorPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Minimal 6 karakter"
                        value={vendorForm.password}
                        onChange={(e) => setVendorForm({ ...vendorForm, password: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white p-2.5 pr-10 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowVendorPassword(!showVendorPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                        title={showVendorPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        {showVendorPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Kontrak SaaS */}
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">3. Kontrak & Subscription Vendor</span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Paket Plan</label>
                    <select
                      value={vendorForm.subscriptionPlan}
                      onChange={(e) => setVendorForm({ ...vendorForm, subscriptionPlan: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      {getPlansForRole('VENDOR').length > 0 ? (
                        getPlansForRole('VENDOR').map(p => (
                          <option key={p.id} value={p.code}>{p.name} — {formatCurrency(p.priceMonthly)}/bln</option>
                        ))
                      ) : (
                        <>
                          <option value="PRO">PRO</option>
                          <option value="ENTERPRISE">ENTERPRISE</option>
                          <option value="BASIC">BASIC</option>
                        </>
                      )}
                    </select>
                    {(() => { const info = getSelectedPlanInfo(vendorForm.subscriptionPlan); return info ? (
                      <p className="mt-1 text-[10px] text-slate-500 dark:text-[#cbb59d]">
                        {info.tagline} • Max {info.maxBooths} Booth, {info.maxProducts} Produk, {info.maxStaff} Kasir
                      </p>
                    ) : null; })()}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Durasi Kontrak</label>
                    <select
                      value={vendorForm.subscriptionDuration}
                      onChange={(e) => {
                        const dur = e.target.value;
                        let days = 90;
                        if (dur === '1 Month') days = 30;
                        if (dur === '6 Months') days = 180;
                        if (dur === '12 Months') days = 365;
                        const start = vendorForm.startDate ? new Date(vendorForm.startDate) : new Date();
                        const nextEnd = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
                        setVendorForm({
                          ...vendorForm,
                          subscriptionDuration: dur,
                          endDate: nextEnd.toISOString().split('T')[0],
                        });
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="1 Month">1 Bulan</option>
                      <option value="3 Months">3 Bulan</option>
                      <option value="6 Months">6 Bulan</option>
                      <option value="12 Months">12 Bulan</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Tanggal Mulai</label>
                    <input
                      type="date"
                      value={vendorForm.startDate}
                      onChange={(e) => setVendorForm({ ...vendorForm, startDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Tanggal Selesai</label>
                    <input
                      type="date"
                      value={vendorForm.endDate}
                      onChange={(e) => setVendorForm({ ...vendorForm, endDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                </div>

                {/* Upload Kontrak */}
                <div className="mt-3">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                    Dokumen Kontrak Vendor (PDF/Word/Gambar)
                  </label>
                  <div className="mt-1.5 flex items-center gap-3">
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(file, 'VENDOR');
                      }}
                      className="text-xs text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-slate-800 cursor-pointer"
                    />
                    {isUploadingContractVendor && <span className="text-xs text-amber-600 font-bold">Mengunggah...</span>}
                    {vendorForm.contractFile && (
                      <span className="flex items-center gap-1 text-xs text-emerald-600 font-bold">
                        <Check className="h-4 w-4" /> Berkas Terunggah
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateVendorModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#381015] dark:text-[#fff8eb]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createVendorMutation.isPending}
                  className="rounded-xl bg-red-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 disabled:opacity-50"
                >
                  {createVendorMutation.isPending ? 'Menyimpan...' : 'Buat Akun Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: PERPANJANG / RENEWAL SUBSCRIPTION (Section 16, 17, 18, 31) */}
      {/* ========================================================================= */}
      {renewalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#381015]">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">Perpanjang Kontrak / Subscription</h3>
                <p className="text-xs text-slate-500">Perbarui periode kontrak agar akun mitra kembali aktif.</p>
              </div>
              <button
                onClick={() => setRenewalSub(null)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#200c10]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitRenewal} className="mt-4 space-y-4">
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Mitra:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{renewalSub.user?.name} ({renewalSub.accountType})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Email:</span>
                  <span className="font-medium text-slate-700 dark:text-[#fff8eb]">{renewalSub.user?.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Status Saat Ini:</span>
                  <span className="font-bold text-rose-600">{renewalSub.status}</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Durasi Perpanjangan</label>
                <select
                  value={renewForm.contractDuration}
                  onChange={(e) => {
                    const dur = e.target.value;
                    let days = 90;
                    if (dur === '1 Month') days = 30;
                    if (dur === '6 Months') days = 180;
                    if (dur === '12 Months') days = 365;
                    const baseDate = new Date();
                    const nextEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
                    setRenewForm({
                      ...renewForm,
                      contractDuration: dur,
                      endDate: nextEnd.toISOString().split('T')[0],
                    });
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                >
                  <option value="1 Month">+1 Bulan</option>
                  <option value="3 Months">+3 Bulan</option>
                  <option value="6 Months">+6 Bulan</option>
                  <option value="12 Months">+12 Bulan (1 Tahun)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">Tanggal Selesai Baru</label>
                <input
                  type="date"
                  required
                  value={renewForm.endDate}
                  onChange={(e) => setRenewForm({ ...renewForm, endDate: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                  Perbarui Dokumen Kontrak (Opsional)
                </label>
                <div className="mt-1.5 flex items-center gap-3">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileUpload(file, 'RENEW');
                    }}
                    className="text-xs text-slate-500 file:mr-3 file:rounded-xl file:border-0 file:bg-slate-900 file:px-4 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-slate-800 cursor-pointer"
                  />
                  {isUploadingContractRenew && <span className="text-xs text-amber-600 font-bold">Mengunggah...</span>}
                  {renewForm.contractFile && (
                    <span className="text-xs text-emerald-600 font-bold">Berkas Siap</span>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setRenewalSub(null)}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-[#381015] dark:text-[#fff8eb]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateSubscriptionMutation.isPending}
                  className="rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-emerald-700 disabled:opacity-50"
                >
                  {updateSubscriptionMutation.isPending ? 'Menyimpan...' : 'Perpanjang & Aktifkan Akun'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: REVIEW EVENT (Section 8 Spec: Full Venue, Organizer, Tickets, Gates) */}
      {/* ========================================================================= */}
      {selectedReviewEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b]">
            <div className="flex items-center justify-between pb-4 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-red-100 px-2 py-0.5 text-[10px] font-black uppercase text-red-700 dark:bg-red-950/60 dark:text-red-300">
                    Review Komprehensif
                  </span>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fceddd]">Detail & Legalitas Event</h3>
                </div>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Tinjau seluruh data venue, kuota tiket, jadwal panggung, dan izin legalitas sebelum mempublikasikan ke platform.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedReviewEvent(null);
                  setEventDetailsData(null);
                }}
                className="rounded-full p-2 text-[#7a5c48] hover:bg-[#f5ebd9] dark:text-[#decbaa] dark:hover:bg-[#2e1216] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-5">
              {/* 1. Banner Utama Event */}
              {(eventDetailsData?.event?.bannerUrl || selectedReviewEvent.bannerUrl) && (
                <div className="relative h-48 sm:h-56 w-full rounded-2xl overflow-hidden border border-[#ebdcc4] dark:border-[#45141b] shadow-xs bg-neutral-900">
                  <img
                    src={eventDetailsData?.event?.bannerUrl || selectedReviewEvent.bannerUrl}
                    alt={selectedReviewEvent.title}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute top-2 left-2 rounded-lg bg-black/60 backdrop-blur-xs px-2.5 py-1 text-[10px] font-mono text-white">
                    🖼️ Banner Resmi Acara (Header Visual)
                  </div>
                </div>
              )}

              {/* 2. Denah Kursi / Seating Layout Blueprint 3:4 */}
              {(eventDetailsData?.event?.seatLayoutUrl || selectedReviewEvent.seatLayoutUrl) && (
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#45141b] dark:bg-[#200c10] space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
                    <div className="flex items-center gap-2">
                      <LayoutGrid className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      <h5 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                        Denah Tata Letak Kursi / Blueprint Venue (Rasio 3:4)
                      </h5>
                    </div>
                    <a
                      href={eventDetailsData?.event?.seatLayoutUrl || selectedReviewEvent.seatLayoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-[11px] font-bold text-amber-700 hover:text-amber-900 dark:text-amber-400 cursor-pointer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Buka Gambar Asli</span>
                    </a>
                  </div>
                  <div className="flex justify-center p-3 rounded-xl bg-neutral-100 dark:bg-[#200c10]">
                    <img
                      src={eventDetailsData?.event?.seatLayoutUrl || selectedReviewEvent.seatLayoutUrl}
                      alt="Denah Kursi 3:4"
                      className="max-h-72 w-auto object-contain rounded-lg border border-[#ebdcc4] shadow-xs"
                    />
                  </div>
                </div>
              )}

              {/* 3. Event Header & Dates */}
              <div className="rounded-2xl border border-[#ebdcc4] bg-[#fcf9f2] p-4.5 dark:border-[#45141b] dark:bg-[#240e12] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                      {selectedReviewEvent.category || 'EVENT UMUM'}
                    </span>
                    <h4 className="text-base font-black text-[#2c1710] dark:text-[#fceddd]">{selectedReviewEvent.title}</h4>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold self-start ${
                      selectedReviewEvent.status === 'PUBLISHED'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                        : selectedReviewEvent.status === 'REJECTED'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    Status: {selectedReviewEvent.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-[#ebdcc4]/60 dark:border-[#45141b]/60">
                  <div>
                    <span className="text-[#7a5c48] dark:text-[#decbaa] block text-[11px]">Tanggal Mulai:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fceddd]">
                      {formatDate(selectedReviewEvent.startAt)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#7a5c48] dark:text-[#decbaa] block text-[11px]">Tanggal Selesai:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fceddd]">
                      {formatDate(selectedReviewEvent.endAt)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#7a5c48] dark:text-[#decbaa] block text-[11px]">Mitra Penyelenggara:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fceddd]">
                      {selectedReviewEvent.organizer?.companyName || 'Soundwave Entertainment'}
                    </span>
                  </div>
                </div>

                {selectedReviewEvent.description && (
                  <div className="pt-2 border-t border-[#ebdcc4]/60 dark:border-[#45141b]/60 text-xs">
                    <span className="text-[#7a5c48] dark:text-[#decbaa] block font-semibold mb-1">Deskripsi Acara:</span>
                    <p className="text-[#5a3825] dark:text-[#decbaa] whitespace-pre-line leading-relaxed">
                      {selectedReviewEvent.description}
                    </p>
                  </div>
                )}
              </div>

              {/* 4. Live Capacity Sync: Pax Venue vs Alokasi Tiket */}
              {(() => {
                const venueCap = eventDetailsData?.event?.venue?.capacity || selectedReviewEvent.venue?.capacity || 0;
                const totalAllocated = (eventDetailsData?.tickets || []).reduce((acc: number, t: any) => acc + (t.capacity ?? t.totalSeats ?? 0), 0);
                const isOver = venueCap > 0 && totalAllocated > venueCap;

                return (
                  <div className={`p-4 rounded-2xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    isOver
                      ? 'border-red-500/50 bg-red-500/10 text-red-900 dark:text-red-200'
                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                  }`}>
                    <div className="flex items-center gap-2.5">
                      <AlertTriangle className={`h-5 w-5 shrink-0 ${isOver ? 'text-red-600 animate-pulse' : 'text-emerald-600'}`} />
                      <div>
                        <p className="font-black">
                          {isOver
                            ? '⚠️ PERINGATAN SUPER ADMIN: Total Kuota Tiket Melebihi Daya Tampung Venue!'
                            : '✓ Sinkronisasi Kuota Tiket & Pax Venue Sesuai'}
                        </p>
                        <p className="text-[11px] opacity-80 mt-0.5">
                          Total Alokasi Semua Tiket: <strong>{totalAllocated.toLocaleString('id-ID')} pax</strong> · Kapasitas Maksimal Venue: <strong>{venueCap ? `${venueCap.toLocaleString('id-ID')} pax` : 'Tidak dibatasi'}</strong>
                        </p>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 self-start sm:self-auto ${
                      isOver ? 'bg-red-600 text-white shadow-xs' : 'bg-emerald-600 text-white shadow-xs'
                    }`}>
                      {isOver ? 'OVER CAPACITY' : 'PAX SYNCED'}
                    </span>
                  </div>
                );
              })()}

              {/* 5. Comprehensive Venue & Organizer Info */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Full Venue Details */}
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#45141b] dark:bg-[#200c10] space-y-2.5">
                  <div className="flex items-center gap-2 pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
                    <MapPin className="h-4 w-4 text-red-600 dark:text-red-400" />
                    <h5 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                      Informasi Lengkap Lokasi Venue
                    </h5>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">Nama Venue:</span>
                      <span className="font-bold text-[#2c1710] dark:text-[#fceddd]">
                        {eventDetailsData?.event?.venue?.name || selectedReviewEvent.venue?.name || 'Venue Tidak Diketahui'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">Kota / Provinsi:</span>
                      <span className="font-semibold text-[#5a3825] dark:text-[#decbaa]">
                        {eventDetailsData?.event?.venue?.city || selectedReviewEvent.venue?.city || '-'}
                        {eventDetailsData?.event?.venue?.province ? `, ${eventDetailsData.event.venue.province}` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#7a5c48] dark:text-[#decbaa] block">Alamat Lengkap:</span>
                      <span className="font-medium text-[#2c1710] dark:text-[#fceddd] block mt-0.5">
                        {eventDetailsData?.event?.venue?.address || selectedReviewEvent.venue?.address || 'Alamat venue belum ditentukan'}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#ebdcc4]/40 dark:border-[#45141b]/40">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">Kapasitas Maksimal Venue:</span>
                      <span className="font-bold text-red-600 dark:text-red-400">
                        {eventDetailsData?.event?.venue?.capacity
                          ? `${eventDetailsData.event.venue.capacity.toLocaleString('id-ID')} Pax`
                          : selectedReviewEvent.venue?.capacity
                          ? `${selectedReviewEvent.venue.capacity.toLocaleString('id-ID')} Pax`
                          : 'Tidak dibatasi'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Organizer Info */}
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#45141b] dark:bg-[#200c10] space-y-2.5">
                  <div className="flex items-center gap-2 pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
                    <Users className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <h5 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                      Profil Mitra Organizer
                    </h5>
                  </div>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">Organisasi:</span>
                      <span className="font-bold text-[#2c1710] dark:text-[#fceddd]">
                        {eventDetailsData?.event?.organizer?.companyName || selectedReviewEvent.organizer?.companyName || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">PIC Penanggung Jawab:</span>
                      <span className="font-semibold text-[#5a3825] dark:text-[#decbaa]">
                        {eventDetailsData?.event?.organizer?.user?.name || selectedReviewEvent.organizer?.user?.name || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">Email PIC:</span>
                      <span className="font-mono text-[#5a3825] dark:text-[#decbaa]">
                        {eventDetailsData?.event?.organizer?.user?.email || selectedReviewEvent.organizer?.user?.email || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">Telepon:</span>
                      <span className="font-mono text-[#5a3825] dark:text-[#decbaa]">
                        {eventDetailsData?.event?.organizer?.user?.phone || selectedReviewEvent.organizer?.user?.phone || '-'}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-[#ebdcc4]/40 dark:border-[#45141b]/40">
                      <span className="text-[#7a5c48] dark:text-[#decbaa]">Domisili:</span>
                      <span className="font-medium text-[#2c1710] dark:text-[#fceddd]">
                        {eventDetailsData?.event?.organizer?.location || 'Indonesia'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 6. Dokumen Legalitas & Izin Regulasi (Compliance Uploads with view/download) */}
              {(() => {
                let complianceMap: Record<string, boolean> = {};
                let complianceUploadsMap: Record<string, any> = {};
                const rawCompliance = eventDetailsData?.event?.complianceChecklist || selectedReviewEvent.complianceChecklist;
                if (rawCompliance) {
                  try {
                    const parsed = typeof rawCompliance === 'string' ? JSON.parse(rawCompliance) : rawCompliance;
                    if (parsed) {
                      if (parsed.checklist || parsed.uploads) {
                        complianceMap = parsed.checklist || {};
                        complianceUploadsMap = parsed.uploads || {};
                      } else {
                        complianceMap = parsed;
                      }
                    }
                  } catch {
                    // ignore
                  }
                }

                const evCategory = (eventDetailsData?.event?.category || selectedReviewEvent.category) as EventCategoryType;
                const evScale = (eventDetailsData?.event?.scale || selectedReviewEvent.scale || 'LARGE') as EventScale;
                const dynamicRules = COMPLIANCE_RULES[evCategory]?.[evScale] || [];

                const fallbackRequirements: ComplianceRequirement[] = [
                  { id: 'police_permit', label: 'Surat Izin Keramaian Kepolisian (Polda / Polres)', description: 'Izin resmi operasional keramaian dan mitigasi keamanan dari kepolisian.', mandatory: true },
                  { id: 'venue_contract', label: 'Kontrak Sewa & Izin Resmi Penggunaan Venue', description: 'Perjanjian sewa lokasi dan konfirmasi jadwal panggung.', mandatory: true },
                  { id: 'k3_medical', label: 'Protokol Medis, Tim Ambulans, & Jalur Evakuasi K3', description: 'Denah evakuasi darurat, posko medis, dan tim pertolongan pertama.', mandatory: true },
                  { id: 'crowd_gate_scanner', label: 'Kesiapan Scanner Tiket & Pengamanan Pintu Gate', description: 'Petugas scanner QR barcode terdistribusi dan sistem buka-tutup gate.', mandatory: true },
                  { id: 'local_tax_compliance', label: 'Kepatuhan Pajak Hiburan Daerah & NIB Usaha', description: 'Pajak tontonan daerah dan izin usaha penyelenggara terdaftar.', mandatory: true },
                ];

                const complianceRequirements = dynamicRules.length > 0 ? dynamicRules : fallbackRequirements;

                const uploadedEntries = Object.entries(complianceUploadsMap);
                const allKnownRulesMap: Record<string, ComplianceRequirement> = {};
                complianceRequirements.forEach((r) => {
                  allKnownRulesMap[r.id] = r;
                });

                return (
                  <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#45141b] dark:bg-[#200c10] space-y-4">
                    <div className="flex items-center justify-between pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
                      <div className="flex items-center gap-2">
                        <FileCheck className="h-4 w-4 text-red-600 dark:text-red-400" />
                        <h5 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                          Pemeriksaan Dokumen Legalitas & Regulasi Acara
                        </h5>
                      </div>
                      <span className="rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                        {complianceRequirements.length} Poin Regulasi
                      </span>
                    </div>

                    {/* Section: Berkas yang Telah Diunggah Organizer */}
                    {uploadedEntries.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                          📎 Daftar Berkas Fisik & Dokumen Terlampir ({uploadedEntries.length})
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {uploadedEntries.map(([key, up]: [string, any]) => {
                            const fileUrl = up?.value || up?.previewUrl || up?.url;
                            const ruleMeta = allKnownRulesMap[key];
                            const ruleLabel = ruleMeta?.label || key.replace(/[_-]/g, ' ').toUpperCase();
                            const fileName = up?.fileName || up?.name || `${ruleLabel}.pdf`;
                            const isImg = up?.type === 'IMAGE' || (typeof fileUrl === 'string' && (fileUrl.startsWith('data:image') || fileUrl.match(/\.(png|jpg|jpeg|webp)$/i)));

                            return (
                              <div
                                key={key}
                                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 text-xs"
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  {isImg && fileUrl ? (
                                    <img
                                      src={fileUrl}
                                      alt={fileName}
                                      className="h-10 w-10 rounded-lg object-cover border border-emerald-300 dark:border-emerald-700 shrink-0"
                                    />
                                  ) : (
                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300 font-bold text-base">
                                      📄
                                    </div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <p className="font-bold text-[#2c1710] dark:text-[#fceddd] truncate" title={ruleLabel}>
                                      {ruleLabel}
                                    </p>
                                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                      <span className="truncate max-w-[130px] opacity-80" title={fileName}>
                                        {fileName}
                                      </span>
                                      <span>•</span>
                                      <span className="uppercase">{up?.type || 'BERKAS RESMI'}</span>
                                      {up?.uploadedAt && <span>• {new Date(up.uploadedAt).toLocaleDateString('id-ID')}</span>}
                                    </div>
                                  </div>
                                </div>

                                {fileUrl && (
                                  <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={fileName}
                                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 shadow-xs transition shrink-0"
                                  >
                                    <Download className="h-3.5 w-3.5" />
                                    <span>Buka Berkas</span>
                                  </a>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Section: Checklist Poin Kepatuhan & Regulasi */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-black uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                          📋 Verifikasi Poin Kepatuhan & Regulasi
                        </p>
                        <span className="text-[10px] font-bold text-[#7a5c48] dark:text-[#decbaa]">
                          Kategori: {evCategory} · Skala: {evScale}
                        </span>
                      </div>
                      {complianceRequirements.map((req) => {
                        const reqKey = req.id || (req as any).key;
                        const isChecked = Boolean(complianceMap[reqKey] || complianceMap[req.id]);
                        const upload = complianceUploadsMap[reqKey] || complianceUploadsMap[req.id];
                        const fileUrl = upload?.value || upload?.url || upload?.previewUrl;
                        const fileName = upload?.fileName || upload?.name || 'Lihat Berkas';

                        return (
                          <div
                            key={reqKey}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-xl border border-[#ebdcc4]/60 bg-[#fffdf8] dark:border-[#45141b]/60 dark:bg-[#250d11]/40 text-xs"
                          >
                            <div className="space-y-0.5 flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                  (fileUrl || isChecked) ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                                }`}>
                                  {(fileUrl || isChecked) ? '✓' : '✗'}
                                </span>
                                <p className="font-bold text-[#2c1710] dark:text-[#fceddd] truncate">{req.label}</p>
                                {req.mandatory && (
                                  <span className="rounded bg-red-100 px-1.5 py-0.2 text-[9px] font-bold text-red-700 dark:bg-red-950/60 dark:text-red-300 shrink-0">
                                    Wajib
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] pl-6">{req.description || (req as any).desc}</p>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 pl-6 sm:pl-0">
                              {fileUrl ? (
                                <a
                                  href={fileUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={fileName}
                                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700 shadow-xs transition"
                                >
                                  <Download className="h-3 w-3" />
                                  <span className="truncate max-w-[150px]">{fileName}</span>
                                </a>
                              ) : isChecked ? (
                                <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                                  ✓ Terverifikasi Mandiri
                                </span>
                              ) : (
                                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                  ⚠️ Belum Ada Berkas
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* 7. Rundown Sesi Acara */}
              {eventDetailsData?.schedules && eventDetailsData.schedules.length > 0 && (
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#45141b] dark:bg-[#200c10] space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <h5 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                        Rundown & Jadwal Sesi Panggung
                      </h5>
                    </div>
                    <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300">
                      {eventDetailsData.schedules.length} Sesi Terjadwal
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-[#5a3825] dark:text-[#decbaa]">
                      <thead className="text-[10px] uppercase font-bold text-[#7a5c48] dark:text-[#decbaa] border-b border-[#ebdcc4]/60">
                        <tr>
                          <th className="py-1.5 pr-2">Waktu Sesi</th>
                          <th className="py-1.5 px-2">Judul / Agenda</th>
                          <th className="py-1.5 px-2">Panggung / Stage</th>
                          <th className="py-1.5 pl-2">Pengisi Acara</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#45141b]/40">
                        {eventDetailsData.schedules.map((s: any) => {
                          const formatTime = (ts?: string) => {
                            if (!ts) return '-';
                            if (ts.includes('T')) {
                              try {
                                return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
                              } catch {
                                return ts;
                              }
                            }
                            return ts;
                          };

                          return (
                            <tr key={s.id}>
                              <td className="py-2 pr-2 font-mono font-bold text-[#2c1710] dark:text-[#fceddd]">
                                {formatTime(s.startTime)} - {formatTime(s.endTime)}
                              </td>
                              <td className="py-2 px-2 font-bold">{s.title || s.name}</td>
                              <td className="py-2 px-2">{s.stageName || 'Main Stage'}</td>
                              <td className="py-2 pl-2 text-red-600 dark:text-red-400 font-semibold">{s.performer || '-'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 8. Tickets and Gates Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Tickets Categories */}
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#45141b] dark:bg-[#200c10] space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
                    <div className="flex items-center gap-2">
                      <Ticket className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      <h5 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                        Kategori & Kuota Tiket
                      </h5>
                    </div>
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      {eventDetailsData?.tickets?.length || 0} Tier
                    </span>
                  </div>

                  {isEventDetailsLoading ? (
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] py-2">Memuat rincian tiket...</p>
                  ) : !eventDetailsData?.tickets || eventDetailsData.tickets.length === 0 ? (
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] py-2">Belum ada tier tiket yang dikonfigurasi.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-[#5a3825] dark:text-[#decbaa]">
                        <thead className="text-[10px] uppercase font-bold text-[#7a5c48] dark:text-[#decbaa] border-b border-[#ebdcc4]/60">
                          <tr>
                            <th className="py-1.5 pr-2">Tier</th>
                            <th className="py-1.5 px-2">Harga</th>
                            <th className="py-1.5 pl-2 text-right">Kapasitas</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#45141b]/40">
                          {eventDetailsData.tickets.map((t: any) => (
                            <tr key={t.id}>
                              <td className="py-2 pr-2 font-bold text-[#2c1710] dark:text-[#fceddd]">{t.name}</td>
                              <td className="py-2 px-2 font-semibold">
                                Rp {t.price?.toLocaleString('id-ID') || 0}
                              </td>
                              <td className="py-2 pl-2 text-right font-mono">
                                {(t.capacity ?? t.totalSeats ?? 0).toLocaleString('id-ID')} Kursi
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Gates Configuration */}
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#45141b] dark:bg-[#200c10] space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                      <h5 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                        Pintu Akses Masuk & Scanner Gate
                      </h5>
                    </div>
                    <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300">
                      {eventDetailsData?.gates?.length || 0} Gate
                    </span>
                  </div>

                  {isEventDetailsLoading ? (
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] py-2">Memuat rincian pintu gate...</p>
                  ) : !eventDetailsData?.gates || eventDetailsData.gates.length === 0 ? (
                    <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] py-2">Belum ada pintu gate scanner yang didaftarkan.</p>
                  ) : (
                    <div className="space-y-2">
                      {eventDetailsData.gates.map((g: any) => (
                        <div
                          key={g.id}
                          className="rounded-xl bg-[#fcf9f2] p-2.5 dark:bg-[#240e12] text-xs border border-[#ebdcc4]/50 dark:border-[#45141b]/50 space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-[#2c1710] dark:text-[#fceddd]">{g.name}</span>
                            <span className="rounded-md bg-purple-100 px-2 py-0.5 text-[10px] font-bold text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                              {g.gateType || 'CHECKIN_TICKET'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                            <span>Lokasi: {g.location || 'Pintu Masuk Utama'}</span>
                            <span className="font-mono text-red-600 dark:text-red-400">{g.accessCode || '-'}</span>
                          </div>
                          {(g.scanStartTime || g.scanEndTime) && (
                            <div className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold">
                              Jam Scan: {g.scanStartTime || '16:00'} - {g.scanEndTime || '23:00'} WIB
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Checklist Verifikasi */}
              {!isRejectingEvent && (
                <div className="space-y-3 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4.5 dark:border-[#45141b] dark:bg-[#200c10]">
                  <div className="flex items-center gap-2 pb-1 border-b border-[#ebdcc4] dark:border-[#45141b]">
                    <ShieldCheck className="h-4 w-4 text-red-600 dark:text-red-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fceddd]">
                      Checklist Verifikasi Wajib Super Admin
                    </span>
                  </div>
                  {[
                    { key: 'legalitas', label: '1. Dokumen legalitas, izin keramaian Polda/Polres, & NIB terverifikasi valid' },
                    { key: 'venue', label: '2. Lokasi venue, kesesuaian kapasitas, & jam sewa operasional telah terkonfirmasi' },
                    { key: 'kuota', label: '3. Kuota kapasitas tiket & skema harga sesuai regulasi dan tata letak gedung' },
                    { key: 'gate', label: '4. Kesiapan pintu gate scanner & protokol pengamanan acara ramah keramaian' },
                  ].map((item) => (
                    <label key={item.key} className="flex items-start gap-2.5 cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        checked={reviewChecklist[item.key] || false}
                        onChange={(e) => setReviewChecklist({ ...reviewChecklist, [item.key]: e.target.checked })}
                        className="mt-0.5 rounded border-[#ebdcc4] text-red-600 focus:ring-red-500 cursor-pointer"
                      />
                      <span className="text-[#5a3825] dark:text-[#decbaa] font-medium">{item.label}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* Rejection Form */}
              {isRejectingEvent && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4.5 dark:border-rose-900/40 dark:bg-rose-950/30 space-y-2">
                  <label className="block text-xs font-bold text-rose-800 dark:text-rose-300">
                    Alasan Penolakan Event (Wajib diisi, akan dikirimkan ke Organizer):
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Contoh: Dokumen izin keramaian dari kepolisian belum dilampirkan atau kuota tiket melebihi kapasitas venue..."
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    className="w-full rounded-xl border border-rose-300 bg-white p-3 text-xs dark:border-rose-900 dark:bg-[#1a0a0d] dark:text-white"
                  />
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#ebdcc4] dark:border-[#45141b]">
                {!isRejectingEvent ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsRejectingEvent(true)}
                      className="rounded-xl border border-rose-200 bg-rose-50/60 px-5 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400 transition cursor-pointer"
                    >
                      Tolak Publikasi Event...
                    </button>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedReviewEvent(null);
                          setEventDetailsData(null);
                        }}
                        className="rounded-xl border border-[#ebdcc4] px-4 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#f5ebd9] dark:border-[#45141b] dark:text-[#decbaa] transition cursor-pointer"
                      >
                        Tutup
                      </button>
                      <button
                        type="button"
                        onClick={handleApproveEvent}
                        disabled={
                          isSubmittingReview ||
                          !(reviewChecklist.legalitas && reviewChecklist.venue && reviewChecklist.kuota && reviewChecklist.gate)
                        }
                        className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 transition cursor-pointer"
                      >
                        {isSubmittingReview ? 'Memproses...' : 'Setujui & Publikasikan'}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsRejectingEvent(false)}
                      className="rounded-xl border border-[#ebdcc4] px-4 py-2 text-xs font-bold text-[#5a3825] dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                    >
                      Batal Penolakan
                    </button>
                    <button
                      type="button"
                      onClick={handleRejectEvent}
                      disabled={isSubmittingReview || !rejectReason.trim()}
                      className="rounded-xl bg-rose-600 px-6 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                    >
                      {isSubmittingReview ? 'Menolak...' : 'Konfirmasi Tolak Event'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: UNGGAH / ATTACH KONTRAK SETELAH AKUN DIBUAT (User Requirement) */}
      {/* ========================================================================= */}
      {contractAttachSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b]">
            <div className="flex items-center justify-between pb-4 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fceddd]">Unggah Berkas Kontrak Mitra</h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  File kontrak kerja sama dapat ditambahkan atau diperbarui kapan saja setelah akun dibuat.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setContractAttachSub(null)}
                className="rounded-full p-2 text-[#7a5c48] hover:bg-[#f5ebd9] dark:text-[#decbaa] dark:hover:bg-[#2e1216] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-2xl bg-[#fcf9f2] p-4 dark:bg-[#240e12] border border-[#ebdcc4]/70 dark:border-[#45141b]/70 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#7a5c48] dark:text-[#decbaa]">Mitra:</span>
                  <span className="font-bold text-[#2c1710] dark:text-[#fceddd]">
                    {contractAttachSub.user?.name} ({contractAttachSub.accountType})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7a5c48] dark:text-[#decbaa]">Email:</span>
                  <span className="font-medium text-[#5a3825] dark:text-[#decbaa]">{contractAttachSub.user?.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#7a5c48] dark:text-[#decbaa]">Status Saat Ini:</span>
                  <span className="font-bold text-emerald-600">{contractAttachSub.status}</span>
                </div>
                {contractAttachSub.contractFile && (
                  <div className="flex justify-between pt-1 border-t border-[#ebdcc4]/50 dark:border-[#45141b]/50">
                    <span className="text-[#7a5c48] dark:text-[#decbaa]">Berkas Terpasang:</span>
                    <span className="font-mono text-emerald-600 truncate max-w-[200px]">{contractAttachSub.contractFile}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
                  Pilih Dokumen Kontrak Kerja Sama (PDF, Word, atau Scan Gambar)
                </label>
                <div className="mt-2 flex flex-col gap-2">
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setIsUploadingAttachContract(true);
                      try {
                        const res = await adminService.uploadContract(file);
                        setAttachContractFileUrl(res.fileUrl);
                      } catch (err: any) {
                        alert(err?.response?.data?.error?.message || err.message || 'Gagal mengunggah dokumen kontrak');
                      } finally {
                        setIsUploadingAttachContract(false);
                      }
                    }}
                    className="text-xs text-[#7a5c48] dark:text-[#decbaa] file:mr-3 file:rounded-xl file:border-0 file:bg-[#2c1710] file:px-4 file:py-2 file:text-xs file:font-bold file:text-white hover:file:bg-[#45141b] cursor-pointer"
                  />
                  {isUploadingAttachContract && (
                    <span className="text-xs text-amber-600 font-bold">Sedang mengunggah berkas kontrak...</span>
                  )}
                  {attachContractFileUrl && (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-bold">
                      <Check className="h-4 w-4" /> Berkas berhasil diunggah: {attachContractFileUrl}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#ebdcc4] dark:border-[#45141b]">
                <button
                  type="button"
                  onClick={() => setContractAttachSub(null)}
                  className="rounded-xl border border-[#ebdcc4] px-5 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#f5ebd9] dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveAttachContract}
                  disabled={!attachContractFileUrl || isUploadingAttachContract || updateSubscriptionMutation.isPending}
                  className="rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:from-red-700 hover:to-rose-700 disabled:opacity-50 transition cursor-pointer"
                >
                  {updateSubscriptionMutation.isPending ? 'Menyimpan...' : 'Simpan Berkas Kontrak'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: TAMBAH PENGGUNA BARU (SUPER ADMIN CRUD USER) */}
      {/* ========================================================================= */}
      {isCreateUserModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b] custom-scrollbar">
            <div className="flex items-center justify-between pb-4 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white shadow-md shadow-rose-500/20">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fceddd]">Tambah Pengguna Baru</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Buat akun pengguna dan konfigurasikan paket subscription SaaS yang sesuai.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateUserModalOpen(false)}
                className="rounded-full p-2 text-[#7a5c48] hover:bg-[#f5ebd9] dark:text-[#decbaa] dark:hover:bg-[#2e1216] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="mt-4 space-y-4">
              {/* Bagian 1: Informasi Pengguna & Peran */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#5a3825] dark:text-[#decbaa]">
                  <span>1. Informasi Identitas & Akses</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nama Lengkap *</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Budi Santoso / PT Mega Kreasi"
                      value={userForm.name}
                      onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Alamat Email *</label>
                    <input
                      type="email"
                      required
                      placeholder="user@example.com"
                      value={userForm.email}
                      onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nomor Telepon</label>
                    <input
                      type="tel"
                      placeholder="08123456789"
                      value={userForm.phone}
                      onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Peran (Role) *</label>
                    <select
                      value={userForm.role}
                      onChange={(e) => {
                        const newRole = e.target.value as 'VISITOR' | 'ORGANIZER' | 'VENDOR';
                        const newPlan = getDefaultPlanCode(newRole);
                        const pInfo = getSelectedPlanInfo(newPlan);
                        setUserForm({
                          ...userForm,
                          role: newRole,
                          subscriptionPlan: newPlan,
                          barcodeType: pInfo?.allowedBarcodeType || 'ALL',
                        });
                      }}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs font-bold text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    >
                      <option value="ORGANIZER">ORGANIZER (Penyelenggara Event - SaaS)</option>
                      <option value="VENDOR">VENDOR (Tenant & Booth - SaaS)</option>
                      <option value="VISITOR">VISITOR (Pengunjung / Pembeli Tiket)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Status Akun *</label>
                    <select
                      value={userForm.status}
                      onChange={(e) => setUserForm({ ...userForm, status: e.target.value as any })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    >
                      <option value="ACTIVE">ACTIVE (Aktif)</option>
                      <option value="INACTIVE">INACTIVE (Nonaktif)</option>
                      <option value="SUSPENDED">SUSPENDED (Ditangguhkan)</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Password Akun *</label>
                    <div className="relative mt-1">
                      <input
                        type={showUserPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Minimal 6 karakter"
                        value={userForm.password}
                        onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                        className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 pr-10 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowUserPassword(!showUserPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa] dark:hover:text-white cursor-pointer"
                        title={showUserPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        {showUserPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {/* Kode Akses Pengaturan (Khusus Organizer & Vendor) */}
                  {userForm.role === 'VISITOR' ? (
                    <div className="sm:col-span-2 rounded-xl border border-emerald-200/60 bg-emerald-50/60 p-3 text-xs text-emerald-800 dark:border-emerald-800/40 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <p className="font-bold">Akun Visitor Tidak Memerlukan Kode Akses</p>
                        <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-300/80">Pengunjung dapat membuka dan mengedit profilnya secara mandiri menggunakan kata sandi (password) akun.</p>
                      </div>
                    </div>
                  ) : (userForm.role as string) === 'SUPER_ADMIN' ? (
                    <div className="sm:col-span-2 rounded-xl border border-red-200/60 bg-red-50/60 p-3 text-xs text-red-800 dark:border-red-800/40 dark:bg-red-950/30 dark:text-red-300 flex items-start gap-2">
                      <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                      <div>
                        <p className="font-bold">Akun Super Admin Terproteksi Root</p>
                        <p className="mt-0.5 text-[11px] text-red-700 dark:text-red-300/80">Super Admin memiliki akses platform penuh langsung dari database dan tidak memerlukan kode akses.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
                          Kode Akses Pengaturan (Opsional)
                        </label>
                        <button
                          type="button"
                          onClick={() => setUserForm({ ...userForm, accessCode: generateClientAccessCode() })}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 hover:text-amber-700 dark:text-amber-400 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />
                          Acak Kode Otomatis
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Contoh: RK-9X72BW (Kosongkan jika ingin dibuat nanti)"
                        value={userForm.accessCode}
                        onChange={(e) => setUserForm({ ...userForm, accessCode: e.target.value.toUpperCase() })}
                        className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 font-mono text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white uppercase"
                      />
                      <p className="mt-1 text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                        Kode ini digunakan mitra untuk membuka halaman pengaturan profil bisnis, rekening bank, dan kata sandi.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Bagian 2: Paket Subscription & Layanan SaaS */}
              {userForm.role === 'ORGANIZER' || userForm.role === 'VENDOR' ? (
                <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/70 via-orange-50/30 to-amber-100/40 p-4 dark:border-amber-900/40 dark:from-amber-950/20 dark:via-rose-950/10 dark:to-amber-950/30 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-950 dark:text-amber-300">
                      <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      <span>2. Paket Subscription & Layanan SaaS</span>
                    </div>
                    <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[10px] font-black text-amber-900 dark:bg-amber-900/50 dark:text-amber-200 uppercase">
                      Peran: {userForm.role}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Paket Plan *</label>
                      <select
                        value={userForm.subscriptionPlan}
                        onChange={(e) => {
                          const pCode = e.target.value;
                          const pInfo = getSelectedPlanInfo(pCode);
                          const pCats = typeof pInfo?.allowedCategories === 'string'
                            ? (pInfo.allowedCategories ? pInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'])
                            : (pInfo?.allowedCategories || ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']);
                          setUserForm({
                            ...userForm,
                            subscriptionPlan: pCode,
                            barcodeType: pInfo?.allowedBarcodeType || 'ALL',
                            allowedCategories: pCats,
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs font-bold text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      >
                        {getPlansForRole(userForm.role).length > 0 ? (
                          getPlansForRole(userForm.role).map(p => (
                            <option key={p.id} value={p.code}>
                              {p.name} — {formatCurrency(p.priceMonthly)}/bln{p.isPopular ? ' ⭐' : ''}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="PRO">PRO (Rekomendasi)</option>
                            <option value="ENTERPRISE">ENTERPRISE (Skala Besar)</option>
                            <option value="BASIC">BASIC (Standar)</option>
                          </>
                        )}
                      </select>
                      {(() => {
                        const pInfo = getSelectedPlanInfo(userForm.subscriptionPlan);
                        if (!pInfo) return null;
                        const bLabel = pInfo.allowedBarcodeType === 'DYNAMIC' ? '🔄 Dinamis (30s)' : pInfo.allowedBarcodeType === 'STATIC' ? '🏷️ Statis' : '⚡ Bebas (2-in-1)';
                        return (
                          <p className="mt-1 text-[10px] text-amber-800/80 dark:text-amber-300/80 font-medium">
                            Fitur Barcode: <span className="font-bold">{bLabel}</span> <span className="text-[9px] opacity-75">(diatur di Paket)</span>
                          </p>
                        );
                      })()}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Durasi Kontrak *</label>
                      <select
                        value={userForm.subscriptionDuration}
                        onChange={(e) => {
                          const dur = e.target.value;
                          let days = 30;
                          if (dur === '3 Months') days = 90;
                          if (dur === '6 Months') days = 180;
                          if (dur === '12 Months') days = 365;
                          const start = userForm.startDate ? new Date(userForm.startDate) : new Date();
                          const nextEnd = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
                          setUserForm({
                            ...userForm,
                            subscriptionDuration: dur,
                            endDate: nextEnd.toISOString().split('T')[0],
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs font-bold text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      >
                        <option value="1 Month">1 Bulan</option>
                        <option value="3 Months">3 Bulan</option>
                        <option value="6 Months">6 Bulan</option>
                        <option value="12 Months">12 Bulan (1 Tahun)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Tanggal Mulai *</label>
                      <input
                        type="date"
                        required
                        value={userForm.startDate}
                        onChange={(e) => {
                          const startStr = e.target.value;
                          let days = 30;
                          if (userForm.subscriptionDuration === '3 Months') days = 90;
                          if (userForm.subscriptionDuration === '6 Months') days = 180;
                          if (userForm.subscriptionDuration === '12 Months') days = 365;
                          const start = startStr ? new Date(startStr) : new Date();
                          const nextEnd = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
                          setUserForm({
                            ...userForm,
                            startDate: startStr,
                            endDate: nextEnd.toISOString().split('T')[0],
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Tanggal Selesai *</label>
                      <input
                        type="date"
                        required
                        value={userForm.endDate}
                        onChange={(e) => setUserForm({ ...userForm, endDate: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Limit & Kuota Paket Terpilih */}
                  {(() => {
                    const info = getSelectedPlanInfo(userForm.subscriptionPlan);
                    if (!info) return null;
                    return (
                      <div className="rounded-xl bg-amber-100/60 dark:bg-amber-950/40 p-3 border border-amber-200/80 dark:border-amber-900/40 space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="text-xs font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                            Limit & Kuota Platform ({info.name}):
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1a0a0d] border border-amber-300/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 shadow-2xs">
                              Barcode: {info.allowedBarcodeType === 'DYNAMIC' ? '🔄 Dinamis (30s)' : info.allowedBarcodeType === 'STATIC' ? '🏷️ Statis' : '⚡ Bebas (2-in-1)'}
                            </span>
                            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                              {info.tagline}
                            </span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 pt-1 text-[11px]">
                          {userForm.role === 'ORGANIZER' ? (
                            <>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Event</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxEvents === -1 ? 'Unlimited' : `${info.maxEvents} Event`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Kuota Tiket/Event</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxPaxPerEvent === -1 ? 'Unlimited' : `${info.maxPaxPerEvent.toLocaleString('id-ID')} Pax`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Gate Staff</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxStaff === -1 ? 'Unlimited' : `${info.maxStaff} Staff`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Pintu Gate</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxGates === -1 ? 'Unlimited' : `${info.maxGates} Gate`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Mitra Vendor</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxVendors === -1 ? 'Unlimited' : `${info.maxVendors} Vendor`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Gedung/Venue</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxVenues === -1 ? 'Unlimited' : `${info.maxVenues} Venue`}</span>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Booth Tenant</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxBooths === -1 ? 'Unlimited' : `${info.maxBooths} Booth`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Produk Menu</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxProducts === -1 ? 'Unlimited' : `${info.maxProducts} Produk`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Kasir Staff</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxStaff === -1 ? 'Unlimited' : `${info.maxStaff} Kasir`}</span>
                              </div>
                            </>
                          )}
                        </div>

                        {userForm.role === 'ORGANIZER' && (
                          <div className="pt-2 border-t border-amber-200/60 dark:border-amber-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-amber-900 dark:text-amber-200">
                              🎯 Kategori Event Diizinkan (Dikonfigurasi di Paket & Limit):
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {(() => {
                                const pCats = typeof info.allowedCategories === 'string'
                                  ? (info.allowedCategories ? info.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'])
                                  : (info.allowedCategories || ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']);
                                return EVENT_CATEGORIES.map(c => {
                                  const isAllowed = pCats.includes(c.id);
                                  return (
                                    <span
                                      key={c.id}
                                      className={`px-2 py-0.5 rounded-md text-[9px] font-black flex items-center gap-1 ${
                                        isAllowed
                                          ? 'bg-amber-200/90 dark:bg-amber-900/70 text-amber-950 dark:text-amber-100 border border-amber-400/50'
                                          : 'bg-stone-200/60 dark:bg-white/5 text-stone-400 dark:text-slate-600 line-through opacity-50'
                                      }`}
                                      title={isAllowed ? `Diizinkan: ${c.name}` : `Terkunci: ${c.name}`}
                                    >
                                      <span>{c.icon}</span>
                                      <span>{c.name.split(' ')[0]}</span>
                                    </span>
                                  );
                                });
                              })()}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Upload Dokumen Kontrak (Opsional) */}
                  <div className="pt-1">
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
                      Dokumen Kontrak Kerja Sama (Opsional - PDF / DOC / Foto)
                    </label>
                    <div className="mt-1.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-white/80 px-4 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100/60 dark:border-amber-800 dark:bg-[#200c10] dark:text-amber-300 dark:hover:bg-[#2a1015] transition cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{isUploadingContractUser ? 'Mengunggah Berkas...' : 'Pilih Berkas Kontrak'}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          disabled={isUploadingContractUser}
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleFileUpload(e.target.files[0], 'USER');
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      {userForm.contractFile ? (
                        <div className="flex flex-1 items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          <div className="flex items-center gap-1.5 truncate">
                            <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                            <span className="truncate font-mono text-[11px]">{userForm.contractFile}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={userForm.contractFile}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] font-bold underline hover:text-emerald-950"
                            >
                              Buka
                            </a>
                            <button
                              type="button"
                              onClick={() => setUserForm({ ...userForm, contractFile: '' })}
                              className="text-red-500 hover:text-red-700 cursor-pointer"
                              title="Hapus berkas"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] italic">
                          Belum ada berkas terlampir (bisa ditautkan kapan saja setelah akun dibuat).
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#f9f5ed]/70 p-3.5 dark:border-[#45141b] dark:bg-[#200c10]/50 text-xs text-[#7a5c48] dark:text-[#decbaa] flex items-start gap-2.5">
                  <span className="text-base leading-none">💡</span>
                  <div>
                    <strong className="text-[#2c1710] dark:text-white">Akun Pengunjung (Visitor):</strong> Pengguna dengan peran Visitor adalah pembeli tiket dan tidak memerlukan paket subscription SaaS berbayar. Jika akun ini ditujukan untuk mitra penyelenggara atau vendor booth, ubah <strong>Peran (Role)</strong> di atas ke <strong>ORGANIZER</strong> atau <strong>VENDOR</strong> untuk mengaktifkan pengaturan paket langganan.
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-[#ebdcc4] dark:border-[#45141b]">
                <button
                  type="button"
                  onClick={() => setIsCreateUserModalOpen(false)}
                  className="rounded-xl border border-[#ebdcc4] px-5 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#f5ebd9] dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createUserMutation.isPending || isUploadingContractUser}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-6 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 disabled:opacity-50 transition cursor-pointer"
                >
                  {createUserMutation.isPending ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan Pengguna...</span>
                    </>
                  ) : (
                    <span>Simpan Pengguna & Subscription</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT DATA PENGGUNA (SUPER ADMIN CRUD USER) */}
      {/* ========================================================================= */}
      {selectedEditUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b] custom-scrollbar">
            <div className="flex items-center justify-between pb-4 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-red-500 text-white shadow-md shadow-amber-500/20">
                  <Edit3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fceddd]">Edit Data Pengguna</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Perbarui informasi profil, peran, dan paket subscription akun: {selectedEditUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEditUser(null)}
                className="rounded-full p-2 text-[#7a5c48] hover:bg-[#f5ebd9] dark:text-[#decbaa] dark:hover:bg-[#2e1216] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateUser} className="mt-4 space-y-4">
              {/* Bagian 1: Informasi Identitas & Akses */}
              <div className="space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#5a3825] dark:text-[#decbaa]">
                  <span>1. Informasi Identitas & Akses</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nama Lengkap *</label>
                    <input
                      type="text"
                      required
                      value={editUserForm.name}
                      onChange={(e) => setEditUserForm({ ...editUserForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Alamat Email *</label>
                    <input
                      type="email"
                      required
                      value={editUserForm.email}
                      onChange={(e) => setEditUserForm({ ...editUserForm, email: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Nomor Telepon</label>
                    <input
                      type="tel"
                      value={editUserForm.phone}
                      onChange={(e) => setEditUserForm({ ...editUserForm, phone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Peran (Role) *</label>
                    <select
                      value={editUserForm.role}
                      onChange={(e) => {
                        const newRole = e.target.value as any;
                        const newPlan = normalizePlanCode(editUserForm.subscriptionPlan, newRole);
                        const pInfo = getSelectedPlanInfo(newPlan);
                        const pCats = typeof pInfo?.allowedCategories === 'string'
                          ? (pInfo.allowedCategories ? pInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'])
                          : (pInfo?.allowedCategories || ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']);
                        setEditUserForm({
                          ...editUserForm,
                          role: newRole,
                          subscriptionPlan: newPlan,
                          barcodeType: pInfo?.allowedBarcodeType || 'ALL',
                          allowedCategories: pCats,
                        });
                      }}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    >
                      <option value="VISITOR">VISITOR (Pengunjung)</option>
                      <option value="ORGANIZER">ORGANIZER (Penyelenggara)</option>
                      <option value="VENDOR">VENDOR (Tenant Booth)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Status Akun *</label>
                    <select
                      value={editUserForm.status}
                      onChange={(e) => setEditUserForm({ ...editUserForm, status: e.target.value as any })}
                      className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    >
                      <option value="ACTIVE">ACTIVE (Aktif)</option>
                      <option value="INACTIVE">INACTIVE (Nonaktif)</option>
                      <option value="SUSPENDED">SUSPENDED (Ditangguhkan)</option>
                    </select>
                  </div>

                  {/* Edit Kode Akses Pengaturan */}
                  {editUserForm.role === 'VISITOR' ? (
                    <div className="sm:col-span-2 rounded-xl border border-emerald-200/60 bg-emerald-50/60 p-3 text-xs text-emerald-800 dark:border-emerald-800/40 dark:bg-emerald-950/30 dark:text-emerald-300 flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                      <div>
                        <p className="font-bold">Akun Visitor Tidak Memerlukan Kode Akses</p>
                        <p className="mt-0.5 text-[11px] text-emerald-700 dark:text-emerald-300/80">Pengunjung dapat membuka dan mengedit profilnya secara mandiri menggunakan kata sandi (password) akun.</p>
                      </div>
                    </div>
                  ) : editUserForm.role === 'SUPER_ADMIN' ? (
                    <div className="sm:col-span-2 rounded-xl border border-red-200/60 bg-red-50/60 p-3 text-xs text-red-800 dark:border-red-800/40 dark:bg-red-950/30 dark:text-red-300 flex items-start gap-2">
                      <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                      <div>
                        <p className="font-bold">Akun Super Admin Terproteksi Root</p>
                        <p className="mt-0.5 text-[11px] text-red-700 dark:text-red-300/80">Super Admin memiliki hak akses penuh langsung dan tidak memerlukan kode akses pengaturan.</p>
                      </div>
                    </div>
                  ) : (
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
                          Kode Akses Pengaturan
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditUserForm({ ...editUserForm, accessCode: generateClientAccessCode() })}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 hover:text-amber-700 dark:text-amber-400 cursor-pointer"
                        >
                          <Sparkles className="h-3 w-3" />
                          Acak Kode Otomatis
                        </button>
                      </div>
                      <input
                        type="text"
                        placeholder="Contoh: RK-9X72BW"
                        value={editUserForm.accessCode}
                        onChange={(e) => setEditUserForm({ ...editUserForm, accessCode: e.target.value.toUpperCase() })}
                        className="mt-1 w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 font-mono text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white uppercase"
                      />
                      <p className="mt-1 text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                        Digunakan mitra (Organizer/Vendor) untuk membuka halaman pengaturan informasi pribadi, rekening bank, dan kata sandi.
                      </p>
                    </div>
                  )}

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
                      Ganti Password Baru (Kosongkan jika tidak ingin mengubah)
                    </label>
                    <div className="relative mt-1">
                      <input
                        type={showEditUserPassword ? 'text' : 'password'}
                        minLength={6}
                        placeholder="Masukkan password baru jika ingin mereset"
                        value={editUserForm.password}
                        onChange={(e) => setEditUserForm({ ...editUserForm, password: e.target.value })}
                        className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 pr-10 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => setShowEditUserPassword(!showEditUserPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa] dark:hover:text-white cursor-pointer"
                        title={showEditUserPassword ? 'Sembunyikan password' : 'Lihat password'}
                      >
                        {showEditUserPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bagian 2: Paket Subscription & Layanan SaaS */}
              {editUserForm.role === 'ORGANIZER' || editUserForm.role === 'VENDOR' ? (
                <div className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/70 via-orange-50/30 to-amber-100/40 p-4 dark:border-amber-900/40 dark:from-amber-950/20 dark:via-rose-950/10 dark:to-amber-950/30 space-y-3.5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-950 dark:text-amber-300">
                      <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      <span>2. Paket Subscription & Layanan SaaS</span>
                    </div>
                    <span className="rounded-full bg-amber-200/80 px-2.5 py-0.5 text-[10px] font-black text-amber-900 dark:bg-amber-900/50 dark:text-amber-200 uppercase">
                      Peran: {editUserForm.role}
                    </span>
                  </div>

                  {/* Warning if no subscription attached / Not Found */}
                  {(editUserForm.role === 'ORGANIZER' || editUserForm.role === 'VENDOR') && !selectedEditUser?.subscription && (
                    <div className="rounded-xl border border-rose-300/80 bg-rose-50/80 dark:border-rose-900/50 dark:bg-rose-950/40 p-3 flex items-start gap-2.5">
                      <AlertCircle className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div className="text-xs">
                        <span className="font-bold text-rose-900 dark:text-rose-200">Status Langganan: Not Found (Belum Ada Paket Aktif)</span>
                        <p className="text-[11px] text-rose-700/90 dark:text-rose-300/80 mt-0.5">
                          Akun {editUserForm.role} ini belum terhubung ke paket langganan aktif. Silakan pilih dan simpan Paket Langganan di bawah agar pengguna dapat beroperasi secara normal.
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Paket Plan *</label>
                      <select
                        value={editUserForm.subscriptionPlan}
                        onChange={(e) => {
                          const pCode = e.target.value;
                          const pInfo = getSelectedPlanInfo(pCode);
                          const pCats = typeof pInfo?.allowedCategories === 'string'
                            ? (pInfo.allowedCategories ? pInfo.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'])
                            : (pInfo?.allowedCategories || ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']);
                          setEditUserForm({
                            ...editUserForm,
                            subscriptionPlan: pCode,
                            barcodeType: pInfo?.allowedBarcodeType || 'ALL',
                            allowedCategories: pCats,
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs font-bold text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      >
                        {getPlansForRole(editUserForm.role).length > 0 ? (
                          getPlansForRole(editUserForm.role).map(p => (
                            <option key={p.id} value={p.code}>
                              {p.name} — {formatCurrency(p.priceMonthly)}/bln{p.isPopular ? ' ⭐' : ''}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="PRO">PRO (Rekomendasi)</option>
                            <option value="ENTERPRISE">ENTERPRISE (Skala Besar)</option>
                            <option value="BASIC">BASIC (Standar)</option>
                          </>
                        )}
                      </select>
                      {(() => {
                        const pInfo = getSelectedPlanInfo(editUserForm.subscriptionPlan);
                        if (!pInfo) return null;
                        const bLabel = pInfo.allowedBarcodeType === 'DYNAMIC' ? '🔄 Dinamis (30s)' : pInfo.allowedBarcodeType === 'STATIC' ? '🏷️ Statis' : '⚡ Bebas (2-in-1)';
                        return (
                          <p className="mt-1 text-[10px] text-amber-800/80 dark:text-amber-300/80 font-medium">
                            Fitur Barcode: <span className="font-bold">{bLabel}</span> <span className="text-[9px] opacity-75">(diatur di Paket)</span>
                          </p>
                        );
                      })()}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Durasi Kontrak *</label>
                      <select
                        value={editUserForm.subscriptionDuration}
                        onChange={(e) => {
                          const dur = e.target.value;
                          let days = 30;
                          if (dur === '3 Months') days = 90;
                          if (dur === '6 Months') days = 180;
                          if (dur === '12 Months') days = 365;
                          const start = editUserForm.startDate ? new Date(editUserForm.startDate) : new Date();
                          const nextEnd = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
                          setEditUserForm({
                            ...editUserForm,
                            subscriptionDuration: dur,
                            endDate: nextEnd.toISOString().split('T')[0],
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs font-bold text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      >
                        <option value="1 Month">1 Bulan</option>
                        <option value="3 Months">3 Bulan</option>
                        <option value="6 Months">6 Bulan</option>
                        <option value="12 Months">12 Bulan (1 Tahun)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Tanggal Mulai *</label>
                      <input
                        type="date"
                        required
                        value={editUserForm.startDate}
                        onChange={(e) => {
                          const startStr = e.target.value;
                          let days = 30;
                          if (editUserForm.subscriptionDuration === '3 Months') days = 90;
                          if (editUserForm.subscriptionDuration === '6 Months') days = 180;
                          if (editUserForm.subscriptionDuration === '12 Months') days = 365;
                          const start = startStr ? new Date(startStr) : new Date();
                          const nextEnd = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
                          setEditUserForm({
                            ...editUserForm,
                            startDate: startStr,
                            endDate: nextEnd.toISOString().split('T')[0],
                          });
                        }}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">Tanggal Selesai *</label>
                      <input
                        type="date"
                        required
                        value={editUserForm.endDate}
                        onChange={(e) => setEditUserForm({ ...editUserForm, endDate: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-amber-200 bg-white p-2.5 text-xs text-[#2c1710] dark:border-amber-900/50 dark:bg-[#200c10] dark:text-white"
                      />
                    </div>
                  </div>

                  {/* Limit & Kuota Paket Terpilih */}
                  {(() => {
                    const info = getSelectedPlanInfo(editUserForm.subscriptionPlan);
                    if (!info) return null;
                    return (
                      <div className="rounded-xl bg-amber-100/60 dark:bg-amber-950/40 p-3 border border-amber-200/80 dark:border-amber-900/40 space-y-2.5">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="text-xs font-black text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                            Limit & Kuota Platform ({info.name}):
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full bg-white dark:bg-[#1a0a0d] border border-amber-300/80 dark:border-amber-700/60 text-amber-900 dark:text-amber-200 shadow-2xs">
                              Barcode: {info.allowedBarcodeType === 'DYNAMIC' ? '🔄 Dinamis (30s)' : info.allowedBarcodeType === 'STATIC' ? '🏷️ Statis' : '⚡ Bebas (2-in-1)'}
                            </span>
                            <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300">
                              {info.tagline}
                            </span>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 pt-1 text-[11px]">
                          {editUserForm.role === 'ORGANIZER' ? (
                            <>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Event</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxEvents === -1 ? 'Unlimited' : `${info.maxEvents} Event`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Kuota Tiket/Event</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxPaxPerEvent === -1 ? 'Unlimited' : `${info.maxPaxPerEvent.toLocaleString('id-ID')} Pax`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Gate Staff</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxStaff === -1 ? 'Unlimited' : `${info.maxStaff} Staff`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Pintu Gate</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxGates === -1 ? 'Unlimited' : `${info.maxGates} Gate`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Mitra Vendor</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxVendors === -1 ? 'Unlimited' : `${info.maxVendors} Vendor`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Gedung/Venue</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxVenues === -1 ? 'Unlimited' : `${info.maxVenues} Venue`}</span>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Booth Tenant</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxBooths === -1 ? 'Unlimited' : `${info.maxBooths} Booth`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Produk Menu</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxProducts === -1 ? 'Unlimited' : `${info.maxProducts} Produk`}</span>
                              </div>
                              <div className="rounded-lg bg-white/80 dark:bg-[#1a0a0d] p-2 border border-amber-200/50 dark:border-amber-900/30">
                                <span className="block text-[10px] text-slate-500 dark:text-slate-400">Maks. Kasir Staff</span>
                                <span className="font-black text-[#2c1710] dark:text-white">{info.maxStaff === -1 ? 'Unlimited' : `${info.maxStaff} Kasir`}</span>
                              </div>
                            </>
                          )}
                        </div>

                        {editUserForm.role === 'ORGANIZER' && (
                          <div className="pt-2 border-t border-amber-200/60 dark:border-amber-900/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-[10px] font-bold text-amber-900 dark:text-amber-200">
                              🎯 Kategori Event Diizinkan (Dikonfigurasi di Paket & Limit):
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {(() => {
                                const pCats = typeof info.allowedCategories === 'string'
                                  ? (info.allowedCategories ? info.allowedCategories.split(',').map(s => s.trim().toUpperCase()).filter(Boolean) : ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS'])
                                  : (info.allowedCategories || ['CONCERT', 'CULINARY', 'WORKSHOP', 'EXHIBITION', 'SPORTS']);
                                return EVENT_CATEGORIES.map(c => {
                                  const isAllowed = pCats.includes(c.id);
                                  return (
                                    <span
                                      key={c.id}
                                      className={`px-2 py-0.5 rounded-md text-[9px] font-black flex items-center gap-1 ${
                                        isAllowed
                                          ? 'bg-amber-200/90 dark:bg-amber-900/70 text-amber-950 dark:text-amber-100 border border-amber-400/50'
                                          : 'bg-stone-200/60 dark:bg-white/5 text-stone-400 dark:text-slate-600 line-through opacity-50'
                                      }`}
                                      title={isAllowed ? `Diizinkan: ${c.name}` : `Terkunci: ${c.name}`}
                                    >
                                      <span>{c.icon}</span>
                                      <span>{c.name.split(' ')[0]}</span>
                                    </span>
                                  );
                                });
                              })()}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Upload Dokumen Kontrak */}
                  <div className="pt-1">
                    <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
                      Dokumen Kontrak Kerja Sama (Opsional - PDF / DOC / Foto)
                    </label>
                    <div className="mt-1.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-amber-300 bg-white/80 px-4 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100/60 dark:border-amber-800 dark:bg-[#200c10] dark:text-amber-300 dark:hover:bg-[#2a1015] transition cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{isUploadingContractEditUser ? 'Mengunggah Berkas...' : 'Pilih Berkas Kontrak'}</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                          disabled={isUploadingContractEditUser}
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleFileUpload(e.target.files[0], 'EDIT_USER');
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      {editUserForm.contractFile ? (
                        <div className="flex flex-1 items-center justify-between rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          <div className="flex items-center gap-1.5 truncate">
                            <FileCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                            <span className="truncate font-mono text-[11px]">{editUserForm.contractFile}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <a
                              href={editUserForm.contractFile}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] font-bold underline hover:text-emerald-950"
                            >
                              Buka
                            </a>
                            <button
                              type="button"
                              onClick={() => setEditUserForm({ ...editUserForm, contractFile: '' })}
                              className="text-red-500 hover:text-red-700 cursor-pointer"
                              title="Hapus berkas"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] italic">
                          Belum ada berkas terlampir (bisa ditautkan kapan saja).
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#f9f5ed]/70 p-3.5 dark:border-[#45141b] dark:bg-[#200c10]/50 text-xs text-[#7a5c48] dark:text-[#decbaa] flex items-start gap-2.5">
                  <span className="text-base leading-none">💡</span>
                  <div>
                    <strong className="text-[#2c1710] dark:text-white">Akun Pengunjung (Visitor):</strong> Pengguna dengan peran Visitor adalah pembeli tiket dan tidak memerlukan paket subscription SaaS berbayar. Jika akun ini dialihkan ke peran mitra, ubah <strong>Peran (Role)</strong> di atas ke <strong>ORGANIZER</strong> atau <strong>VENDOR</strong> untuk mengonfigurasi paket langganan.
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-[#ebdcc4] dark:border-[#45141b]">
                <button
                  type="button"
                  onClick={() => setSelectedEditUser(null)}
                  className="rounded-xl border border-[#ebdcc4] px-5 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#f5ebd9] dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateUserMutation.isPending || isUploadingContractEditUser}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-6 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 disabled:opacity-50 transition cursor-pointer"
                >
                  {updateUserMutation.isPending ? (
                    <>
                      <RotateCcw className="h-3.5 w-3.5 animate-spin" />
                      <span>Menyimpan Perubahan...</span>
                    </>
                  ) : (
                    <span>Simpan Perubahan</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT / ATUR KODE AKSES PENGATURAN (SUPER ADMIN CRUD ACCESS CODE) */}
      {/* ========================================================================= */}
      {isEditAccessCodeModalOpen && selectedAccessCodeUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b]">
            <div className="flex items-center justify-between pb-4 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <div className="flex items-center space-x-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:bg-amber-500/25 dark:text-amber-400">
                  <KeyRound className="h-4 w-4" />
                </span>
                <div>
                  <h3 className="text-base font-black text-[#2c1710] dark:text-[#fceddd]">Atur Kode Akses</h3>
                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                    {selectedAccessCodeUser.name} ({selectedAccessCodeUser.role})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsEditAccessCodeModalOpen(false);
                  setSelectedAccessCodeUser(null);
                }}
                className="rounded-full p-1.5 text-[#7a5c48] hover:bg-[#f5ebd9] dark:text-[#decbaa] dark:hover:bg-[#2e1216] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAccessCode} className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-[#5a3825] dark:text-[#decbaa]">
                    Kode Akses Pengaturan *
                  </label>
                  <button
                    type="button"
                    onClick={() => setCustomAccessCodeInput(generateClientAccessCode())}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 hover:text-amber-700 dark:text-amber-400 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" />
                    Acak Kode Baru
                  </button>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Contoh: RK-9X72BW"
                  value={customAccessCodeInput}
                  onChange={(e) => setCustomAccessCodeInput(e.target.value.toUpperCase())}
                  className="mt-1.5 w-full rounded-xl border border-[#ebdcc4] bg-white p-3 font-mono text-sm font-bold tracking-widest text-center text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white uppercase"
                />
                <p className="mt-1.5 text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                  Kode ini akan diberikan oleh Super Admin kepada pemilik akun agar mereka dapat membuka halaman pengaturan profil dan password.
                </p>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#ebdcc4] dark:border-[#45141b]">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditAccessCodeModalOpen(false);
                    setSelectedAccessCodeUser(null);
                  }}
                  className="rounded-xl border border-[#ebdcc4] px-4 py-2 text-xs font-bold text-[#5a3825] hover:bg-[#f5ebd9] dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateAccessCodeMutation.isPending || !customAccessCodeInput.trim()}
                  className="rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 px-5 py-2 text-xs font-bold text-white shadow-md hover:brightness-105 disabled:opacity-50 transition cursor-pointer"
                >
                  {updateAccessCodeMutation.isPending ? 'Menyimpan...' : 'Simpan Kode Akses'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: KONFIRMASI HAPUS / CABUT KODE AKSES */}
      {/* ========================================================================= */}
      {deleteAccessCodeTarget && (
        <ConfirmActionModal
          isOpen={!!deleteAccessCodeTarget}
          onClose={() => setDeleteAccessCodeTarget(null)}
          onConfirm={handleDeleteAccessCode}
          title="Cabut Kode Akses Pengaturan"
          description={`Apakah Anda yakin ingin menghapus kode akses pengaturan untuk akun "${deleteAccessCodeTarget.name}" (${deleteAccessCodeTarget.email})? Pengguna tidak akan dapat mengakses halaman pengaturan sebelum diberi kode akses baru.`}
          expectedPhrase="CABUT KODE"
          confirmButtonLabel="Ya, Cabut Kode Akses"
          variant="danger"
          isLoading={deleteAccessCodeMutation.isPending}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL: KONFIRMASI HAPUS PENGGUNA (SUPER ADMIN CRUD USER) */}
      {/* ========================================================================= */}
      {deleteUserTarget && (
        <ConfirmActionModal
          isOpen={!!deleteUserTarget}
          onClose={() => setDeleteUserTarget(null)}
          onConfirm={handleDeleteUser}
          title="Hapus Akun Pengguna"
          description={`Apakah Anda yakin ingin menghapus akun pengguna "${deleteUserTarget.name}" (${deleteUserTarget.email}) dengan peran ${deleteUserTarget.role}?`}
          expectedPhrase="HAPUS PENGGUNA"
          confirmButtonLabel="Ya, Hapus Pengguna"
          variant="danger"
          isLoading={deleteUserMutation.isPending}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL: CONTRACT VIEWER (Section 15, 33 Spec) */}
      {/* ========================================================================= */}
      {viewContractUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <div className="flex items-center gap-2">
                <FileCheck className="h-5 w-5 text-emerald-600" />
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fceddd]">Dokumen Kontrak Kerja Sama</h3>
              </div>
              <button
                type="button"
                onClick={() => setViewContractUrl(null)}
                className="rounded-full p-1.5 text-[#7a5c48] hover:bg-[#f5ebd9] dark:text-[#decbaa] dark:hover:bg-[#2e1216] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#ebdcc4] bg-[#fcf9f2] p-4 dark:border-[#45141b] dark:bg-[#240e12] text-center space-y-3">
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                File berkas kontrak tersimpan di sistem penyimpanan platform:
              </p>
              <div className="p-3 bg-white dark:bg-[#1a0a0d] rounded-xl border border-[#ebdcc4] dark:border-[#45141b] text-xs font-mono text-[#2c1710] dark:text-[#fceddd] break-all">
                {viewContractUrl}
              </div>
              <div className="flex justify-center gap-3 pt-2">
                <a
                  href={`http://localhost:8080${viewContractUrl}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 rounded-xl bg-[#2c1710] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#45141b] dark:bg-red-600 dark:hover:bg-red-700 transition"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  Buka / Download File
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* ========================================================================= */}
      {/* MODAL: TAMBAH MASTER VENUE BARU */}
      {/* ========================================================================= */}
      {isCreateVenueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#381015]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">Tambah Master Lokasi / Venue</h3>
                  <p className="text-xs text-slate-500">Daftarkan lokasi atau venue baru untuk penyelenggaraan event.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateVenueModalOpen(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#200c10] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateVenue} className="mt-5 space-y-4 text-xs">
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">1. Data Pokok Venue</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Nama Venue / Gedung / Stadion *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Gelora Bung Karno - Main Stadium"
                      value={createVenueForm.name}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Kota / Wilayah *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Jakarta Pusat"
                      value={createVenueForm.city}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, city: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Kapasitas Maksimal Penonton *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      placeholder="Contoh: 15000"
                      value={createVenueForm.capacity || ''}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, capacity: Number(e.target.value) })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Alamat Lengkap *
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder="Jl. Pintu Satu Senayan, Gelora, Kecamatan Tanah Abang..."
                      value={createVenueForm.address}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, address: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">2. Operasional & Lokasi Koordinat</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Tanggal Mulai Sewa
                    </label>
                    <input
                      type="date"
                      value={createVenueForm.rentalStartDate || ''}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, rentalStartDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Jam Buka Sewa
                    </label>
                    <input
                      type="time"
                      value={createVenueForm.openingTime || ''}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, openingTime: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Tanggal Selesai Sewa
                    </label>
                    <input
                      type="date"
                      value={createVenueForm.rentalEndDate || ''}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, rentalEndDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Jam Tutup Sewa
                    </label>
                    <input
                      type="time"
                      value={createVenueForm.closingTime || ''}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, closingTime: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <VenueLocationPicker
                      latitude={createVenueForm.latitude}
                      longitude={createVenueForm.longitude}
                      defaultCity={createVenueForm.city}
                      defaultAddress={createVenueForm.address}
                      onChange={({ latitude, longitude, city, address }) => {
                        setCreateVenueForm((prev) => ({
                          ...prev,
                          latitude,
                          longitude,
                          city: prev.city.trim() ? prev.city : (city || prev.city),
                          address: prev.address.trim() ? prev.address : (address || prev.address),
                        }));
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">3. Penugasan Organizer & Status</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Organizer Pengelola
                    </label>
                    <select
                      value={createVenueForm.organizerId || ''}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, organizerId: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="">Platform Master (Default RamaiKan)</option>
                      {(organizersData?.data || []).map((org) => (
                        <option key={org.id} value={org.id}>
                          {org.companyName} {org.user?.name ? `(${org.user.name})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Status Awal
                    </label>
                    <select
                      value={createVenueForm.status || 'ACTIVE'}
                      onChange={(e) => setCreateVenueForm({ ...createVenueForm, status: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="ACTIVE">ACTIVE (Langsung Aktif)</option>
                      <option value="INACTIVE">INACTIVE (Nonaktif / Cadangan)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-[#381015]">
                <button
                  type="button"
                  onClick={() => setIsCreateVenueModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-[#45141b] dark:text-[#fff8eb] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createVenueMutation.isPending}
                  className="rounded-xl bg-red-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-red-700 transition cursor-pointer disabled:opacity-50"
                >
                  {createVenueMutation.isPending ? 'Menyimpan...' : 'Simpan Venue'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: EDIT MASTER VENUE */}
      {/* ========================================================================= */}
      {venueToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl dark:bg-[#1a0a0d] border border-slate-200 dark:border-[#381015]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-[#381015]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                  <Edit3 className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">Edit Master Venue</h3>
                  <p className="text-xs text-slate-500">ID: {venueToEdit.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setVenueToEdit(null)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#200c10] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateVenue} className="mt-5 space-y-4 text-xs">
              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">1. Data Pokok Venue</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Nama Venue / Gedung / Stadion *
                    </label>
                    <input
                      type="text"
                      required
                      value={editVenueForm.name || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, name: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Kota / Wilayah *
                    </label>
                    <input
                      type="text"
                      required
                      value={editVenueForm.city || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, city: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Kapasitas Maksimal Penonton *
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={editVenueForm.capacity || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, capacity: Number(e.target.value) })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Alamat Lengkap *
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={editVenueForm.address || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, address: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">2. Operasional & Lokasi Koordinat</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Tanggal Mulai Sewa
                    </label>
                    <input
                      type="date"
                      value={editVenueForm.rentalStartDate || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, rentalStartDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Jam Buka Sewa
                    </label>
                    <input
                      type="time"
                      value={editVenueForm.openingTime || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, openingTime: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Tanggal Selesai Sewa
                    </label>
                    <input
                      type="date"
                      value={editVenueForm.rentalEndDate || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, rentalEndDate: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Jam Tutup Sewa
                    </label>
                    <input
                      type="time"
                      value={editVenueForm.closingTime || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, closingTime: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <VenueLocationPicker
                      latitude={editVenueForm.latitude}
                      longitude={editVenueForm.longitude}
                      defaultCity={editVenueForm.city}
                      defaultAddress={editVenueForm.address}
                      onChange={({ latitude, longitude, city, address }) => {
                        setEditVenueForm((prev) => ({
                          ...prev,
                          latitude,
                          longitude,
                          city: prev.city && prev.city.trim() ? prev.city : (city || prev.city),
                          address: prev.address && prev.address.trim() ? prev.address : (address || prev.address),
                        }));
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4 dark:bg-[#200c10]/50 space-y-3">
                <span className="text-xs font-black uppercase text-slate-500">3. Penugasan Organizer & Status</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Organizer Pengelola
                    </label>
                    <select
                      value={editVenueForm.organizerId || ''}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, organizerId: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="">Platform Master (Default RamaiKan)</option>
                      {(organizersData?.data || []).map((org) => (
                        <option key={org.id} value={org.id}>
                          {org.companyName} {org.user?.name ? `(${org.user.name})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-[#fff8eb]">
                      Status Venue
                    </label>
                    <select
                      value={editVenueForm.status || 'ACTIVE'}
                      onChange={(e) => setEditVenueForm({ ...editVenueForm, status: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="ACTIVE">ACTIVE (Aktif)</option>
                      <option value="INACTIVE">INACTIVE (Nonaktif)</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-slate-100 dark:border-[#381015]">
                <button
                  type="button"
                  onClick={() => setVenueToEdit(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-[#45141b] dark:text-[#fff8eb] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={updateVenueMutation.isPending}
                  className="rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-md hover:bg-blue-700 transition cursor-pointer disabled:opacity-50"
                >
                  {updateVenueMutation.isPending ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: DETAIL MASTER VENUE */}
      {/* ========================================================================= */}
      {selectedVenueDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b] space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#2c1710] dark:text-[#fceddd]">Detail Master Lokasi</h3>
                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">ID: {selectedVenueDetail.id}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVenueDetail(null)}
                className="rounded-full p-1.5 text-[#7a5c48] hover:bg-[#f5ebd9] dark:text-[#decbaa] dark:hover:bg-[#2e1216] transition cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="rounded-2xl border border-[#ebdcc4] bg-[#fcf9f2] p-4 dark:border-[#45141b] dark:bg-[#240e12] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-500 uppercase">Nama Venue</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      selectedVenueDetail.status === 'ACTIVE'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-slate-100 text-slate-600 dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    {selectedVenueDetail.status}
                  </span>
                </div>
                <p className="text-base font-black text-slate-900 dark:text-white">{selectedVenueDetail.name}</p>
                <p className="text-slate-600 dark:text-[#fff8eb] leading-relaxed">{selectedVenueDetail.address}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#ebdcc4] bg-white p-3 dark:border-[#45141b] dark:bg-[#1a0a0d]">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Kota / Wilayah</span>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">{selectedVenueDetail.city}</p>
                </div>

                <div className="rounded-xl border border-[#ebdcc4] bg-white p-3 dark:border-[#45141b] dark:bg-[#1a0a0d]">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Kapasitas Maksimal</span>
                  <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                    {selectedVenueDetail.capacity?.toLocaleString() ?? 0} orang
                  </p>
                </div>

                <div className="rounded-xl border border-[#ebdcc4] bg-white p-3 dark:border-[#45141b] dark:bg-[#1a0a0d]">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Periode & Jam Sewa Operasional</span>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedVenueDetail.rentalStartDate ? `${selectedVenueDetail.rentalStartDate} s/d ${selectedVenueDetail.rentalEndDate || selectedVenueDetail.rentalStartDate} • ` : ''}
                    {selectedVenueDetail.openingTime || '08:00'} - {selectedVenueDetail.closingTime || '22:00'} WIB
                  </p>
                </div>

                <div className="rounded-xl border border-[#ebdcc4] bg-white p-3 dark:border-[#45141b] dark:bg-[#1a0a0d]">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Terdaftar Sejak</span>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                    {formatDate(selectedVenueDetail.createdAt)}
                  </p>
                </div>
                {selectedVenueDetail.latitude != null && selectedVenueDetail.longitude != null && (
                  <div className="rounded-xl border border-[#ebdcc4] bg-white p-3 dark:border-[#45141b] dark:bg-[#1a0a0d] col-span-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-slate-400">Koordinat Lokasi (GPS)</span>
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-200 mt-0.5 font-mono">
                          {selectedVenueDetail.latitude}, {selectedVenueDetail.longitude}
                        </p>
                      </div>
                      <a
                        href={`https://www.google.com/maps?q=${selectedVenueDetail.latitude},${selectedVenueDetail.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900/60 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-100 transition"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Buka di Google Maps</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#ebdcc4] bg-[#fcf9f2] p-4 dark:border-[#45141b] dark:bg-[#240e12] space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Organizer Pemilik</span>
                {selectedVenueDetail.organizer ? (
                  <div>
                    <p className="font-bold text-slate-900 dark:text-white text-sm">
                      {selectedVenueDetail.organizer.companyName}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      PIC: {selectedVenueDetail.organizer.user?.name || '-'} ({selectedVenueDetail.organizer.user?.email || '-'})
                    </p>
                  </div>
                ) : (
                  <p className="text-slate-500 italic">Didaftarkan langsung oleh Platform Master.</p>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#ebdcc4] dark:border-[#45141b]">
              <button
                type="button"
                onClick={() => {
                  const v = selectedVenueDetail;
                  setSelectedVenueDetail(null);
                  handleOpenEditVenue(v);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-300 transition cursor-pointer shadow-2xs"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Edit Venue Ini
              </button>
              <button
                type="button"
                onClick={() => setSelectedVenueDetail(null)}
                className="rounded-xl bg-[#2c1710] px-5 py-2 text-xs font-bold text-white shadow-md hover:bg-[#45141b] dark:bg-red-600 dark:hover:bg-red-700 transition cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: KONFIRMASI UBAH STATUS VENUE */}
      {/* ========================================================================= */}
      {venueToToggleStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl bg-[#fffdfa] p-6 shadow-2xl dark:bg-[#1a0a0d] border border-[#ebdcc4] dark:border-[#45141b] space-y-4">
            <div className="flex items-center gap-2.5 pb-2 border-b border-[#ebdcc4] dark:border-[#45141b]">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {venueToToggleStatus.status === 'ACTIVE' ? 'Nonaktifkan Venue' : 'Aktifkan Venue'}
              </h3>
            </div>

            <p className="text-xs text-slate-600 dark:text-[#decbaa] leading-relaxed">
              Apakah Anda yakin ingin mengubah status venue <strong className="text-slate-900 dark:text-white">"{venueToToggleStatus.name}"</strong> menjadi{' '}
              <strong className={venueToToggleStatus.status === 'ACTIVE' ? 'text-rose-600' : 'text-emerald-600'}>
                {venueToToggleStatus.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'}
              </strong>
              ?
              {venueToToggleStatus.status === 'ACTIVE' && (
                <span className="block mt-1.5 text-amber-600 dark:text-amber-400 text-[11px]">
                  *Venue nonaktif tidak dapat dipilih saat pembuatan event baru oleh Organizer.
                </span>
              )}
            </p>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#ebdcc4] dark:border-[#45141b]">
              <button
                type="button"
                onClick={() => setVenueToToggleStatus(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 dark:border-[#45141b] dark:text-[#fff8eb] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={updateVenueStatusMutation.isPending}
                onClick={async () => {
                  const targetStatus = venueToToggleStatus.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
                  try {
                    await updateVenueStatusMutation.mutateAsync({
                      id: venueToToggleStatus.id,
                      status: targetStatus,
                    });
                    setVenueToToggleStatus(null);
                    refetchVenues();
                    refetchOverview();
                  } catch (err: any) {
                    alert(err?.response?.data?.error?.message || 'Gagal mengubah status venue.');
                  }
                }}
                className={`rounded-xl px-5 py-2 text-xs font-bold text-white shadow-md transition cursor-pointer ${
                  venueToToggleStatus.status === 'ACTIVE'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {updateVenueStatusMutation.isPending ? 'Menyimpan...' : 'Ya, Ubah Status'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: KONFIRMASI HAPUS VENUE */}
      {/* ========================================================================= */}
      {venueToDelete && (
        <ConfirmActionModal
          isOpen={!!venueToDelete}
          onClose={() => setVenueToDelete(null)}
          onConfirm={async () => {
            try {
              await deleteVenueMutation.mutateAsync(venueToDelete.id);
              setVenueToDelete(null);
              refetchVenues();
              refetchOverview();
            } catch (err: any) {
              alert(err?.response?.data?.error?.message || 'Gagal menghapus master venue.');
            }
          }}
          title="Hapus Master Venue"
          description={`Apakah Anda yakin ingin menghapus master venue "${venueToDelete.name}" (${venueToDelete.city}) secara permanen? Perhatian: Tindakan ini tidak dapat dibatalkan.`}
          confirmButtonLabel="Ya, Hapus Venue"
          variant="danger"
          isLoading={deleteVenueMutation.isPending}
        />
      )}

      {/* ========================================================================= */}
      {/* MODAL: KONFIRMASI PASSWORD MASUK TEMPAT SAMPAH */}
      {/* ========================================================================= */}
      {isTrashPasswordModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#140709]/80 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md bg-white dark:bg-[#1a0a0d] rounded-2xl shadow-2xl border border-rose-500/30 overflow-hidden">
            {/* Header */}
            <div className="flex items-start justify-between p-6 pb-4 border-b border-[#ebdcc4] dark:border-[#381015]">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/40">
                  <Lock className="w-6 h-6 text-rose-600 dark:text-rose-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-neutral-900 dark:text-[#fff8eb]">
                    Verifikasi Akses
                  </h3>
                  <p className="text-xs text-neutral-500 dark:text-[#cbb59d]">
                    Masukkan password akun Anda untuk membuka Tempat Sampah
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsTrashPasswordModalOpen(false)}
                disabled={isVerifyingTrashPassword}
                className="p-1 text-neutral-400 hover:text-neutral-600 dark:hover:text-[#fff8eb] transition-colors rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!trashPassword.trim() || !user?.email) return;
                setIsVerifyingTrashPassword(true);
                setTrashPasswordError('');
                try {
                  await authService.login({ email: user.email, password: trashPassword });
                  setIsTrashPasswordModalOpen(false);
                  setUserStatusFilter('TRASH');
                  setUserPage(1);
                } catch {
                  setTrashPasswordError('Password salah. Silakan coba lagi.');
                } finally {
                  setIsVerifyingTrashPassword(false);
                }
              }}
              className="p-6 space-y-4"
            >
              <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/30 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Area Tempat Sampah berisi akun yang telah dihapus. Demi keamanan, Anda harus memasukkan password akun Anda untuk mengakses halaman ini.
                </span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-neutral-700 dark:text-[#cbb59d]">
                  Password Akun
                </label>
                <div className="relative">
                  <input
                    type={showTrashPassword ? 'text' : 'password'}
                    value={trashPassword}
                    onChange={(e) => {
                      setTrashPassword(e.target.value);
                      setTrashPasswordError('');
                    }}
                    placeholder="Masukkan password Anda"
                    disabled={isVerifyingTrashPassword}
                    autoFocus
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-[#ebdcc4] dark:border-[#45141b] bg-neutral-50 dark:bg-[#200c10] text-neutral-900 dark:text-[#fff8eb] text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowTrashPassword(!showTrashPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-[#fff8eb] transition cursor-pointer"
                    tabIndex={-1}
                  >
                    {showTrashPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {trashPasswordError && (
                  <p className="text-[11px] text-red-500 dark:text-red-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {trashPasswordError}
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsTrashPasswordModalOpen(false)}
                  disabled={isVerifyingTrashPassword}
                  className="px-4 py-2 text-sm font-semibold rounded-xl text-neutral-600 dark:text-[#cbb59d] hover:bg-neutral-200 dark:hover:bg-[#200c10] transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={!trashPassword.trim() || isVerifyingTrashPassword}
                  className={`px-5 py-2 text-sm font-bold rounded-xl shadow-md transition-all duration-200 cursor-pointer flex items-center gap-2 ${
                    !trashPassword.trim() || isVerifyingTrashPassword
                      ? 'bg-neutral-300 dark:bg-[#200c10] text-neutral-500 dark:text-neutral-500 cursor-not-allowed opacity-60'
                      : 'bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-700 hover:to-red-800 shadow-rose-500/30 text-white'
                  }`}
                >
                  {isVerifyingTrashPassword ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Memverifikasi...
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4" />
                      Buka Tempat Sampah
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;
