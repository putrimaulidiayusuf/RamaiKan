import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import useAuthStore from '../../stores/useAuthStore';
import useThemeStore from '../../stores/useThemeStore';
import { useBoothSales, useRefundBoothTransaction } from '../../hooks/useCashless';
import {
  useVendorOverview,
  useVendorProfile,
  useVendorBooths,
  useCreateVendorBooth,
  useUpdateVendorBooth,
  useDeleteVendorBooth,
  useAvailableEvents,
  useApplyToEvent,
  useVendorApplications,
  useVendorInvitations,
  useRespondToInvitation,
  useVendorGates,
  useConnectedEventGates,
  useCreateVendorGate,
  useDeleteVendorGate,
  useVendorProducts,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useAdjustStock,
  useAssignProductToBooth,
  useVendorCashiers,
  useCreateVendorCashier,
  useDeleteVendorCashier,
  useResetCashierCode,
  useAssignCashierToBooth,
  useUnassignCashier,
} from '../../hooks/useVendor';
import type { Booth } from '../../types/vendor';
import { ConfirmActionModal } from '../../components/common/ConfirmActionModal';
import { Pagination } from '../../components/common/Pagination';
import UsageDashboardCard from '../../components/subscription/UsageDashboardCard';
import { formatCurrency } from '../../utils';
import { getApiErrorMessage } from '../../api/client';
import {
  Store, QrCode, RefreshCw, CheckCircle2,
  X, Loader2, RotateCcw, ChevronLeft,
  DollarSign, Calendar, MapPin, Inbox, Send, Receipt,
  Check, XCircle, ShieldCheck, Menu,
  Sparkles, Sun, Moon, LogOut, Shield, Plus, Trash2, Phone,
  Package, Search, Edit3, SlidersHorizontal, KeyRound,
  AlertTriangle, AlertCircle, Layers, Eye, Info, Clock, Building2, Upload, Mail, LayoutGrid,
  Settings, FileSpreadsheet,
} from 'lucide-react';
import { exportCashierHistoryToExcel } from '../../utils/excelExportHelper';
import type {
  BoothTransaction,
  Product,
  AdjustStockPayload,
  ProductCategory,
} from '../../types';

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

// Tabs ordered by vendor operational priorities:
// 1. Ringkasan Dashboard -> 2. Katalog & Stok -> 3. Booth Saya -> 4. Pintu Gate Booth -> 5. Penjualan & Refund -> 6. Partisipasi Event -> 7. Profil
type VendorTab = 'overview' | 'products' | 'booths' | 'gates' | 'cashiers' | 'sales' | 'events' | 'profile';

export const VendorDashboardPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');

  const [isSidebarExpanded, setIsSidebarExpanded] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [eventsSubTab, setEventsSubTab] = useState<'available' | 'applications' | 'invitations'>('available');
  const [posSubTab, setPosSubTab] = useState<'cashiers' | 'my_gates' | 'connected_gates'>('cashiers');

  // Backwards-compatible redirects for sub-tabs
  useEffect(() => {
    if (rawTab === 'invitations') {
      const next = new URLSearchParams(searchParams);
      next.set('tab', 'events');
      setSearchParams(next, { replace: true });
      setEventsSubTab('invitations');
    }
    if (rawTab === 'gates') {
      const next = new URLSearchParams(searchParams);
      next.set('tab', 'cashiers');
      setSearchParams(next, { replace: true });
      setPosSubTab('my_gates');
    }
  }, [rawTab, searchParams, setSearchParams]);

  const activeTab: VendorTab = (rawTab && [
    'overview', 'products', 'booths', 'gates', 'cashiers', 'sales', 'events', 'profile'
  ].includes(rawTab as VendorTab))
    ? (rawTab as VendorTab)
    : 'overview';

  const setActiveTab = (tab: VendorTab) => {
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

  // Queries
  const { data: overviewData, isLoading: isOverviewLoading, refetch: refetchOverview } = useVendorOverview();
  const { data: profileData } = useVendorProfile();
  const { data: boothsData, isLoading: isBoothsLoading } = useVendorBooths();
  const { data: availableEventsData, isLoading: isEventsLoading } = useAvailableEvents();
  const { data: applicationsData, isLoading: isAppsLoading } = useVendorApplications();
  const { data: invitationsData, isLoading: isInvitesLoading, refetch: refetchInvites } = useVendorInvitations();
  const { data: cashiersData, isLoading: isCashiersLoading } = useVendorCashiers();

  // Cashier state
  const [showCreateCashierModal, setShowCreateCashierModal] = useState(false);
  const [cashierFormName, setCashierFormName] = useState('');
  const [cashierFormEmail, setCashierFormEmail] = useState('');
  const [cashierFormPhone, setCashierFormPhone] = useState('');
  const [cashierFormError, setCashierFormError] = useState<string | null>(null);
  const [selectedCashierQR, setSelectedCashierQR] = useState<{ loginCode: string; cashierCode: string; name: string; email: string } | null>(null);
  const [revealedCodes, setRevealedCodes] = useState<Record<string, string>>({}); // cashierId -> plain loginCode
  const createCashierMutation = useCreateVendorCashier();
  const deleteCashierMutation = useDeleteVendorCashier();
  const resetCodeMutation = useResetCashierCode();
  const assignCashierMutation = useAssignCashierToBooth();
  const unassignCashierMutation = useUnassignCashier();

  const handleOpenCreateCashier = () => {
    setCashierFormName('');
    setCashierFormEmail('');
    setCashierFormPhone('');
    setCashierFormError(null);
    setShowCreateCashierModal(true);
  };

  // Booth Selection & Product Distribution Filter State
  const [selectedBoothFilter, setSelectedBoothFilter] = useState<string>('ALL');

  // Sales & Refund State
  const [salesPage, setSalesPage] = useState(1);
  const { data: salesData, isLoading: isSalesLoading, refetch: refetchSales } = useBoothSales(salesPage, 10);
  const [selectedRefundTx, setSelectedRefundTx] = useState<BoothTransaction | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Application Modal State
  const [applyModalEvent, setApplyModalEvent] = useState<{ id: string; title: string } | null>(null);
  const [applyNotes, setApplyNotes] = useState('');

  // Mutations
  const refundBoothMutation = useRefundBoothTransaction();
  const applyMutation = useApplyToEvent();
  const respondInviteMutation = useRespondToInvitation();

  const transactions = salesData?.data ?? [];
  const pagination = salesData?.pagination;

  // Handle Refund Submission
  const handleRefundSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRefundTx || !refundReason.trim()) return;

    refundBoothMutation.mutate(
      {
        transactionId: selectedRefundTx.id,
        reason: refundReason.trim(),
      },
      {
        onSuccess: () => {
          setSelectedRefundTx(null);
          setRefundReason('');
          refetchSales();
          refetchOverview();
        },
      }
    );
  };

  // Handle Event Application Submission
  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyModalEvent) return;

    applyMutation.mutate(
      {
        eventId: applyModalEvent.id,
        notes: applyNotes.trim(),
      },
      {
        onSuccess: () => {
          setApplyModalEvent(null);
          setApplyNotes('');
          alert('Pengajuan tenant vendor berhasil dikirim ke Penyelenggara Event!');
          setEventsSubTab('applications');
        },
        onError: (err: any) => {
          alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal mengirim pengajuan vendor');
        },
      }
    );
  };

  // Gate Management State
  const [showCreateGateModal, setShowCreateGateModal] = useState(false);
  const [selectedGateForQR, setSelectedGateForQR] = useState<any | null>(null);
  const [gateToDelete, setGateToDelete] = useState<any | null>(null);

  const [gateFormName, setGateFormName] = useState('');
  const [gateFormLocation, setGateFormLocation] = useState('');
  const [gateFormAccessCode, setGateFormAccessCode] = useState('');
  const [gateFormStaffName, setGateFormStaffName] = useState('');
  const [gateFormStaffPhone, setGateFormStaffPhone] = useState('');
  const [gateFormCurrentLocation, setGateFormCurrentLocation] = useState('');

  // Gate Queries & Mutations
  const { data: vendorGatesData, isLoading: isVendorGatesLoading, refetch: refetchVendorGates } = useVendorGates();
  const { data: connectedGatesData, isLoading: isConnectedGatesLoading } = useConnectedEventGates();
  const createGateMutation = useCreateVendorGate();
  const deleteGateMutation = useDeleteVendorGate();

  // Handle Gate Creation Submission
  const handleCreateGateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gateFormName.trim()) return;

    createGateMutation.mutate(
      {
        name: gateFormName.trim(),
        eventId: undefined,
        location: gateFormLocation.trim() || undefined,
        accessCode: gateFormAccessCode.trim() || undefined,
        currentStaffName: gateFormStaffName.trim() || undefined,
        staffPhone: gateFormStaffPhone.trim() || undefined,
        currentLocation: gateFormCurrentLocation.trim() || undefined,
      },
      {
        onSuccess: () => {
          setShowCreateGateModal(false);
          setGateFormName('');
          setGateFormLocation('');
          setGateFormAccessCode('');
          setGateFormStaffName('');
          setGateFormStaffPhone('');
          setGateFormCurrentLocation('');
          refetchVendorGates();
        },
      }
    );
  };

  // Handle Delete Gate Confirmation
  const handleConfirmDeleteGate = () => {
    if (!gateToDelete) return;
    deleteGateMutation.mutate(gateToDelete.id, {
      onSuccess: () => {
        setGateToDelete(null);
        refetchVendorGates();
      },
    });
  };

  // Booth Mutations & Form State
  const createBoothMutation = useCreateVendorBooth();
  const updateBoothMutation = useUpdateVendorBooth();
  const deleteBoothMutation = useDeleteVendorBooth();

  const [showCreateBoothModal, setShowCreateBoothModal] = useState(false);
  const [editingBooth, setEditingBooth] = useState<Booth | null>(null);
  const [boothToDelete, setBoothToDelete] = useState<Booth | null>(null);

  const [boothFormEventId, setBoothFormEventId] = useState('');
  const [boothFormName, setBoothFormName] = useState('');
  const [boothFormLocation, setBoothFormLocation] = useState('');
  const [boothFormGateId, setBoothFormGateId] = useState('');
  const [boothFormCashierId, setBoothFormCashierId] = useState('');
  const [boothFormStatus, setBoothFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const activeBooths = boothsData || [];

  const handleOpenCreateBoothModal = () => {
    setBoothFormEventId(availableEventsData?.[0]?.event?.id || activeBooths?.[0]?.eventId || '');
    setBoothFormName('');
    setBoothFormLocation('');
    setBoothFormGateId('');
    setBoothFormCashierId('');
    setBoothFormStatus('ACTIVE');
    setShowCreateBoothModal(true);
  };

  const handleOpenEditBoothModal = (b: Booth) => {
    setEditingBooth(b);
    setBoothFormEventId(b.eventId || '');
    setBoothFormName(b.boothName);
    setBoothFormLocation(b.boothLocation || '');
    setBoothFormGateId(b.gateId || '');
    const currC = (cashiersData || []).find((c: any) => c.currentBoothId === b.id || c.activeAssignment?.boothId === b.id);
    setBoothFormCashierId(currC?.id || '');
    setBoothFormStatus(b.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE');
  };

  const handleCreateBoothSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!boothFormEventId || !boothFormName.trim()) {
      alert('Pilih event dan isi nama booth!');
      return;
    }
    createBoothMutation.mutate(
      {
        eventId: boothFormEventId,
        boothName: boothFormName.trim(),
        boothLocation: boothFormLocation.trim() || undefined,
        gateId: boothFormGateId ? boothFormGateId : undefined,
      },
      {
        onSuccess: (newBooth: any) => {
          if (boothFormCashierId && newBooth?.id) {
            assignCashierMutation.mutate({ cashierId: boothFormCashierId, boothId: newBooth.id });
          }
          setShowCreateBoothModal(false);
          setBoothFormName('');
          setBoothFormLocation('');
          setBoothFormGateId('');
          setBoothFormCashierId('');
        },
        onError: (err: any) => {
          alert(getApiErrorMessage(err, 'Gagal membuat booth baru.'));
        },
      }
    );
  };

  const handleUpdateBoothSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooth || !boothFormName.trim()) return;
    updateBoothMutation.mutate(
      {
        boothId: editingBooth.id,
        payload: {
          boothName: boothFormName.trim(),
          boothLocation: boothFormLocation.trim() || undefined,
          gateId: boothFormGateId ? boothFormGateId : undefined,
          status: boothFormStatus,
        },
      },
      {
        onSuccess: () => {
          const prevCashier = (cashiersData || []).find((c: any) => c.currentBoothId === editingBooth.id || c.activeAssignment?.boothId === editingBooth.id);
          if (boothFormCashierId && boothFormCashierId !== prevCashier?.id) {
            assignCashierMutation.mutate({ cashierId: boothFormCashierId, boothId: editingBooth.id });
          } else if (!boothFormCashierId && prevCashier) {
            unassignCashierMutation.mutate(prevCashier.id);
          }
          setEditingBooth(null);
        },
        onError: (err: any) => {
          alert(getApiErrorMessage(err, 'Gagal memperbarui booth.'));
        },
      }
    );
  };

  const handleConfirmDeleteBooth = () => {
    if (!boothToDelete) return;
    deleteBoothMutation.mutate(boothToDelete.id, {
      onSuccess: () => {
        setBoothToDelete(null);
      },
      onError: (err: any) => {
        alert(getApiErrorMessage(err, 'Gagal menghapus booth.'));
      },
    });
  };

  const getGateDisplayName = (gateId?: string) => {
    if (!gateId) return null;
    const connected = (connectedGatesData || []).find((g: any) => g.id === gateId);
    if (connected) return `Gate Resmi: ${connected.name}`;
    const vendorG = (vendorGatesData || []).find((g: any) => g.id === gateId);
    if (vendorG) return `Gate Vendor: ${vendorG.name}`;
    return 'Gate Khusus Terhubung';
  };

  const pendingInvitesCount = (invitationsData || []).filter((inv) => inv.status === 'PENDING').length;

  // Grid layout states (Card views)
  const [eventGridCols, setEventGridCols] = useState<1 | 2>(2);
  const [boothGridCols, setBoothGridCols] = useState<1 | 2>(2);

  // Pagination states (Max 10 per page across all lists/tables)
  const [boothPage, setBoothPage] = useState(1);
  const [vendorGatePage, setVendorGatePage] = useState(1);
  const [connectedGatePage, setConnectedGatePage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const [appPage, setAppPage] = useState(1);
  const [invitePage, setInvitePage] = useState(1);

  const paginatedBooths = activeBooths.slice((boothPage - 1) * 10, boothPage * 10);
  const paginatedVendorGates = (vendorGatesData || []).slice((vendorGatePage - 1) * 10, vendorGatePage * 10);
  const paginatedConnectedGates = (connectedGatesData || []).slice((connectedGatePage - 1) * 10, connectedGatePage * 10);
  const paginatedAvailableEvents = (availableEventsData || []).slice((eventPage - 1) * 10, eventPage * 10);
  const paginatedApplications = (applicationsData || []).slice((appPage - 1) * 10, appPage * 10);
  const paginatedInvitations = (invitationsData || []).slice((invitePage - 1) * 10, invitePage * 10);

  // ==========================================
  // Product & Stock Inventory Management
  // ==========================================
  const { data: productsData, isLoading: isProductsLoading, refetch: refetchProducts } = useVendorProducts();
  const createProductMutation = useCreateProduct();
  const updateProductMutation = useUpdateProduct();
  const deleteProductMutation = useDeleteProduct();
  const adjustStockMutation = useAdjustStock();

  const productsList = productsData || [];
  const totalProductsCount = productsList.length;
  const totalUnitsCount = productsList.reduce((acc, p) => acc + (p.stock || 0), 0);
  const lowStockCount = productsList.filter((p) => p.stock > 0 && p.stock <= p.minStockAlert).length;
  const outOfStockCount = productsList.filter((p) => p.stock <= 0 || p.status === 'OUT_OF_STOCK').length;

  // Search & Filters
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('ALL');
  const [productStockFilter, setProductStockFilter] = useState<'ALL' | 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK'>('ALL');
  const [productPage, setProductPage] = useState(1);

  // Modals state
  const [showCreateProductModal, setShowCreateProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Form states
  const [prodFormName, setProdFormName] = useState('');
  const [prodFormCategory, setProdFormCategory] = useState<ProductCategory>('FOOD');
  const [prodFormPrice, setProdFormPrice] = useState<number>(25000);
  const [prodFormCostPrice, setProdFormCostPrice] = useState<number | ''>('');
  const [prodFormStock, setProdFormStock] = useState<number>(20);
  const [prodFormMinStock, setProdFormMinStock] = useState<number>(5);
  const [prodFormBoothId, setProdFormBoothId] = useState<string>('');
  const [prodFormSku, setProdFormSku] = useState('');
  const [prodFormDescription, setProdFormDescription] = useState('');
  const [prodFormImageUrl, setProdFormImageUrl] = useState('');
  const [prodFormImageSource, setProdFormImageSource] = useState<'DEVICE' | 'URL'>('DEVICE');
  const prodImageFileInputRef = useRef<HTMLInputElement>(null);
  const prodEditImageFileInputRef = useRef<HTMLInputElement>(null);
  const [prodFormStatus, setProdFormStatus] = useState<string>('ACTIVE');

  const handleProductImageFileUpload = (file: File) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Ukuran file foto maksimal 5 MB!');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onload = () => {
        // Optimize and downscale image to max 800px on the longest side
        const maxDim = 800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setProdFormImageUrl(optimizedDataUrl);
        } else {
          setProdFormImageUrl(rawDataUrl);
        }
      };
      img.onerror = () => {
        setProdFormImageUrl(rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  // Stock Adjustment Form State
  const [adjMode, setAdjMode] = useState<'ADD' | 'SUBTRACT' | 'SET'>('ADD');
  const [adjQty, setAdjQty] = useState<number>(10);
  const [adjReason, setAdjReason] = useState<string>('');

  // Master Product -> Booth Assignment State
  const assignProductMutation = useAssignProductToBooth();
  const [assignBoothTarget, setAssignBoothTarget] = useState<any | null>(null);
  const [assignFromMasterProduct, setAssignFromMasterProduct] = useState<Product | null>(null);
  const [selectedBoothIdForAssign, setSelectedBoothIdForAssign] = useState<string>('');
  const [assignMasterProductId, setAssignMasterProductId] = useState<string>('');
  const [assignStock, setAssignStock] = useState<number>(10);
  const [assignPrice, setAssignPrice] = useState<number | ''>('');
  const [assignCashierId, setAssignCashierId] = useState<string>('');
  const [assignGateId, setAssignGateId] = useState<string>('');
  const [assignSuccessMsg, setAssignSuccessMsg] = useState<string | null>(null);
  const [assignErrorMsg, setAssignErrorMsg] = useState<string | null>(null);

  const currentAssignMasterProduct = assignFromMasterProduct || productsList.find((p) => p.id === assignMasterProductId);
  const currentAssignMaxStock = currentAssignMasterProduct?.stock ?? 0;

  // Event Detail Modal State
  const [selectedEventForDetail, setSelectedEventForDetail] = useState<any | null>(null);

  // Active Event Participation Lookup
  const activeEventParticipation = selectedEventForDetail
    ? (selectedEventForDetail.participation ||
       (availableEventsData || []).find((item: any) => item.event?.id === selectedEventForDetail?.id)?.participation ||
       (applicationsData || []).find((app: any) => app.eventId === selectedEventForDetail?.id || app.event?.id === selectedEventForDetail?.id) ||
       null)
    : null;

  const handleOpenAssignFromMasterProduct = (p: Product) => {
    setAssignFromMasterProduct(p);
    setAssignMasterProductId(p.id);
    setAssignPrice(p.price);
    setAssignStock(Math.min(p.stock || 10, 10));
    if (activeBooths.length > 0) {
      setAssignBoothTarget(activeBooths[0]);
      setSelectedBoothIdForAssign(activeBooths[0].id);
      const currC = (cashiersData || []).find((c: any) => c.currentBoothId === activeBooths[0].id || c.activeAssignment?.boothId === activeBooths[0].id);
      setAssignCashierId(currC?.id || '');
      setAssignGateId(activeBooths[0].gateId || '');
    } else {
      setAssignBoothTarget(null);
      setSelectedBoothIdForAssign('');
      setAssignCashierId('');
      setAssignGateId('');
    }
    setAssignErrorMsg(null);
    setAssignSuccessMsg(null);
  };

  const handleAssignProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetBooth = assignBoothTarget || activeBooths.find((b) => b.id === selectedBoothIdForAssign);
    const targetMasterProductId = assignFromMasterProduct ? assignFromMasterProduct.id : assignMasterProductId;
    const targetProduct = assignFromMasterProduct || productsList.find((p) => p.id === targetMasterProductId);
    const maxAvailable = targetProduct?.stock ?? 0;

    if (!targetBooth) {
      setAssignErrorMsg('Pilih booth tujuan yang valid terlebih dahulu.');
      return;
    }
    if (!targetMasterProductId || Number(assignStock) <= 0) {
      setAssignErrorMsg('Pilih produk master dan masukkan alokasi stok minimal 1.');
      return;
    }
    if (Number(assignStock) > maxAvailable) {
      setAssignErrorMsg(`Stok yang dialokasikan (${assignStock} unit) melebihi stok master yang tersedia (${maxAvailable} unit).`);
      return;
    }

    setAssignErrorMsg(null);

    // Also update cashier and gate assignment for this booth if selected
    if (assignCashierId) {
      const prevC = (cashiersData || []).find((c: any) => c.currentBoothId === targetBooth.id || c.activeAssignment?.boothId === targetBooth.id);
      if (assignCashierId !== prevC?.id) {
        assignCashierMutation.mutate({ cashierId: assignCashierId, boothId: targetBooth.id });
      }
    }
    if (assignGateId !== (targetBooth.gateId || '')) {
      updateBoothMutation.mutate({
        boothId: targetBooth.id,
        payload: { gateId: assignGateId ? assignGateId : undefined },
      });
    }

    assignProductMutation.mutate(
      {
        boothId: targetBooth.id,
        payload: {
          masterProductId: targetMasterProductId,
          stock: Number(assignStock),
          price: assignPrice !== '' ? Number(assignPrice) : undefined,
        },
      },
      {
        onSuccess: () => {
          setAssignSuccessMsg('Produk berhasil dialokasikan dan konfigurasi booth/kasir diperbarui!');
          refetchProducts();
          setTimeout(() => {
            setAssignSuccessMsg(null);
            setAssignBoothTarget(null);
            setAssignFromMasterProduct(null);
            setSelectedBoothIdForAssign('');
            setAssignMasterProductId('');
            setAssignStock(10);
            setAssignPrice('');
            setAssignCashierId('');
            setAssignGateId('');
          }, 1200);
        },
        onError: (err: any) => {
          const errMsg =
            err?.response?.data?.error?.message ||
            err?.response?.data?.message ||
            err?.message ||
            'Gagal mengalokasikan produk ke booth';
          setAssignErrorMsg(errMsg);
        },
      }
    );
  };

  // Open Handlers
  const handleOpenCreateProductModal = () => {
    setProdFormName('');
    setProdFormCategory('FOOD');
    setProdFormPrice(25000);
    setProdFormCostPrice(15000);
    setProdFormStock(20);
    setProdFormMinStock(5);
    setProdFormBoothId(''); // Produk selalu masuk ke Katalog Master Pusat terlebih dahulu
    setProdFormSku('');
    setProdFormDescription('');
    setProdFormImageUrl('');
    setProdFormImageSource('DEVICE');
    setProdFormStatus('ACTIVE');
    setShowCreateProductModal(true);
  };

  const handleOpenEditProductModal = (p: Product) => {
    setEditingProduct(p);
    setProdFormName(p.name);
    setProdFormCategory((p.category as ProductCategory) || 'FOOD');
    setProdFormPrice(p.price);
    setProdFormCostPrice(p.costPrice !== undefined && p.costPrice !== null ? p.costPrice : '');
    setProdFormStock(p.stock);
    setProdFormMinStock(p.minStockAlert);
    setProdFormBoothId(p.boothId || '');
    setProdFormSku(p.sku || '');
    setProdFormDescription(p.description || '');
    setProdFormImageUrl(p.imageUrl || '');
    setProdFormImageSource(p.imageUrl?.startsWith('http') ? 'URL' : 'DEVICE');
    setProdFormStatus(p.status || 'ACTIVE');
  };

  const handleOpenAdjustStockModal = (p: Product) => {
    setAdjustingProduct(p);
    setAdjMode('ADD');
    setAdjQty(10);
    setAdjReason('Restock pasokan baru');
  };

  // Submit Handlers
  const handleCreateProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodFormName.trim() || prodFormPrice < 0 || prodFormStock < 0) return;
    createProductMutation.mutate(
      {
        name: prodFormName.trim(),
        category: prodFormCategory,
        price: Number(prodFormPrice),
        costPrice: prodFormCostPrice === '' ? undefined : Number(prodFormCostPrice),
        stock: Number(prodFormStock),
        minStockAlert: Number(prodFormMinStock) || 5,
        boothId: prodFormBoothId ? prodFormBoothId : undefined,
        sku: prodFormSku.trim() || undefined,
        description: prodFormDescription.trim() || undefined,
        imageUrl: prodFormImageUrl.trim() || undefined,
      },
      {
        onSuccess: () => {
          setShowCreateProductModal(false);
          refetchProducts();
        },
        onError: (err: any) => {
          const errMsg =
            err?.response?.data?.error?.message ||
            err?.response?.data?.message ||
            err?.message ||
            'Gagal menambahkan produk ke katalog.';
          alert(`Gagal menambahkan produk: ${errMsg}`);
        },
      }
    );
  };

  const handleUpdateProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !prodFormName.trim() || prodFormPrice < 0) return;
    updateProductMutation.mutate(
      {
        productId: editingProduct.id,
        payload: {
          name: prodFormName.trim(),
          category: prodFormCategory,
          price: Number(prodFormPrice),
          costPrice: prodFormCostPrice === '' ? undefined : Number(prodFormCostPrice),
          stock: Number(prodFormStock),
          minStockAlert: Number(prodFormMinStock) || 5,
          boothId: prodFormBoothId ? prodFormBoothId : undefined,
          sku: prodFormSku.trim() || undefined,
          description: prodFormDescription.trim() || undefined,
          imageUrl: prodFormImageUrl.trim() || undefined,
          status: prodFormStatus,
        },
      },
      {
        onSuccess: () => {
          setEditingProduct(null);
          refetchProducts();
        },
        onError: (err: any) => {
          const errMsg =
            err?.response?.data?.error?.message ||
            err?.response?.data?.message ||
            err?.message ||
            'Gagal memperbarui produk.';
          alert(`Gagal memperbarui produk: ${errMsg}`);
        },
      }
    );
  };

  const handleAdjustStockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct) return;
    let payload: AdjustStockPayload;
    if (adjMode === 'ADD') {
      payload = { adjustment: Math.abs(adjQty), reason: adjReason.trim() || undefined };
    } else if (adjMode === 'SUBTRACT') {
      payload = { adjustment: -Math.abs(adjQty), reason: adjReason.trim() || undefined };
    } else {
      payload = { newStock: Math.max(0, adjQty), reason: adjReason.trim() || undefined };
    }
    adjustStockMutation.mutate(
      {
        productId: adjustingProduct.id,
        payload,
      },
      {
        onSuccess: () => {
          setAdjustingProduct(null);
          refetchProducts();
        },
        onError: (err: any) => {
          const errMsg =
            err?.response?.data?.error?.message ||
            err?.response?.data?.message ||
            err?.message ||
            'Gagal menyesuaikan stok produk.';
          alert(`Gagal menyesuaikan stok: ${errMsg}`);
        },
      }
    );
  };

  const handleConfirmDeleteProduct = () => {
    if (!productToDelete) return;
    deleteProductMutation.mutate(productToDelete.id, {
      onSuccess: () => {
        setProductToDelete(null);
        refetchProducts();
      },
      onError: (err: any) => {
        const errMsg =
          err?.response?.data?.error?.message ||
          err?.response?.data?.message ||
          err?.message ||
          'Gagal menghapus produk.';
        alert(`Gagal menghapus produk: ${errMsg}`);
      },
    });
  };

  // Filtered & Paginated Products (Max 10 rows per page with row numbers #1, #2, ...)
  const filteredProducts = productsList.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(productSearch.toLowerCase()) ||
      (p.sku && p.sku.toLowerCase().includes(productSearch.toLowerCase())) ||
      (p.description && p.description.toLowerCase().includes(productSearch.toLowerCase()));
    const matchesCategory = productCategoryFilter === 'ALL' || p.category === productCategoryFilter;
    let matchesStock = true;
    if (productStockFilter === 'IN_STOCK') {
      matchesStock = p.stock > p.minStockAlert;
    } else if (productStockFilter === 'LOW_STOCK') {
      matchesStock = p.stock > 0 && p.stock <= p.minStockAlert;
    } else if (productStockFilter === 'OUT_OF_STOCK') {
      matchesStock = p.stock <= 0 || p.status === 'OUT_OF_STOCK';
    }
    let matchesBooth = true;
    if (selectedBoothFilter === 'CENTRAL') {
      matchesBooth = !p.boothId;
    } else if (selectedBoothFilter !== 'ALL') {
      matchesBooth = p.boothId === selectedBoothFilter;
    }
    return matchesSearch && matchesCategory && matchesStock && matchesBooth;
  });

  const productPageSize = 10;
  const productTotalPages = Math.ceil(filteredProducts.length / productPageSize) || 1;
  const paginatedProducts = filteredProducts.slice(
    (productPage - 1) * productPageSize,
    productPage * productPageSize
  );

  // Synchronize overview metrics with booth sales transactions as fallback
  const fallbackTotalTransactions = pagination?.totalItems ?? transactions.length;
  const fallbackSuccessfulTransactions = transactions.filter((t: any) => t.status === 'PAID' || t.status === 'SUCCESS' || t.status === 'COMPLETED').length;
  const fallbackRefundedTransactions = transactions.filter((t: any) => t.status === 'REFUNDED').length;
  const fallbackTodaySales = transactions
    .filter((t: any) => t.status === 'PAID' || t.status === 'SUCCESS' || t.status === 'COMPLETED')
    .reduce((acc: number, t: any) => acc + (t.amount || 0), 0);

  const effectiveTotalTransactions = (overviewData?.total_transactions && overviewData.total_transactions > 0)
    ? overviewData.total_transactions
    : fallbackTotalTransactions;

  const effectiveSuccessfulTransactions = (overviewData?.successful_transactions && overviewData.successful_transactions > 0)
    ? overviewData.successful_transactions
    : fallbackSuccessfulTransactions;

  const effectiveRefundedTransactions = (overviewData?.refunded_transactions && overviewData.refunded_transactions > 0)
    ? overviewData.refunded_transactions
    : fallbackRefundedTransactions;

  const effectiveTodaySales = (overviewData?.today_sales && overviewData.today_sales > 0)
    ? overviewData.today_sales
    : fallbackTodaySales;

  const totalPosAndGatesCount = (cashiersData || []).length + (vendorGatesData || []).length;

  // Navigation tabs ordered by vendor operational responsibilities:
  const vendorNavItems = [
    { id: 'overview', label: 'Ringkasan Dashboard', icon: Sparkles },
    { id: 'products', label: 'Katalog & Stok', icon: Package, count: productsList.length, badge: lowStockCount > 0 ? `${lowStockCount} Menipis` : undefined },
    { id: 'booths', label: 'Booth Saya', icon: MapPin, count: activeBooths.length },
    { id: 'cashiers', label: 'Kasir & Gate POS', icon: KeyRound, count: totalPosAndGatesCount },
    { id: 'sales', label: 'Penjualan & Refund', icon: Receipt, count: effectiveTotalTransactions },
    { id: 'events', label: 'Partisipasi Event', icon: Calendar, count: (applicationsData || []).length, badge: pendingInvitesCount > 0 ? `${pendingInvitesCount} Undangan` : undefined },
    { id: 'profile', label: 'Profil Toko', icon: Store },
  ];

  return (
    <div className="flex min-h-screen w-full relative bg-transparent text-[#2c1710] dark:text-[#fff8eb]">
      {/* ========================================================================= */}
      {/* Left Full-Height Sidebar (Organizer-matched design)                       */}
      {/* ========================================================================= */}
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
                  <Sparkles className="h-5 w-5 animate-pulse text-[#fffdf0]" />
                </div>
                <div className="truncate">
                  <span className="text-xl font-black tracking-tight text-[#2c1710] dark:text-[#fff8eb] block leading-none">
                    Ramai<span className="rainbow-text">Kan</span>
                  </span>
                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider block mt-1">
                    Merchant Portal
                  </span>
                </div>
              </Link>
              <button
                type="button"
                onClick={() => setIsSidebarExpanded(false)}
                title="Ciutkan Menu"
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
              title="Perluas Menu"
              aria-label="Perluas Menu"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-400 font-black text-white shadow-md shadow-red-500/25 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
            >
              <Store className="h-5 w-5 text-white" />
            </button>
          )}
        </div>

        {/* Middle Navigation List */}
        <div className="flex-1 overflow-y-auto p-2 sm:p-2.5 space-y-1.5 no-scrollbar">
          {isSidebarExpanded && (
            <div className="px-2 py-1 mb-1 flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#7a5c48] dark:text-[#decbaa]">
                Operasional Vendor
              </span>
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9px] font-black text-amber-700 dark:text-amber-300">
                {activeBooths.length} Booth Aktif
              </span>
            </div>
          )}

          <nav className="space-y-1" aria-label="Vendor Sidebar">
            {vendorNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as VendorTab)}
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
                        <span className="absolute -top-1.5 -right-2 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-[9px] font-black text-white shadow-xs">
                          {item.count > 99 ? '99+' : item.count}
                        </span>
                      )}
                    </div>
                    {isSidebarExpanded && (
                      <span className="truncate font-bold text-xs">{item.label}</span>
                    )}
                  </div>

                  {/* Badge count */}
                  {isSidebarExpanded && item.count !== undefined && item.count > 0 && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                    }`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Quick Launch Button at Bottom */}
        <div className="p-2 sm:p-2.5 border-t border-[#ebdcc4]/80 dark:border-[#381015] space-y-1.5 shrink-0 bg-[#fffdfa]/60 dark:bg-[#1a0a0d]/60">
          <button
            type="button"
            onClick={() => setActiveTab('products')}
            title="Katalog & Stok Produk"
            className={`flex w-full items-center ${
              isSidebarExpanded ? 'justify-center space-x-2 px-3.5 py-2.5' : 'justify-center p-2.5'
            } rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 text-xs font-black text-white shadow-xs transition hover:brightness-105 active:scale-95 cursor-pointer`}
          >
            <Package className="h-4 w-4 shrink-0" />
            {isSidebarExpanded && <span>Katalog & Stok</span>}
          </button>
          <div className="relative group">
            <Link
              to="/settings"
              title="Pengaturan Akun Vendor"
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

      {/* ========================================================= */}
      {/* Mobile Backdrop Overlay                                   */}
      {/* ========================================================= */}
      {isSidebarExpanded && (
        <div
          onClick={() => setIsSidebarExpanded(false)}
          className="fixed inset-0 z-40 bg-[#140709]/40 dark:bg-[#140709]/80 backdrop-blur-md transition-all duration-300 animate-fadeIn cursor-pointer lg:hidden"
          aria-label="Tutup Menu"
        />
      )}

      {/* ========================================================= */}
      {/* Mobile Slide-Out Glass Drawer                             */}
      {/* ========================================================= */}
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
                  Portal Vendor
                </h3>
                <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  {profileData?.name || 'Vendor Merchant'}
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(false)}
              title="Tutup Menu"
              aria-label="Tutup Menu"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 text-[#7a5c48] dark:text-[#decbaa] transition active:scale-95 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="space-y-1.5" aria-label="Vendor Mobile Drawer Navigation">
            {vendorNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id as VendorTab);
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
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                    }`}>
                      {item.count}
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
              setActiveTab('products');
              setIsSidebarExpanded(false);
            }}
            className="flex w-full items-center justify-center space-x-1.5 rounded-xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3 text-xs font-black text-white shadow-xs transition hover:brightness-105 active:scale-95 cursor-pointer"
          >
            <Package className="h-4 w-4" />
            <span>Kelola Katalog & Stok</span>
          </button>
          <Link
            to="/settings"
            onClick={() => setIsSidebarExpanded(false)}
            className="flex w-full items-center justify-center space-x-1.5 rounded-xl border border-[#ebdcc4] bg-[#fffdf8] px-3.5 py-2.5 text-xs font-bold text-[#5a3825] transition hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] active:scale-95 cursor-pointer"
          >
            <Settings className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <span>Pengaturan Akun</span>
          </Link>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* Right Main Content Area (Offset by fixed sidebar width)                   */}
      {/* ========================================================================= */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-300 ${
          isSidebarExpanded ? 'lg:pl-64 xl:pl-72' : 'lg:pl-20'
        } pl-0`}
      >
        {/* Top Header Bar (Sticky) */}
        <header className="sticky top-0 z-20 h-16 border-b border-[#ebdcc4]/80 bg-[#fffdfa]/85 dark:border-[#381015]/80 dark:bg-[#1a0a0d]/85 backdrop-blur-xl flex items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center space-x-3 truncate">
            {/* Mobile Hamburger to trigger Drawer */}
            <button
              type="button"
              onClick={() => setIsSidebarExpanded(true)}
              title="Buka Menu Operasional"
              aria-label="Buka Menu"
              className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs hover:bg-[#f7edd9] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] transition active:scale-95 cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>

            <div className="flex items-center space-x-2 truncate">
              <span className="hidden sm:inline-flex items-center space-x-1 rounded-full bg-gradient-to-r from-amber-500/15 to-orange-500/15 border border-amber-300/40 dark:border-amber-900/40 px-2.5 py-0.5 text-xs font-black text-amber-900 dark:text-amber-300">
                <span>🏪</span>
                <span>Portal Vendor</span>
              </span>
              <span className="text-xs sm:text-sm font-black text-[#2c1710] dark:text-[#fff8eb] truncate">
                {profileData?.name || 'Dashboard Merchant'}
              </span>
              {profileData?.type && (
                <span className="hidden md:inline-flex rounded-full bg-amber-100 dark:bg-amber-950/80 border border-amber-200 dark:border-amber-900 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  {profileData.type}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Active Booth Pill Indicator */}
            <div className="hidden sm:flex items-center space-x-1.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/40 px-3 py-1.5 text-xs font-black text-emerald-800 dark:text-emerald-300 shadow-2xs">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>{activeBooths.length} Booth Aktif</span>
            </div>

            {/* Settings Quick Nav */}
            <Link
              to="/settings"
              title="Pengaturan Akun Vendor"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs hover:bg-amber-50 hover:border-amber-300 hover:text-amber-700 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-amber-950/40 dark:hover:border-amber-900 dark:hover:text-amber-300 transition cursor-pointer"
            >
              <Settings className="h-4 w-4" />
            </Link>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              aria-label="Toggle Theme"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] shadow-xs hover:bg-[#f7edd9] hover:text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#fef08a] dark:hover:bg-[#2d1218] transition cursor-pointer"
            >
              {theme === 'dark' ? <Moon className="h-4 w-4 text-amber-300" /> : <Sun className="h-4 w-4 text-amber-500" />}
            </button>

            {/* User Mini Profile */}
            {user && (
              <div className="hidden md:flex flex-col items-end text-right pl-1">
                <span className="text-xs font-bold text-[#2c1710] dark:text-[#fff8eb] leading-tight">
                  {user.name}
                </span>
                <span className="mt-0.5 rounded-full bg-amber-100 dark:bg-amber-950/90 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-900 px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wider">
                  VENDOR
                </span>
              </div>
            )}

            {/* Logout Button */}
            <button
              onClick={handleLogout}
              title="Keluar Akun"
              aria-label="Logout"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdf8] text-[#7a5c48] shadow-xs hover:bg-red-50 hover:border-red-300 hover:text-red-600 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:bg-red-950/40 dark:hover:border-red-900 dark:hover:text-red-400 transition cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Dashboard Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
          {/* ========================================================= */}
          {/* Quick Operational Tab Navigation Pills                    */}
          {/* ========================================================= */}
          <div className="flex items-center space-x-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Vendor Tabs">
            {vendorNavItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id as VendorTab)}
                  className={`flex items-center space-x-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all duration-200 shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25 scale-[1.02]'
                      : 'glass-card text-[#5a3825] hover:bg-amber-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${isActive ? 'scale-110' : ''}`} />
                  <span>{item.label}</span>
                  {item.count !== undefined && item.count > 0 && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#ebdcc4]/80 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                    }`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* =========================================================
              TAB: RINGKASAN DASHBOARD & KPI OPERASIONAL VENDOR
             ========================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6 animate-fadeIn">
              {/* Grand Vendor Hero Banner */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 p-6 sm:p-7 text-white shadow-xl shadow-red-500/15 border border-red-500/20">
                <div className="absolute -right-10 -bottom-10 h-56 w-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
                <div className="absolute right-36 -top-12 h-36 w-36 rounded-full bg-amber-300/20 blur-xl pointer-events-none" />

                <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-black uppercase tracking-wider backdrop-blur-md">
                        🏪 Portal Merchant Vendor
                      </span>
                      <span className="rounded-full bg-emerald-500/30 border border-emerald-300/40 px-2.5 py-0.5 text-[10px] font-bold text-emerald-100 backdrop-blur-md">
                        ● POS Cashless Aktif
                      </span>
                    </div>
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                      Ringkasan Merchant Vendor
                    </h1>
                    <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
                      Pusat kendali merchant: kelola katalog dan persediaan produk terpusat, salurkan stok ke booth event Anda, serta konfigurasikan gate akses dan pantau omzet penjualan.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowCreateProductModal(true)}
                      className="flex items-center space-x-1.5 rounded-2xl bg-white dark:bg-[#fffdf8] px-4 py-2.5 text-xs font-black text-red-700 shadow-md transition hover:bg-rose-50 hover:scale-[1.02] active:scale-95 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah Produk</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('products')}
                      className="flex items-center space-x-1.5 rounded-2xl bg-white/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95 cursor-pointer"
                    >
                      <Package className="h-4 w-4" />
                      <span>Katalog & Stok</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('booths')}
                      className="flex items-center space-x-1.5 rounded-2xl bg-white/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95 cursor-pointer"
                    >
                      <MapPin className="h-4 w-4" />
                      <span>Booth Saya</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Entitlement & Subscription Quota Dashboard (Vendor) */}
              <UsageDashboardCard
                accountType="vendor"
                accountName={user?.name}
                email={user?.email}
              />

              {/* Vendor Financial & Operational KPI Header Bar */}
              {isOverviewLoading ? (
                <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-24 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
                  {/* Card 1: Today Sales */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-4 sm:p-5 shadow-xs relative overflow-hidden group hover:-translate-y-1 hover:shadow-lg transition-all duration-300 space-y-1.5 bg-[#fffdfa] dark:bg-[#1a0a0d]">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider">Penjualan Hari Ini</span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-xs group-hover:scale-110 transition-transform">
                        <DollarSign className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                      {formatCurrency(effectiveTodaySales)}
                    </div>
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold flex items-center space-x-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Omzet wallet pengunjung</span>
                    </p>
                  </div>

                  {/* Card 2: Total Transactions */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-4 sm:p-5 shadow-xs relative overflow-hidden group hover:-translate-y-1 hover:shadow-lg transition-all duration-300 space-y-1.5 bg-[#fffdfa] dark:bg-[#1a0a0d]">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider">Total Transaksi</span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-xs group-hover:scale-110 transition-transform">
                        <Receipt className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                      {effectiveTotalTransactions}
                    </div>
                    <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">Seluruh kasir booth</p>
                  </div>

                  {/* Card 3: Successful */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-4 sm:p-5 shadow-xs relative overflow-hidden group hover:-translate-y-1 hover:shadow-lg transition-all duration-300 space-y-1.5 bg-[#fffdfa] dark:bg-[#1a0a0d]">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider">Transaksi Berhasil</span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-600 text-white shadow-xs group-hover:scale-110 transition-transform">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                      {effectiveSuccessfulTransactions}
                    </div>
                    <p className="text-[10px] text-teal-700 dark:text-teal-400 font-bold">Lunas terbayar</p>
                  </div>

                  {/* Card 4: Refunded */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-4 sm:p-5 shadow-xs relative overflow-hidden group hover:-translate-y-1 hover:shadow-lg transition-all duration-300 space-y-1.5 bg-[#fffdfa] dark:bg-[#1a0a0d]">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider">Transaksi Refund</span>
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-rose-500 to-red-600 text-white shadow-xs group-hover:scale-110 transition-transform">
                        <RotateCcw className="h-4 w-4" />
                      </div>
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-[#2c1710] dark:text-[#fff8eb] tracking-tight">
                      {effectiveRefundedTransactions}
                    </div>
                    <p className="text-[10px] text-rose-600 dark:text-rose-400 font-bold">Saldo kembali</p>
                  </div>
                </div>
              )}

              {/* Overview Quick Stats & Operational Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Booth Status Summary */}
                <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-red-600" />
                      <span>Booth Saya</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setActiveTab('booths')}
                      className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                    >
                      Lihat Semua →
                    </button>
                  </div>
                  <p className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {activeBooths.length} <span className="text-xs font-bold text-[#7a5c48] dark:text-[#decbaa]">Booth Aktif</span>
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {activeBooths.length > 0 
                      ? `${activeBooths[0].boothName} di ${activeBooths[0].event?.title || 'Event Aktif'}`
                      : 'Belum ada booth yang ditugaskan.'}
                  </p>
                </div>

                {/* Product Catalog & Low Stock Alert */}
                <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                      <Package className="h-4 w-4 text-amber-600" />
                      <span>Katalog Produk</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setActiveTab('products')}
                      className="text-xs font-bold text-amber-600 hover:underline cursor-pointer"
                    >
                      Kelola Stok →
                    </button>
                  </div>
                  <p className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {totalProductsCount} <span className="text-xs font-bold text-[#7a5c48] dark:text-[#decbaa]">Menu/Produk</span>
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {lowStockCount > 0 ? (
                      <span className="text-rose-600 font-bold">⚠️ {lowStockCount} produk stok menipis</span>
                    ) : (
                      <span className="text-emerald-600 font-bold">✓ Seluruh stok produk aman</span>
                    )}
                  </p>
                </div>

                {/* Event Participation & Invitations */}
                <div className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb] flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-purple-600" />
                      <span>Partisipasi Event</span>
                    </h4>
                    <button
                      type="button"
                      onClick={() => setActiveTab('events')}
                      className="text-xs font-bold text-purple-600 hover:underline cursor-pointer"
                    >
                      Buka Event →
                    </button>
                  </div>
                  <p className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {(applicationsData || []).length} <span className="text-xs font-bold text-[#7a5c48] dark:text-[#decbaa]">Partisipasi</span>
                  </p>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    {pendingInvitesCount > 0 ? (
                      <span className="text-blue-600 font-bold">📬 {pendingInvitesCount} undangan baru masuk</span>
                    ) : (
                      <span>Tidak ada undangan pending</span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 1: KATALOG & PENGELOLAAN STOK PRODUK BOOTH
             ========================================================= */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              {/* Header & Quick Action */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center space-x-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/20">
                      <Package className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                        Katalog & Pengelolaan Stok Booth
                      </h3>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Kelola produk yang dijual di booth Anda, pantau level inventaris stok secara real-time, dan restock pasokan.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2.5">
                  <button
                    type="button"
                    onClick={() => refetchProducts()}
                    className="flex items-center space-x-1.5 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] transition active:scale-95 cursor-pointer shadow-xs"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Perbarui</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenCreateProductModal}
                    className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/25 hover:brightness-105 transition active:scale-95 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Produk Baru</span>
                  </button>
                </div>
              </div>

              {/* 4 Summary Metric Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-4.5 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] uppercase tracking-wider">
                      Total Produk
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                      <Package className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline space-x-1.5">
                    <span className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {totalProductsCount}
                    </span>
                    <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">SKU</span>
                  </div>
                  <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">Terdaftar di katalog</span>
                </div>

                <div className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-4.5 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] uppercase tracking-wider">
                      Total Stok Fisik
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                      <Layers className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline space-x-1.5">
                    <span className="text-2xl font-black text-blue-700 dark:text-blue-400">
                      {totalUnitsCount}
                    </span>
                    <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Unit</span>
                  </div>
                  <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">Siap dijual di booth</span>
                </div>

                <div className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-4.5 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] uppercase tracking-wider">
                      Stok Menipis
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-800 dark:bg-amber-500/25 dark:text-amber-300">
                      <AlertTriangle className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline space-x-1.5">
                    <span className={`text-2xl font-black ${lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400 animate-pulse' : 'text-[#2c1710] dark:text-[#fff8eb]'}`}>
                      {lowStockCount}
                    </span>
                    <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Item</span>
                  </div>
                  <span className="text-[10px] text-amber-700 dark:text-amber-400 font-bold">
                    {lowStockCount > 0 ? 'Perlu restock pasokan!' : 'Semua aman di atas batas'}
                  </span>
                </div>

                <div className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-4.5 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] uppercase tracking-wider">
                      Stok Habis
                    </span>
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/10 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                      <XCircle className="h-4 w-4" />
                    </div>
                  </div>
                  <div className="mt-2 flex items-baseline space-x-1.5">
                    <span className={`text-2xl font-black ${outOfStockCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-[#2c1710] dark:text-[#fff8eb]'}`}>
                      {outOfStockCount}
                    </span>
                    <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Item</span>
                  </div>
                  <span className="text-[10px] text-rose-700 dark:text-rose-400 font-bold">
                    {outOfStockCount > 0 ? 'Stok produk habis' : 'Tidak ada produk kosong'}
                  </span>
                </div>
              </div>

              {/* Filter, Search & Status Pills */}
              <div className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3 shadow-xs">
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                  {/* Search Bar */}
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#7a5c48] dark:text-[#decbaa]" />
                    <input
                      type="text"
                      placeholder="Cari nama produk, SKU, atau deskripsi..."
                      value={productSearch}
                      onChange={(e) => {
                        setProductSearch(e.target.value);
                        setProductPage(1);
                      }}
                      className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] py-2.5 pl-10 pr-4 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                    />
                    {productSearch && (
                      <button
                        type="button"
                        onClick={() => setProductSearch('')}
                        className="absolute right-3 top-2.5 text-xs text-[#7a5c48] hover:text-[#2c1710] dark:text-[#decbaa]"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {/* Stock Status Pills */}
                  <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
                    {[
                      { key: 'ALL', label: 'Semua Status' },
                      { key: 'IN_STOCK', label: 'Tersedia' },
                      { key: 'LOW_STOCK', label: `Menipis ${lowStockCount > 0 ? `(${lowStockCount})` : ''}` },
                      { key: 'OUT_OF_STOCK', label: `Habis ${outOfStockCount > 0 ? `(${outOfStockCount})` : ''}` },
                    ].map((st) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => {
                          setProductStockFilter(st.key as any);
                          setProductPage(1);
                        }}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all shrink-0 cursor-pointer ${
                          productStockFilter === st.key
                            ? 'bg-neutral-900 text-white dark:bg-amber-600 dark:text-white shadow-xs'
                            : 'bg-amber-50/60 text-[#5a3825] hover:bg-amber-100/60 dark:bg-[#200c10] dark:text-[#decbaa]'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Category Pills */}
                <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
                  <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] mr-1 shrink-0">
                    Kategori:
                  </span>
                  {[
                    { key: 'ALL', label: 'Semua' },
                    { key: 'FOOD', label: '🍲 Makanan' },
                    { key: 'BEVERAGE', label: '🧋 Minuman' },
                    { key: 'SNACK', label: '🍿 Camilan' },
                    { key: 'MERCHANDISE', label: '👕 Merchandise' },
                    { key: 'OTHER', label: '📦 Lainnya' },
                  ].map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => {
                        setProductCategoryFilter(cat.key);
                        setProductPage(1);
                      }}
                      className={`rounded-xl px-3 py-1 text-[11px] font-black transition-all shrink-0 cursor-pointer ${
                        productCategoryFilter === cat.key
                          ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-xs'
                          : 'border border-[#ebdcc4] bg-[#fffdfa] text-[#5a3825] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Booth Distribution Filter Pills */}
                <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
                  <span className="text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa] mr-1 shrink-0">
                    Saluran Booth:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBoothFilter('ALL');
                      setProductPage(1);
                    }}
                    className={`rounded-xl px-3 py-1 text-[11px] font-black transition-all shrink-0 cursor-pointer ${
                      selectedBoothFilter === 'ALL'
                        ? 'bg-amber-700 text-white shadow-xs dark:bg-amber-600'
                        : 'border border-[#ebdcc4] bg-[#fffdfa] text-[#5a3825] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                    }`}
                  >
                    Semua Booth & Gudang ({productsList.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedBoothFilter('CENTRAL');
                      setProductPage(1);
                    }}
                    className={`rounded-xl px-3 py-1 text-[11px] font-black transition-all shrink-0 cursor-pointer ${
                      selectedBoothFilter === 'CENTRAL'
                        ? 'bg-amber-700 text-white shadow-xs dark:bg-amber-600'
                        : 'border border-[#ebdcc4] bg-[#fffdfa] text-[#5a3825] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                    }`}
                  >
                    Gudang Pusat Vendor ({productsList.filter((p) => !p.boothId).length})
                  </button>
                  {activeBooths.map((b) => {
                    const count = productsList.filter((p) => p.boothId === b.id).length;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSelectedBoothFilter(b.id);
                          setProductPage(1);
                        }}
                        className={`rounded-xl px-3 py-1 text-[11px] font-black transition-all shrink-0 cursor-pointer ${
                          selectedBoothFilter === b.id
                            ? 'bg-amber-700 text-white shadow-xs dark:bg-amber-600'
                            : 'border border-[#ebdcc4] bg-[#fffdfa] text-[#5a3825] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                        }`}
                      >
                        {b.boothName || `Booth #${b.id.slice(0, 6)}`} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Products Table */}
              {isProductsLoading ? (
                <div className="h-64 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : filteredProducts.length === 0 ? (
                <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-12 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] shadow-md space-y-3">
                  <Package className="mx-auto h-12 w-12 text-[#ebdcc4] dark:text-[#45141b]" />
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {productSearch || productCategoryFilter !== 'ALL' || productStockFilter !== 'ALL' || selectedBoothFilter !== 'ALL'
                      ? 'Tidak ada produk yang cocok dengan filter pencarian.'
                      : 'Belum ada produk yang didaftarkan di katalog booth merchant.'}
                  </h4>
                  <p className="max-w-md mx-auto text-[11px]">
                    Tambahkan menu makanan, minuman, atau merchandise yang akan Anda salurkan ke booth.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreateProductModal}
                    className="inline-flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/25 hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Produk Pertama</span>
                  </button>
                </div>
              ) : (
                <div className="glass-card overflow-x-auto rounded-3xl border border-[#ebdcc4] dark:border-[#381015] shadow-md">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#ebdcc4] bg-gradient-to-r from-amber-500/10 via-rose-500/5 to-amber-500/10 text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                      <tr>
                        <th className="p-3.5 font-black w-14">#</th>
                        <th className="p-3.5 font-black">Produk & SKU</th>
                        <th className="p-3.5 font-black">Kategori</th>
                        <th className="p-3.5 font-black">Harga Jual & Margin</th>
                        <th className="p-3.5 font-black">Lokasi Booth</th>
                        <th className="p-3.5 font-black">Stok & Status</th>
                        <th className="p-3.5 font-black text-right">Aksi Cepat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#381015]/40 text-[#2c1710] dark:text-[#fff8eb]">
                      {paginatedProducts.map((p, index) => {
                        const rowNumber = (productPage - 1) * productPageSize + index + 1;
                        const isOutOfStock = p.stock <= 0 || p.status === 'OUT_OF_STOCK';
                        const isLowStock = !isOutOfStock && p.stock <= p.minStockAlert;
                        const marginAmount = p.costPrice ? p.price - p.costPrice : null;
                        const marginPercent = p.costPrice && p.costPrice > 0 ? Math.round(((p.price - p.costPrice) / p.costPrice) * 100) : null;

                        const categoryBadges: Record<string, { label: string; bg: string; text: string }> = {
                          FOOD: { label: '🍲 Makanan', bg: 'bg-emerald-500/10 dark:bg-emerald-500/20', text: 'text-emerald-700 dark:text-emerald-300' },
                          BEVERAGE: { label: '🧋 Minuman', bg: 'bg-blue-500/10 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-300' },
                          SNACK: { label: '🍿 Camilan', bg: 'bg-amber-500/10 dark:bg-amber-500/20', text: 'text-amber-800 dark:text-amber-300' },
                          MERCHANDISE: { label: '👕 Merch', bg: 'bg-purple-500/10 dark:bg-purple-500/20', text: 'text-purple-700 dark:text-purple-300' },
                          OTHER: { label: '📦 Lainnya', bg: 'bg-neutral-500/10 dark:bg-neutral-500/20', text: 'text-neutral-700 dark:text-neutral-300' },
                        };
                        const catBadge = categoryBadges[p.category] || categoryBadges['OTHER'];

                        return (
                          <tr key={p.id} className="hover:bg-amber-500/5 dark:hover:bg-white/5 transition-colors">
                            {/* Row Number (strict format #1, #2, ...) */}
                            <td className="p-3.5">
                              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 font-mono text-[11px] font-black text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                                #{rowNumber}
                              </div>
                            </td>

                            {/* Product Info & SKU */}
                            <td className="p-3.5">
                              <div className="flex items-center space-x-3">
                                {p.imageUrl ? (
                                  <img
                                    src={p.imageUrl}
                                    alt={p.name}
                                    className="h-10 w-10 shrink-0 rounded-xl object-cover border border-[#ebdcc4] dark:border-[#381015]"
                                    onError={(e) => {
                                      // Fallback on error
                                      (e.target as HTMLElement).style.display = 'none';
                                    }}
                                  />
                                ) : (
                                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 font-black text-amber-700 dark:bg-[#200c10] dark:text-amber-400">
                                    <Package className="h-5 w-5" />
                                  </div>
                                )}
                                <div className="truncate max-w-xs">
                                  <span className="font-black text-xs text-[#2c1710] dark:text-[#fff8eb] block truncate">
                                    {p.name}
                                  </span>
                                  <div className="flex items-center space-x-1.5 mt-0.5">
                                    <span className="font-mono text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                                      {p.sku || 'SKU-N/A'}
                                    </span>
                                  </div>
                                  {p.description && (
                                    <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] truncate mt-0.5">
                                      {p.description}
                                    </p>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* Category */}
                            <td className="p-3.5">
                              <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-black ${catBadge.bg} ${catBadge.text}`}>
                                {catBadge.label}
                              </span>
                            </td>

                            {/* Price & Margin */}
                            <td className="p-3.5">
                              <div>
                                <span className="font-black text-emerald-700 dark:text-emerald-400 block text-xs">
                                  {formatCurrency(p.price)}
                                </span>
                                {p.costPrice ? (
                                  <div className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] flex items-center space-x-1 mt-0.5">
                                    <span>Modal: {formatCurrency(p.costPrice)}</span>
                                    {marginAmount !== null && (
                                      <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                        (+{marginPercent}%)
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-[10px] text-neutral-400">-</span>
                                )}
                              </div>
                            </td>

                            {/* Booth Location */}
                            <td className="p-3.5 text-[#5a3825] dark:text-[#decbaa]">
                              {p.booth ? (
                                <span className="font-bold text-xs">
                                  {p.booth.boothName}
                                </span>
                              ) : (
                                <span className="inline-flex items-center rounded-md bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                                  Gudang Pusat Vendor
                                </span>
                              )}
                            </td>

                            {/* Stock Level & Status */}
                            <td className="p-3.5">
                              <div className="space-y-1.5 min-w-[120px]">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-mono font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                    {p.stock}{' '}
                                    <span className="text-[10px] font-normal text-[#7a5c48] dark:text-[#decbaa]">
                                      Unit
                                    </span>
                                  </span>
                                  <span
                                    className={`rounded-full px-2 py-0.5 text-[9px] font-black border ${
                                      isOutOfStock
                                        ? 'bg-rose-500/15 text-rose-700 border-rose-500/30 dark:text-rose-300'
                                        : isLowStock
                                        ? 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300 animate-pulse'
                                        : 'bg-emerald-500/15 text-emerald-700 border-emerald-500/30 dark:text-emerald-300'
                                    }`}
                                  >
                                    {isOutOfStock ? 'HABIS' : isLowStock ? 'MENIPIS' : 'TERSEDIA'}
                                  </span>
                                </div>

                                {/* Mini visual progress bar */}
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      isOutOfStock
                                        ? 'bg-rose-500 w-0'
                                        : isLowStock
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-500'
                                    }`}
                                    style={{
                                      width: isOutOfStock
                                        ? '0%'
                                        : `${Math.min(100, Math.max(10, (p.stock / (p.minStockAlert * 3 || 15)) * 100))}%`,
                                    }}
                                  />
                                </div>
                                <span className="text-[9px] text-[#7a5c48] dark:text-[#decbaa] block">
                                  Batas Peringatan: Min. {p.minStockAlert} unit
                                </span>
                              </div>
                            </td>

                            <td className="p-3.5 text-right">
                              <div className="inline-flex items-center space-x-1.5">
                                {!p.boothId && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenAssignFromMasterProduct(p)}
                                    title="Alokasikan Produk Master ke Booth"
                                    className="flex items-center space-x-1 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-2.5 py-1.5 text-[11px] font-black text-white hover:brightness-105 transition active:scale-95 cursor-pointer shadow-xs"
                                  >
                                    <Store className="h-3.5 w-3.5" />
                                    <span>+ Ke Booth</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleOpenAdjustStockModal(p)}
                                  title="Atur Stok Cepat"
                                  className="flex items-center space-x-1 rounded-xl border border-amber-300 bg-amber-50/80 px-2.5 py-1.5 text-[11px] font-bold text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 transition active:scale-95 cursor-pointer shadow-xs"
                                >
                                  <SlidersHorizontal className="h-3.5 w-3.5" />
                                  <span>Atur Stok</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleOpenEditProductModal(p)}
                                  title="Edit Produk"
                                  className="rounded-xl border border-[#ebdcc4] bg-[#fffdfa] p-1.5 text-[#5a3825] hover:bg-amber-500/10 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] transition active:scale-95 cursor-pointer shadow-xs"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setProductToDelete(p)}
                                  title="Hapus Produk"
                                  className="rounded-xl border border-rose-200 bg-rose-50/80 p-1.5 text-rose-600 hover:bg-rose-100 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-400 transition active:scale-95 cursor-pointer shadow-xs"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Pagination Bar (Strict max 10 rows per page) */}
                  <Pagination
                    totalItems={filteredProducts.length}
                    currentPage={productPage}
                    totalPages={productTotalPages}
                    onPageChange={setProductPage}
                    pageSize={productPageSize}
                    paginationId="vendor-products-pagination"
                  />
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB: KASIR & GATE POS BOOTH (UNIFIED FULL SYSTEM)
             ========================================================= */}
          {(activeTab === 'cashiers' || (activeTab as string) === 'gates') && (
            <div className="space-y-6 animate-fadeIn">
              {/* Top Header */}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[#ebdcc4] pb-5 dark:border-[#381015]">
                <div>
                  <div className="flex items-center space-x-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#EC5B13] via-red-600 to-amber-500 text-white shadow-md shadow-red-500/20">
                      <KeyRound className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                        Kasir & Gate POS Booth
                      </h3>
                      <p className="mt-0.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Pusat kendali akun kasir mobile POS, penugasan booth, titik gate mandiri booth, dan integrasi scanner resmi event secara lengkap.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenCreateCashier}
                    className="flex items-center space-x-1.5 rounded-xl bg-[#EC5B13] px-3.5 py-2 text-xs font-bold text-white shadow-md hover:bg-[#d44d0f] cursor-pointer transition active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Kasir POS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateGateModal(true)}
                    className="flex items-center space-x-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-red-500/20 hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Daftar Gate Kasir</span>
                  </button>
                </div>
              </div>

              {/* Executive Summary / Quick Stats Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa] text-xs">
                    <span>Total Kasir POS</span>
                    <KeyRound className="h-4 w-4 text-[#EC5B13]" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {(cashiersData || []).length}
                    </span>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      {(cashiersData || []).filter((c: any) => c.status === 'ACTIVE').length} Aktif
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa] text-xs">
                    <span>Kasir di Booth</span>
                    <MapPin className="h-4 w-4 text-red-500" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {(cashiersData || []).filter((c: any) => c.currentBoothId).length}
                    </span>
                    <span className="text-[11px] text-neutral-500">
                      dari {activeBooths.length} Booth
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa] text-xs">
                    <span>Gate Kasir Mandiri</span>
                    <Shield className="h-4 w-4 text-amber-500" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {(vendorGatesData || []).length}
                    </span>
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      Titik Counter
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] p-4 dark:border-[#381015] dark:bg-[#1a0a0d] shadow-xs">
                  <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa] text-xs">
                    <span>Gate Resmi Event</span>
                    <Store className="h-4 w-4 text-blue-500" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {(connectedGatesData || []).length}
                    </span>
                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                      Tersinkronisasi
                    </span>
                  </div>
                </div>
              </div>

              {/* Sub-tab Navigation */}
              <div className="flex flex-wrap gap-2 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]">
                <button
                  type="button"
                  onClick={() => setPosSubTab('cashiers')}
                  className={`flex items-center space-x-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                    posSubTab === 'cashiers'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/20'
                      : 'bg-[#fffdfa] text-[#5a3825] hover:bg-amber-500/10 dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                  }`}
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Akun Kasir POS ({(cashiersData || []).length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPosSubTab('my_gates')}
                  className={`flex items-center space-x-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                    posSubTab === 'my_gates'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/20'
                      : 'bg-[#fffdfa] text-[#5a3825] hover:bg-amber-500/10 dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                  }`}
                >
                  <Shield className="h-4 w-4" />
                  <span>Gate Kasir Mandiri Booth ({(vendorGatesData || []).length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPosSubTab('connected_gates')}
                  className={`flex items-center space-x-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                    posSubTab === 'connected_gates'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/20'
                      : 'bg-[#fffdfa] text-[#5a3825] hover:bg-amber-500/10 dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                  }`}
                >
                  <Store className="h-4 w-4" />
                  <span>Gate Kasir Resmi Event ({(connectedGatesData || []).length})</span>
                </button>
              </div>

              {/* SUBTAB 1: AKUN KASIR POS */}
              {posSubTab === 'cashiers' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40">
                    <div className="flex items-start gap-2.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      <Info className="h-4 w-4 text-[#EC5B13] shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Akses Aplikasi Mobile Kasir: </span>
                        Kasir dapat login langsung di aplikasi mobile Kasir POS dengan memasukkan <strong>Login Code</strong> atau scan <strong>QR Login Kasir</strong>. Pastikan kasir telah ditugaskan ke booth terkait.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleOpenCreateCashier}
                      className="flex items-center space-x-1.5 rounded-xl bg-[#EC5B13] px-3.5 py-2 text-xs font-bold text-white shadow-md hover:bg-[#d44d0f] cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Tambah Kasir Baru</span>
                    </button>
                  </div>

                  {isCashiersLoading ? (
                    <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                  ) : !cashiersData || cashiersData.length === 0 ? (
                    <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-3 shadow-md">
                      <KeyRound className="mx-auto h-10 w-10 text-[#EC5B13] opacity-50" />
                      <p className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">Belum ada akun kasir yang terdaftar.</p>
                      <p className="text-[11px] text-neutral-500 max-w-sm mx-auto">
                        Klik tombol "Tambah Kasir Baru" untuk membuat akun kasir POS booth Anda dan dapatkan Login Code.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenCreateCashier}
                        className="inline-flex items-center space-x-1.5 rounded-xl bg-[#EC5B13] px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-[#d44d0f] cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Tambah Kasir Sekarang</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {(cashiersData || []).map((c: any) => (
                        <div key={c.id} className="rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3 hover:shadow-md transition-all">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-2.5">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EC5B13]/10 text-[#EC5B13] font-black text-sm">
                                {c.name?.[0]?.toUpperCase() ?? 'K'}
                              </div>
                              <div>
                                <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{c.name}</h4>
                                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">Kode: <span className="font-mono font-bold text-[#EC5B13]">{c.cashierCode}</span></p>
                              </div>
                            </div>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${c.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'}`}>
                              {c.status === 'ACTIVE' ? 'AKTIF' : 'NONAKTIF'}
                            </span>
                          </div>

                          <div className="p-3 rounded-2xl bg-[#ebdcc4]/20 dark:bg-[#250d11]/40 text-xs space-y-1.5">
                            <div className="flex justify-between">
                              <span className="text-neutral-500">Email:</span>
                              <span className="font-mono text-[11px] truncate max-w-[160px]">{c.email || '-'}</span>
                            </div>
                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#ebdcc4]/40 dark:border-[#381015]/40">
                              <span className="text-neutral-500 shrink-0">Booth Bertugas:</span>
                              <select
                                value={c.currentBoothId || ''}
                                onChange={(e) => {
                                  const bId = e.target.value;
                                  if (!bId) {
                                    unassignCashierMutation.mutate(c.id);
                                  } else {
                                    assignCashierMutation.mutate({ cashierId: c.id, boothId: bId });
                                  }
                                }}
                                className="rounded-xl border border-[#ebdcc4] bg-[#fffdfa] px-2 py-1 text-[11px] font-bold text-[#2c1710] dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] max-w-[160px] truncate cursor-pointer focus:ring-1 focus:ring-red-500"
                              >
                                <option value="">-- Belum Ditugaskan --</option>
                                {activeBooths.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.boothName}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-neutral-500">Transaksi Hari Ini:</span>
                              <span className="font-bold text-[#EC5B13]">{c.todayTransactions ?? 0}</span>
                            </div>
                          </div>

                          {revealedCodes[c.id] && (
                            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/50 text-xs">
                              <p className="text-neutral-500 mb-0.5">Login Code (sekali tampil):</p>
                              <p className="font-mono font-black text-lg text-amber-700 dark:text-amber-300 tracking-widest select-all">{revealedCodes[c.id]}</p>
                            </div>
                          )}

                          <div className="space-y-2">
                            <button
                              type="button"
                              onClick={() => setSelectedCashierQR({ loginCode: revealedCodes[c.id] || c.cashierCode, cashierCode: c.cashierCode, name: c.name, email: c.email || '' })}
                              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-neutral-900 dark:bg-[#2c1710] text-amber-400 text-xs font-bold hover:opacity-90 transition cursor-pointer"
                            >
                              <QrCode className="h-4 w-4" />
                              <span>QR Login Kasir</span>
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!confirm(`Reset login code kasir ${c.name}?`)) return;
                                try {
                                  const res = await resetCodeMutation.mutateAsync(c.id);
                                  const newCode = res?.loginCode || '';
                                  if (newCode) {
                                    setRevealedCodes(prev => ({ ...prev, [c.id]: newCode }));
                                    setSelectedCashierQR({ loginCode: newCode, cashierCode: c.cashierCode, name: c.name, email: c.email || '' });
                                  }
                                } catch (e: any) {
                                  alert(e?.message || 'Gagal reset kode');
                                }
                              }}
                              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-amber-500/30 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-xs font-bold transition cursor-pointer"
                            >
                              <RefreshCw className="h-3.5 w-3.5" />
                              <span>Reset Login Code</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!confirm(`Hapus kasir ${c.name}?`)) return;
                                deleteCashierMutation.mutate(c.id);
                              }}
                              className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-red-500/30 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold transition cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Hapus Kasir</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SUBTAB 2: GATE KASIR MANDIRI BOOTH */}
              {posSubTab === 'my_gates' && (
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-red-50/70 dark:bg-rose-950/20 border border-red-200 dark:border-rose-900/40">
                    <div className="flex items-start gap-2.5 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                      <Shield className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Gate Kasir / Counter Booth: </span>
                        Titik pemeriksaan tiket atau counter antrean kasir mandiri milik booth Anda. Petugas dapat scan barcode login untuk bertugas di pos ini.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowCreateGateModal(true)}
                      className="flex items-center space-x-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 px-3.5 py-2 text-xs font-bold text-white shadow-md shadow-red-500/20 hover:from-red-700 hover:to-rose-700 cursor-pointer shrink-0 self-start sm:self-auto"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Daftarkan Gate Baru</span>
                    </button>
                  </div>

                  {isVendorGatesLoading ? (
                    <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                  ) : !vendorGatesData || vendorGatesData.length === 0 ? (
                    <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-3 shadow-md">
                      <Shield className="mx-auto h-10 w-10 text-[#ebdcc4] dark:text-[#45141b]" />
                      <p className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">
                        Belum ada gate kasir yang didaftarkan untuk booth Anda.
                      </p>
                      <p className="text-[11px] max-w-md mx-auto">
                        Buat gate kasir khusus untuk mengatur antrean booth, counter transaksi POS, atau scanner tiket pesanan.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowCreateGateModal(true)}
                        className="inline-flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-red-700 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Daftarkan Gate Kasir Pertama</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {paginatedVendorGates.map((gate: any, index: number) => {
                          const accessCode = gate.accessCode || `GATE-VND-0${(vendorGatePage - 1) * 10 + index + 1}`;
                          const barcodeToken = gate.barcodeToken || `TOKEN-${gate.id.slice(0, 8)}`;
                          const location = gate.location || 'Booth Utama Merchant';
                          const staffName = gate.currentStaffName || 'Staff Scanner Vendor';
                          const staffPhone = gate.staffPhone || '';
                          const currentLocation = gate.currentLocation || 'Standby di Posisi Gate';
                          const eventTitle = gate.event?.title || 'Booth Mandiri';

                          return (
                            <div
                              key={gate.id}
                              className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3 hover:shadow-md transition-all"
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex items-center space-x-2.5">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 font-mono text-xs font-black text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                                    #{(vendorGatePage - 1) * 10 + index + 1}
                                  </div>
                                  <div>
                                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{gate.name}</h4>
                                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                      Event: <strong className="text-red-600 dark:text-rose-400">{eventTitle}</strong>
                                    </p>
                                  </div>
                                </div>
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-black text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                  STRICT ACCESS
                                </span>
                              </div>

                              <div className="p-3 rounded-2xl bg-[#ebdcc4]/20 dark:bg-[#250d11]/50 text-xs space-y-1.5 font-medium">
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Kode Akses Gate:</span>
                                  <span className="font-mono font-bold text-red-600 dark:text-red-400">{accessCode}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Penempatan:</span>
                                  <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] text-right truncate max-w-[160px]">
                                    {location}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Petugas Jaga:</span>
                                  <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] text-right truncate max-w-[160px]">
                                    {staffName} {staffPhone ? `(${staffPhone})` : ''}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Posisi Saat Ini:</span>
                                  <span className="font-mono text-[10px] font-bold text-emerald-600 dark:text-emerald-400 truncate max-w-[160px]">
                                    {currentLocation}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSelectedGateForQR({
                                      ...gate,
                                      accessCode,
                                      barcodeToken,
                                      location,
                                      staffName,
                                      currentLocation,
                                    })
                                  }
                                  className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl bg-neutral-900 text-amber-400 dark:bg-[#2c1710] dark:text-amber-300 text-xs font-bold hover:opacity-90 transition shadow-xs cursor-pointer"
                                >
                                  <QrCode className="h-4 w-4" />
                                  <span>Lihat Barcode Login</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setGateToDelete(gate)}
                                  title="Hapus Gate Ini"
                                  className="flex items-center justify-center p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <Pagination
                        totalItems={(vendorGatesData || []).length}
                        currentPage={vendorGatePage}
                        totalPages={Math.ceil((vendorGatesData || []).length / 10) || 1}
                        onPageChange={setVendorGatePage}
                        pageSize={10}
                        paginationId="vendor-my-gates-pagination"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* SUBTAB 3: GATE KASIR RESMI EVENT */}
              {posSubTab === 'connected_gates' && (
                <div className="space-y-4">
                  <div className="flex items-start gap-2.5 p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    <Store className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Gate Kasir Resmi Penyelenggara Event: </span>
                      Gate ini dikelola oleh pihak organizer dan tersinkronisasi otomatis saat booth Anda terdaftar dalam event.
                    </div>
                  </div>

                  {isConnectedGatesLoading ? (
                    <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                  ) : !connectedGatesData || connectedGatesData.length === 0 ? (
                    <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-2 shadow-md">
                      <Store className="mx-auto h-10 w-10 text-[#ebdcc4] dark:text-[#45141b]" />
                      <p className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">
                        Belum ada gate resmi event yang terhubung ke booth Anda.
                      </p>
                      <p className="text-[11px] max-w-md mx-auto">
                        Ketika organizer event menyetujui partisipasi booth Anda, gate resmi event akan otomatis tersinkronisasi di sini.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {paginatedConnectedGates.map((gate: any, index: number) => {
                          const accessCode = gate.accessCode || `GATE-EVT-0${(connectedGatePage - 1) * 10 + index + 1}`;
                          const barcodeToken = gate.barcodeToken || `TOKEN-${gate.id.slice(0, 8)}`;
                          const location = gate.location || 'Pintu Masuk Utama Event';
                          const staffName = gate.currentStaffName || 'Staff Scanner Event';
                          const currentLocation = gate.currentLocation || 'Standby di Posisi Gate';
                          const eventTitle = gate.event?.title || 'Event Terkait';

                          return (
                            <div
                              key={gate.id}
                              className="glass-card rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-5 shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d] space-y-3 hover:shadow-md transition-all"
                            >
                              <div className="flex items-start justify-between">
                                <div className="flex items-center space-x-2.5">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 font-mono text-xs font-black text-blue-700 dark:bg-blue-500/20 dark:text-blue-300">
                                    #{(connectedGatePage - 1) * 10 + index + 1}
                                  </div>
                                  <div>
                                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{gate.name}</h4>
                                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                      Event: <strong className="text-blue-600 dark:text-blue-400">{eventTitle}</strong>
                                    </p>
                                  </div>
                                </div>
                                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-black text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                  OFFICIAL EVENT
                                </span>
                              </div>

                              <div className="p-3 rounded-2xl bg-[#ebdcc4]/20 dark:bg-[#250d11]/50 text-xs space-y-1.5 font-medium">
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Kode Akses Scanner:</span>
                                  <span className="font-mono font-bold text-blue-600 dark:text-blue-400">{accessCode}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Penempatan Pos:</span>
                                  <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] text-right truncate max-w-[160px]">
                                    {location}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Petugas Event:</span>
                                  <span className="font-bold text-[#2c1710] dark:text-[#fff8eb] text-right truncate max-w-[160px]">
                                    {staffName}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">Posisi:</span>
                                  <span className="font-mono text-[10px] font-bold text-blue-600 dark:text-blue-400 truncate max-w-[160px]">
                                    {currentLocation}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedGateForQR({
                                    ...gate,
                                    accessCode,
                                    barcodeToken,
                                    location,
                                    staffName,
                                    currentLocation,
                                  })
                                }
                                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-neutral-900 text-amber-400 dark:bg-[#2c1710] dark:text-amber-300 text-xs font-bold hover:opacity-90 transition shadow-xs cursor-pointer"
                              >
                                <QrCode className="h-4 w-4" />
                                <span>Lihat Barcode Login Scanner</span>
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      <Pagination
                        totalItems={(connectedGatesData || []).length}
                        currentPage={connectedGatePage}
                        totalPages={Math.ceil((connectedGatesData || []).length / 10) || 1}
                        onPageChange={setConnectedGatePage}
                        pageSize={10}
                        paginationId="vendor-connected-gates-pagination"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 3: RIWAYAT PENJUALAN & REFUND (PRIORITY 3)
             ========================================================= */}
          {activeTab === 'sales' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Riwayat Penjualan Booth</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Audit riwayat transaksi kasir merchant. Transaksi berstatus SUKSES dapat direfund jika ada pembatalan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (transactions.length === 0) {
                        alert('Belum ada data transaksi untuk diexport.');
                        return;
                      }
                      exportCashierHistoryToExcel(transactions as any);
                    }}
                    disabled={transactions.length === 0}
                    className="flex items-center space-x-1.5 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300 transition active:scale-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer shadow-xs"
                    title="Unduh riwayat penjualan kasir booth ke file Excel (.xlsx)"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Unduh Riwayat Kasir (.xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => refetchSales()}
                    className="flex items-center space-x-1.5 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-4 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] transition active:scale-95 cursor-pointer shadow-xs"
                  >
                    <RefreshCw className="h-4 w-4 text-red-600" />
                    <span>Perbarui Data</span>
                  </button>
                </div>
              </div>

              {isSalesLoading ? (
                <div className="h-48 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : transactions.length === 0 ? (
                <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] shadow-md">
                  Belum ada catatan penjualan dari kasir booth.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] shadow-xs dark:border-[#381015] dark:bg-[#1a0a0d]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#ebdcc4] bg-amber-500/5 text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                      <tr>
                        <th className="p-4 font-black">No.</th>
                        <th className="p-4 font-black">ID Transaksi</th>
                        <th className="p-4 font-black">Booth ID</th>
                        <th className="p-4 font-black">Nominal</th>
                        <th className="p-4 font-black">Tipe Transaksi</th>
                        <th className="p-4 font-black">Status</th>
                        <th className="p-4 font-black">Waktu</th>
                        <th className="p-4 text-right font-black">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebdcc4]/60 dark:divide-[#381015]">
                      {transactions.map((tx: BoothTransaction, index: number) => (
                        <tr key={tx.id} className="hover:bg-amber-500/5 transition">
                          <td className="p-4 font-mono font-bold text-[#7a5c48] dark:text-[#decbaa]">
                            #{(salesPage - 1) * 10 + index + 1}
                          </td>
                          <td className="p-4 font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">
                            {tx.id.slice(0, 8)}...
                          </td>
                          <td className="p-4 font-mono text-[11px] text-[#2c1710] dark:text-[#fff8eb]">
                            {tx.boothId ? tx.boothId.slice(0, 8) + '...' : '-'}
                          </td>
                          <td className="p-4 font-black text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(tx.amount)}
                          </td>
                          <td className="p-4">
                            <span className="font-mono text-[11px] font-bold text-[#7a5c48] dark:text-[#decbaa]">
                              {tx.type}
                            </span>
                          </td>
                          <td className="p-4">
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                              tx.status === 'COMPLETED' || tx.status === 'SUCCESS' || tx.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : tx.status === 'REFUNDED'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            }`}>
                              {tx.status}
                            </span>
                          </td>
                          <td className="p-4 text-[#7a5c48] dark:text-[#decbaa]">{formatDate(tx.createdAt)}</td>
                          <td className="p-4 text-right">
                            {(tx.status === 'COMPLETED' || tx.status === 'SUCCESS') && (tx.type === 'PURCHASE' || tx.type === 'PAYMENT') ? (
                              <button
                                onClick={() => setSelectedRefundTx(tx)}
                                className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-1 text-[11px] font-black text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 transition active:scale-95 cursor-pointer"
                              >
                                Refund
                              </button>
                            ) : (
                              <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] italic">Selesai</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Pagination */}
                  {pagination && (
                    <Pagination
                      totalItems={pagination.totalItems || transactions.length}
                      currentPage={salesPage}
                      totalPages={pagination.totalPages || 1}
                      onPageChange={setSalesPage}
                      pageSize={10}
                      paginationId="vendor-sales-pagination"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 4: BOOTH SAYA (PRIORITY 4 - SELF MANAGEMENT & GATES)
             ========================================================= */}
          {activeTab === 'booths' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Daftar Booth Saya</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Kelola booth kasir operasional secara mandiri, hubungkan titik gate kasir / POS, dan alokasikan stok produk.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenCreateBoothModal}
                    className="flex items-center space-x-1.5 rounded-2xl bg-red-600 px-4 py-2 text-xs font-black text-white hover:bg-red-700 transition active:scale-95 cursor-pointer shadow-md shadow-red-600/20"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Buat Booth Baru</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setBoothGridCols((prev) => (prev === 1 ? 2 : 1))}
                    className={`flex h-10 w-10 sm:h-[42px] sm:w-[42px] items-center justify-center rounded-2xl border transition-all duration-300 active:scale-95 shrink-0 cursor-pointer ${
                      boothGridCols === 2
                        ? 'bg-gradient-to-r from-red-600 to-amber-500 text-white border-red-500/40 shadow-md shadow-red-500/25'
                        : 'bg-white text-[#5a3825] border-[#ebdcc4] shadow-xs hover:border-red-400 hover:text-red-600 dark:bg-[#200c10] dark:text-[#decbaa] dark:border-[#45141b] dark:hover:border-red-500/60'
                    }`}
                    aria-label={boothGridCols === 2 ? 'Grid 2 Kolom' : 'Grid 1 Kolom'}
                    title={boothGridCols === 2 ? 'Grid 2 Kolom Aktif (Klik untuk 1 Kolom)' : 'Grid 1 Kolom Aktif (Klik untuk 2 Kolom)'}
                  >
                    <LayoutGrid className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {isBoothsLoading ? (
                <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : activeBooths.length === 0 ? (
                <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-4 shadow-md">
                  <MapPin className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                  <div>
                    <p className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">Belum ada booth yang terdaftar untuk merchant Anda.</p>
                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-1">
                      Anda dapat membuat booth baru mandiri untuk arena event yang Anda ikuti dan menautkan gate kasir antrean.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenCreateBoothModal}
                    className="inline-flex items-center space-x-1.5 rounded-2xl bg-red-600 px-5 py-2.5 text-xs font-black text-white hover:bg-red-700 transition active:scale-95 shadow-md shadow-red-600/20 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Buat Booth Pertama Anda</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className={`grid gap-4 ${boothGridCols === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                    {paginatedBooths.map((b) => {
                      const servedGate = getGateDisplayName(b.gateId || b.gate?.id);
                      const assignedCashier = (cashiersData || []).find(
                        (c: any) => c.currentBoothId === b.id || c.activeAssignment?.boothId === b.id
                      );
                      return (
                        <div
                          key={b.id}
                          className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md space-y-4 hover:shadow-lg transition-all"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2.5">
                              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 to-rose-600 text-white shadow-md shadow-red-500/20">
                                <Store className="h-5 w-5" />
                              </div>
                              <div>
                                <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{b.boothName}</h4>
                                <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] font-mono">
                                  ID: {b.id.slice(0, 8)}...
                                </span>
                              </div>
                            </div>
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-black border ${
                              b.status === 'ACTIVE'
                                ? 'bg-emerald-500/15 border-emerald-500/20 text-emerald-800 dark:text-emerald-300'
                                : 'bg-amber-500/15 border-amber-500/20 text-amber-800 dark:text-amber-300'
                            }`}>
                              {b.status}
                            </span>
                          </div>

                          <div className="space-y-2 rounded-2xl bg-[#ebdcc4]/25 p-3.5 text-xs dark:bg-[#250d11]/60">
                            <div className="flex items-center space-x-2 text-[#5a3825] dark:text-[#decbaa]">
                              <Calendar className="h-4 w-4 text-red-600 shrink-0" />
                              <span className="font-bold truncate">{b.event?.title || 'Event Terkait'}</span>
                            </div>
                            <div className="flex items-center space-x-2 text-[#7a5c48] dark:text-[#decbaa]">
                              <MapPin className="h-4 w-4 text-amber-600 shrink-0" />
                              <span className="truncate">{b.boothLocation || 'Lokasi Area Event Utama'}</span>
                            </div>
                            <div className="flex items-center space-x-2 text-[#5a3825] dark:text-[#decbaa] pt-1 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
                              <Shield className="h-4 w-4 text-purple-600 shrink-0" />
                              <span className="font-semibold truncate">
                                Gate Kasir: {servedGate ? `${servedGate}` : 'Semua Gate Kasir / Standar'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[#5a3825] dark:text-[#decbaa] pt-1 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
                              <div className="flex items-center space-x-2 truncate">
                                <KeyRound className="h-4 w-4 text-emerald-600 shrink-0" />
                                <span className="font-semibold truncate">
                                  Kasir: {assignedCashier ? `${assignedCashier.name} (${assignedCashier.cashierCode})` : 'Belum Ditugaskan'}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleOpenEditBoothModal(b)}
                                className="text-[10px] font-bold text-red-600 hover:underline cursor-pointer shrink-0 ml-1"
                              >
                                {assignedCashier ? 'Ganti' : '+ Tugaskan'}
                              </button>
                            </div>
                          </div>

                          {/* Produk Tersalur & List Preview */}
                          <div className="space-y-2 pt-1 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
                            <div className="flex items-center justify-between text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                              <span className="flex items-center gap-1.5">
                                <Package className="h-3.5 w-3.5 text-red-600" />
                                Produk di Booth:
                              </span>
                              <span className="text-[10px] font-mono">
                                {productsList.filter((p) => p.boothId === b.id).length} Item ({productsList.filter((p) => p.boothId === b.id).reduce((sum, p) => sum + (p.stock || 0), 0)} Unit)
                              </span>
                            </div>

                            {productsList.filter((p) => p.boothId === b.id).length === 0 ? (
                              <div className="rounded-xl border border-dashed border-[#ebdcc4] p-3 text-center text-[11px] text-[#7a5c48] dark:border-[#381015] dark:text-[#decbaa]">
                                Belum ada produk dari master katalog yang dialokasikan ke booth ini.
                              </div>
                            ) : (
                              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                                {productsList
                                  .filter((p) => p.boothId === b.id)
                                  .map((bp) => (
                                    <div
                                      key={bp.id}
                                      className="flex items-center justify-between rounded-xl bg-[#ebdcc4]/20 dark:bg-[#250d11]/40 border border-[#ebdcc4]/60 dark:border-[#381015]/60 px-2.5 py-1.5 text-xs"
                                    >
                                      <div className="truncate mr-2">
                                        <div className="font-bold text-[#2c1710] dark:text-[#fff8eb] truncate text-[11px]">
                                          {bp.name}
                                        </div>
                                        <div className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                                          {formatCurrency(bp.price)}
                                        </div>
                                      </div>
                                      <span className="font-black text-xs text-amber-800 dark:text-amber-300 font-mono shrink-0">
                                        {bp.stock} unit
                                      </span>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>

                          {/* Quick Action: Assign & Manage */}
                          <div className="space-y-2 pt-2 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBoothIdForAssign(b.id);
                                setAssignBoothTarget(b);
                                setAssignMasterProductId('');
                                setAssignStock(10);
                                setAssignPrice('');
                                setAssignCashierId(assignedCashier?.id || '');
                                setAssignGateId(b.gateId || '');
                                setAssignErrorMsg(null);
                                setAssignSuccessMsg(null);
                              }}
                              className="w-full rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-[#5a3825] dark:text-[#decbaa] border border-amber-500/30 py-2.5 text-xs font-black transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 shadow-2xs"
                            >
                              <Plus className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                              <span>+ Alokasikan dari Master Katalog</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBoothFilter(b.id);
                                setActiveTab('products');
                              }}
                              className="w-full rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-2"
                            >
                              <Package className="h-4 w-4" />
                              <span>Kelola Inventaris Booth Ini →</span>
                            </button>

                            {/* Self Management: Edit and Delete Booth */}
                            <div className="flex items-center space-x-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleOpenEditBoothModal(b)}
                                className="flex-1 rounded-xl border border-[#ebdcc4] bg-[#fffdfa] hover:bg-[#ebdcc4]/40 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] py-2 text-xs font-bold text-[#5a3825] transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 shadow-2xs"
                              >
                                <Edit3 className="h-3.5 w-3.5 text-amber-600" />
                                <span>Edit Booth & Gate Kasir</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setBoothToDelete(b)}
                                className="rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 dark:border-red-900/50 dark:bg-red-950/40 px-3 py-2 text-xs font-bold text-red-600 dark:text-red-400 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1 shadow-2xs"
                                title="Hapus Booth Ini"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <Pagination
                    totalItems={activeBooths.length}
                    currentPage={boothPage}
                    totalPages={Math.ceil(activeBooths.length / 10) || 1}
                    onPageChange={setBoothPage}
                    pageSize={10}
                    paginationId="vendor-booths-pagination"
                  />
                </div>
              )}
            </div>
          )}



          {/* =========================================================
              TAB 5: PARTISIPASI EVENT & PENGAJUAN (PRIORITY 5)
             ========================================================= */}
          {activeTab === 'events' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Jelajah Event RamaiKan</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Temukan event yang membuka pendaftaran tenant dan pantau status pengajuan merchant Anda.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEventsSubTab('available')}
                    className={`rounded-2xl px-4 py-2 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                      eventsSubTab === 'available'
                        ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25'
                        : 'glass-card text-[#5a3825] hover:bg-amber-500/10 dark:text-[#decbaa]'
                    }`}
                  >
                    Event Tersedia
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventsSubTab('applications')}
                    className={`rounded-2xl px-4 py-2 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                      eventsSubTab === 'applications'
                        ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25'
                        : 'glass-card text-[#5a3825] hover:bg-amber-500/10 dark:text-[#decbaa]'
                    }`}
                  >
                    Pengajuan Saya ({(applicationsData || []).length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventsSubTab('invitations')}
                    className={`rounded-2xl px-4 py-2 text-xs font-bold transition-all active:scale-95 cursor-pointer flex items-center space-x-1.5 ${
                      eventsSubTab === 'invitations'
                        ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25'
                        : 'glass-card text-[#5a3825] hover:bg-amber-500/10 dark:text-[#decbaa]'
                    }`}
                  >
                    <span>Undangan Masuk</span>
                    {pendingInvitesCount > 0 && (
                      <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-black ${
                        eventsSubTab === 'invitations'
                          ? 'bg-white text-red-600'
                          : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                      }`}>
                        {pendingInvitesCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEventGridCols((prev) => (prev === 1 ? 2 : 1))}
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
                </div>
              </div>

              {eventsSubTab === 'available' ? (
                isEventsLoading ? (
                  <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                ) : !availableEventsData || availableEventsData.length === 0 ? (
                  <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] shadow-md">
                    Belum ada event yang membuka pendaftaran vendor saat ini.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className={`grid gap-5 ${eventGridCols === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                      {paginatedAvailableEvents.map(({ event, participation }) => (
                        <div
                          key={event.id}
                          className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 shadow-md space-y-4 flex flex-col justify-between hover:shadow-lg transition-all"
                        >
                          <div className="space-y-3">
                            {event.bannerUrl ? (
                              <img
                                src={event.bannerUrl}
                                alt={event.title}
                                className="h-36 w-full rounded-2xl object-cover shadow-2xs"
                              />
                            ) : (
                              <div className="h-28 w-full rounded-2xl bg-gradient-to-tr from-red-500/20 via-rose-500/10 to-amber-500/20 flex items-center justify-center text-[#7a5c48] dark:text-[#decbaa]">
                                <Calendar className="h-8 w-8 opacity-40" />
                              </div>
                            )}
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`rounded-full px-2 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                                  event.status === 'PUBLISHED' ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                                }`}>
                                  {event.status === 'PUBLISHED' ? 'Terbit' : event.status}
                                </span>
                                <span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
                                  event.isVerified
                                    ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30'
                                    : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                                }`}>
                                  {event.isVerified ? '🛡️ Terverifikasi Resmi' : '⚡ Belum Terverifikasi'}
                                </span>
                              </div>
                              <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{event.title}</h4>
                              <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                                {event.venue?.name || 'Venue Area Event'}
                              </p>
                            </div>

                            <div className="flex items-center space-x-2 text-xs text-[#5a3825] dark:text-[#decbaa]">
                              <Calendar className="h-3.5 w-3.5 text-red-600 shrink-0" />
                              <span>{new Date(event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                            </div>

                            {/* Pendaftaran Tenant Window Notice */}
                            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-2.5 text-[11px] text-[#5a3825] dark:text-[#decbaa] space-y-1">
                              <div className="flex items-center space-x-1.5 font-bold text-amber-800 dark:text-amber-300">
                                <Clock className="h-3.5 w-3.5 shrink-0" />
                                <span>Pendaftaran Tenant Terbuka</span>
                              </div>
                              <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                                Masa pendaftaran: sejak dipublikasikan s/d event dimulai (terpisah dari war tiket penonton).
                              </p>
                            </div>
                          </div>

                          {participation ? (
                            <div className="space-y-2">
                              {/* Status Partisipasi Indicator */}
                              <div className={`rounded-2xl p-2.5 text-xs border flex items-center justify-between ${
                                participation.status === 'APPROVED'
                                  ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-800 dark:text-emerald-300'
                                  : participation.status === 'REJECTED'
                                  ? 'bg-rose-500/10 border-rose-500/25 text-rose-800 dark:text-rose-300'
                                  : 'bg-amber-500/10 border-amber-500/25 text-amber-800 dark:text-amber-300'
                              }`}>
                                <span className="text-[10px] font-bold">Status Partisipasi:</span>
                                <span className="font-black text-xs uppercase flex items-center space-x-1">
                                  {participation.status === 'APPROVED' ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : participation.status === 'REJECTED' ? (
                                    <XCircle className="h-3.5 w-3.5 text-rose-600" />
                                  ) : (
                                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                                  )}
                                  <span>{participation.status === 'APPROVED' ? 'Disetujui' : participation.status === 'REJECTED' ? 'Ditolak' : 'Pending'}</span>
                                </span>
                              </div>

                              {/* 2 Tombol Aksi Simetris */}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setSelectedEventForDetail({ ...event, participation })}
                                  className="flex-1 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa] dark:bg-[#1a0a0d] py-2.5 text-xs font-bold text-[#5a3825] dark:text-[#decbaa] hover:bg-amber-500/10 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 shadow-2xs"
                                >
                                  <Eye className="h-3.5 w-3.5 text-red-600" />
                                  <span>Detail Event</span>
                                </button>

                                {participation.status === 'APPROVED' ? (
                                  <button
                                    type="button"
                                    onClick={() => setActiveTab('booths')}
                                    className="flex-1 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2.5 text-xs font-black text-white shadow-md hover:from-emerald-700 hover:to-teal-700 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1"
                                    title="Pengajuan disetujui! Kelola booth di menu Booth Saya"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    <span>Kelola Booth →</span>
                                  </button>
                                ) : participation.status === 'REJECTED' || participation.status === 'CANCELLED' ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedEventForDetail({ ...event, participation })}
                                      className="flex-1 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa] dark:bg-[#1a0a0d] py-2.5 text-xs font-bold text-[#5a3825] dark:text-[#decbaa] hover:bg-amber-500/10 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1 shadow-2xs"
                                    >
                                      <Eye className="h-3.5 w-3.5 text-red-600" />
                                      <span>Detail</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setApplyModalEvent({ id: event.id, title: event.title })}
                                      className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer text-center"
                                    >
                                      Ajukan Ulang →
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setEventsSubTab('applications')}
                                    className="w-full rounded-2xl border border-amber-500/30 bg-amber-500/15 py-2.5 text-xs font-black text-amber-800 dark:text-amber-300 hover:bg-amber-500/25 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1 shadow-2xs"
                                    title="Pengajuan sedang menunggu verifikasi organizer. Klik untuk melihat di Pengajuan Saya"
                                  >
                                    <Clock className="h-3.5 w-3.5" />
                                    <span>Status: Menunggu Persetujuan Organizer (Pending)</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedEventForDetail({ ...event, participation: null })}
                                className="flex-1 rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa] dark:bg-[#1a0a0d] py-2.5 text-xs font-bold text-[#5a3825] dark:text-[#decbaa] hover:bg-amber-500/10 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 shadow-2xs"
                              >
                                <Eye className="h-3.5 w-3.5 text-red-600" />
                                <span>Detail Event</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setApplyModalEvent({ id: event.id, title: event.title })}
                                className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer text-center"
                              >
                                Ajukan Join →
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <Pagination
                      totalItems={(availableEventsData || []).length}
                      currentPage={eventPage}
                      totalPages={Math.ceil((availableEventsData || []).length / 10) || 1}
                      onPageChange={setEventPage}
                      pageSize={10}
                      paginationId="vendor-events-pagination"
                    />
                  </div>
                )
              ) : eventsSubTab === 'applications' ? (
                /* Sub-view: My Submitted Applications */
                isAppsLoading ? (
                  <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                ) : !applicationsData || applicationsData.length === 0 ? (
                  <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] shadow-md">
                    Anda belum mengajukan partisipasi ke event manapun.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className={`grid gap-4 ${eventGridCols === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                      {paginatedApplications.map((app) => (
                        <div
                          key={app.id}
                          className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md space-y-3 flex flex-col justify-between hover:shadow-lg transition-all"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between">
                              <div>
                                <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                  {app.event?.title || 'Event RamaiKan'}
                                </h4>
                                <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                  Diajukan: {new Date(app.requestedAt || app.createdAt).toLocaleDateString('id-ID')}
                                </p>
                              </div>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black border ${
                                  app.status === 'APPROVED'
                                    ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/20 dark:text-emerald-300'
                                    : app.status === 'REJECTED'
                                    ? 'bg-rose-500/15 text-rose-700 border-rose-500/20 dark:text-rose-300'
                                    : 'bg-amber-500/15 text-amber-800 border-amber-500/20 dark:text-amber-300'
                                }`}
                              >
                                {app.status}
                              </span>
                            </div>

                            {/* Detail Event & Kontak Penyelenggara */}
                            <div className="rounded-2xl bg-[#ebdcc4]/20 p-3 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa] space-y-1.5 border border-[#ebdcc4]/40 dark:border-[#381015]/40">
                              <div className="flex items-center space-x-1.5">
                                <Building2 className="h-3.5 w-3.5 text-red-600 shrink-0" />
                                <span className="font-bold">Organizer:</span>
                                <span className="truncate">{app.event?.organizer?.companyName || app.event?.organizer?.name || 'Penyelenggara Event'}</span>
                              </div>
                              {(app.event?.organizer?.user?.phone || app.event?.organizer?.phone) && (
                                <div className="flex items-center space-x-1.5">
                                  <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                  <span className="font-bold">Kontak/WA:</span>
                                  <span>{app.event?.organizer?.user?.phone || app.event?.organizer?.phone}</span>
                                </div>
                              )}
                              {(app.event?.organizer?.user?.email || app.event?.organizer?.email) && (
                                <div className="flex items-center space-x-1.5">
                                  <Mail className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                  <span className="font-bold">Email:</span>
                                  <span className="truncate">{app.event?.organizer?.user?.email || app.event?.organizer?.email}</span>
                                </div>
                              )}
                              <div className="flex items-center space-x-1.5">
                                <MapPin className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                                <span className="font-bold">Venue:</span>
                                <span className="truncate">{app.event?.venue?.name || 'Lokasi Venue'}{app.event?.venue?.city ? `, ${app.event?.venue?.city}` : ''}</span>
                              </div>
                              {app.event?.startAt && (
                                <div className="flex items-center space-x-1.5">
                                  <Calendar className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                  <span className="font-bold">Waktu:</span>
                                  <span>{new Date(app.event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                </div>
                              )}
                            </div>

                            {app.notes && (
                              <div className="rounded-2xl bg-[#ebdcc4]/25 p-3 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa]">
                                <span className="font-bold">Catatan Pengajuan: </span>
                                "{app.notes}"
                              </div>
                            )}
                          </div>

                          {app.status === 'APPROVED' && app.booth && (
                            <div className="rounded-2xl bg-emerald-50 p-2.5 text-xs font-black text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40">
                              Booth Terpilih: {app.booth.boothName}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => setSelectedEventForDetail({ ...app.event, participation: app })}
                            className="w-full rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa] dark:bg-[#1a0a0d] py-2 text-xs font-bold text-[#5a3825] dark:text-[#decbaa] hover:bg-amber-500/10 transition active:scale-95 cursor-pointer flex items-center justify-center space-x-1.5 shadow-2xs mt-2"
                          >
                            <Eye className="h-3.5 w-3.5 text-red-600" />
                            <span>Lihat Detail Event</span>
                          </button>
                        </div>
                      ))}
                    </div>

                    <Pagination
                      totalItems={(applicationsData || []).length}
                      currentPage={appPage}
                      totalPages={Math.ceil((applicationsData || []).length / 10) || 1}
                      onPageChange={setAppPage}
                      pageSize={10}
                      paginationId="vendor-apps-pagination"
                    />
                  </div>
                )
              ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Organizer event mengundang merchant Anda untuk mengisi booth tenant di arena event mereka.
                      </p>
                      <button
                        type="button"
                        onClick={() => refetchInvites()}
                        className="flex items-center space-x-1.5 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] transition active:scale-95 cursor-pointer shadow-xs"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Perbarui Data</span>
                      </button>
                    </div>

                    {isInvitesLoading ? (
                      <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                    ) : !invitationsData || invitationsData.length === 0 ? (
                      <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-1 shadow-md">
                        <Inbox className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                        <p className="font-bold">Belum ada undangan event yang diterima.</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className={`grid gap-5 ${eventGridCols === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'}`}>
                          {paginatedInvitations.map((inv) => (
                            <div
                              key={inv.id}
                              className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md space-y-4 flex flex-col justify-between hover:shadow-lg transition-all"
                            >
                              <div className="space-y-3">
                                <div className="flex items-start justify-between">
                                  <div className="space-y-1">
                                    <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                                      {inv.event?.title || 'Undangan Event'}
                                    </h4>
                                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                      Diterima: {new Date(inv.requestedAt || inv.createdAt).toLocaleDateString('id-ID')}
                                    </p>
                                  </div>
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black border ${
                                      inv.status === 'APPROVED'
                                        ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/20 dark:text-emerald-300'
                                        : inv.status === 'CANCELLED'
                                        ? 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-[#200c10] dark:text-[#decbaa]'
                                        : 'bg-amber-500/15 text-amber-800 border-amber-500/20 dark:text-amber-300'
                                    }`}
                                  >
                                    {inv.status}
                                  </span>
                                </div>

                                {/* Detail Event & Kontak Pengundang */}
                                <div className="rounded-2xl bg-[#ebdcc4]/20 p-3 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa] space-y-1.5 border border-[#ebdcc4]/40 dark:border-[#381015]/40">
                                  <div className="flex items-center space-x-1.5">
                                    <Building2 className="h-3.5 w-3.5 text-red-600 shrink-0" />
                                    <span className="font-bold">Pengundang:</span>
                                    <span className="truncate">{inv.event?.organizer?.companyName || inv.event?.organizer?.name || 'Penyelenggara Event'}</span>
                                  </div>
                                  {(inv.event?.organizer?.user?.phone || inv.event?.organizer?.phone) && (
                                    <div className="flex items-center space-x-1.5">
                                      <Phone className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                      <span className="font-bold">Kontak/WA:</span>
                                      <span>{inv.event?.organizer?.user?.phone || inv.event?.organizer?.phone}</span>
                                    </div>
                                  )}
                                  {(inv.event?.organizer?.user?.email || inv.event?.organizer?.email) && (
                                    <div className="flex items-center space-x-1.5">
                                      <Mail className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                      <span className="font-bold">Email:</span>
                                      <span className="truncate">{inv.event?.organizer?.user?.email || inv.event?.organizer?.email}</span>
                                    </div>
                                  )}
                                  <div className="flex items-center space-x-1.5">
                                    <MapPin className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                                    <span className="font-bold">Venue:</span>
                                    <span className="truncate">{inv.event?.venue?.name || 'Lokasi Venue'}{inv.event?.venue?.city ? `, ${inv.event?.venue?.city}` : ''}</span>
                                  </div>
                                  {inv.event?.startAt && (
                                    <div className="flex items-center space-x-1.5">
                                      <Calendar className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                                      <span className="font-bold">Waktu:</span>
                                      <span>{new Date(inv.event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                                    </div>
                                  )}
                                  {inv.booth && (
                                    <div className="flex items-center space-x-1.5 text-emerald-700 dark:text-emerald-300 font-bold pt-1 border-t border-[#ebdcc4]/30 dark:border-[#381015]/30">
                                      <Store className="h-3.5 w-3.5 shrink-0" />
                                      <span>Tawaran Booth: {inv.booth.boothName} ({inv.booth.boothLocation || 'Area Booth'})</span>
                                    </div>
                                  )}
                                </div>

                                {inv.notes && (
                                  <div className="rounded-2xl bg-[#ebdcc4]/25 p-3 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa] italic">
                                    "{inv.notes}"
                                  </div>
                                )}
                              </div>

                              {inv.status === 'PENDING' ? (
                                <div className="flex items-center space-x-2 pt-2">
                                  <button
                                    type="button"
                                    disabled={respondInviteMutation.isPending}
                                    onClick={() =>
                                      respondInviteMutation.mutate(
                                        {
                                          invitationId: inv.id,
                                          accept: true,
                                        },
                                        {
                                          onSuccess: () => {
                                            alert('Undangan berhasil diterima! Anda kini resmi terhubung dengan event ini.');
                                          },
                                          onError: (err: any) => {
                                            alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal menerima undangan');
                                          },
                                        }
                                      )
                                    }
                                    className="flex-1 flex items-center justify-center space-x-1 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2.5 text-xs font-black text-white shadow-md hover:from-emerald-700 hover:to-teal-700 transition active:scale-95 disabled:opacity-50 cursor-pointer"
                                  >
                                    <Check className="h-4 w-4" />
                                    <span>Terima</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={respondInviteMutation.isPending}
                                    onClick={() =>
                                      respondInviteMutation.mutate(
                                        {
                                          invitationId: inv.id,
                                          accept: false,
                                        },
                                        {
                                          onSuccess: () => {
                                            alert('Undangan telah ditolak.');
                                          },
                                          onError: (err: any) => {
                                            alert(err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'Gagal menolak undangan');
                                          },
                                        }
                                      )
                                    }
                                    className="flex-1 flex items-center justify-center space-x-1 rounded-2xl border border-rose-300 bg-rose-50 py-2.5 text-xs font-black text-rose-700 hover:bg-rose-100 transition active:scale-95 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 disabled:opacity-50 cursor-pointer"
                                  >
                                    <XCircle className="h-4 w-4" />
                                    <span>Tolak</span>
                                  </button>
                                </div>
                              ) : inv.status === 'APPROVED' ? (
                                <div className="rounded-2xl bg-emerald-100/70 p-2.5 text-center text-xs font-black text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300 border border-emerald-300/40">
                                  Telah Diterima ✓
                                </div>
                              ) : (
                                <div className="rounded-2xl bg-slate-100 p-2.5 text-center text-xs font-bold text-slate-600 dark:bg-[#1a0a0d] dark:text-[#decbaa]">
                                  Telah Ditolak / Dibatalkan
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        <Pagination
                          totalItems={(invitationsData || []).length}
                          currentPage={invitePage}
                          totalPages={Math.ceil((invitationsData || []).length / 10) || 1}
                          onPageChange={setInvitePage}
                          pageSize={10}
                          paginationId="vendor-invites-pagination"
                        />
                      </div>
                    )}
                  </div>
                )
              }
            </div>
          )}

          {/* =========================================================
              TAB 7: PROFIL MERCHANT (PRIORITY 7)
             ========================================================= */}
          {activeTab === 'profile' && (
            <div className="glass-card max-w-2xl rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-6 sm:p-7 shadow-md space-y-6">
              <div className="flex items-center space-x-3.5 border-b border-[#ebdcc4]/60 pb-4 dark:border-[#381015]/60">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/25">
                  <Store className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                    {profileData?.name || 'Profil Merchant Vendor'}
                  </h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Identitas resmi merchant terverifikasi di ekosistem RamaiKan
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 text-xs">
                <div className="space-y-1 rounded-2xl bg-[#ebdcc4]/20 p-4 dark:bg-[#250d11]/40 border border-[#ebdcc4]/40 dark:border-[#381015]/40">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa] block">ID Vendor</span>
                  <p className="font-mono font-bold text-[#2c1710] dark:text-[#fff8eb]">{profileData?.id || '-'}</p>
                </div>

                <div className="space-y-1 rounded-2xl bg-[#ebdcc4]/20 p-4 dark:bg-[#250d11]/40 border border-[#ebdcc4]/40 dark:border-[#381015]/40">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa] block">Tipe Kategori Bisnis</span>
                  <p className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{profileData?.type || 'FOOD & BEVERAGE'}</p>
                </div>

                <div className="space-y-1 rounded-2xl bg-[#ebdcc4]/20 p-4 dark:bg-[#250d11]/40 border border-[#ebdcc4]/40 dark:border-[#381015]/40">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa] block">Terdaftar Sejak</span>
                  <p className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                    {formatDate(profileData?.createdAt)}
                  </p>
                </div>

                <div className="space-y-1 rounded-2xl bg-[#ebdcc4]/20 p-4 dark:bg-[#250d11]/40 border border-[#ebdcc4]/40 dark:border-[#381015]/40">
                  <span className="font-bold text-[#7a5c48] dark:text-[#decbaa] block">Status Merchant</span>
                  <span className="inline-block rounded-full bg-emerald-500/15 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-800 dark:text-emerald-300">
                    {profileData?.status || 'ACTIVE'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* =========================================================
          MODALS
         ========================================================= */}

      {/* Modal: Refund Booth Transaction */}
      {selectedRefundTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleRefundSubmit}
            className="glass-card relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4"
          >
            <button
              type="button"
              onClick={() => setSelectedRefundTx(null)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/20">
                <RotateCcw className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Refund Transaksi Booth</h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Pengembalian saldo dompet pengunjung
                </p>
              </div>
            </div>

            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed">
              Mengembalikan saldo sebesar <strong className="text-[#2c1710] dark:text-[#fff8eb] font-black">{formatCurrency(selectedRefundTx.amount)}</strong> langsung ke akun dompet digital pengunjung.
            </p>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Alasan Refund *</label>
              <input
                type="text"
                placeholder="Contoh: Pesanan dibatalkan / kesalahan input nominal"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={refundBoothMutation.isPending}
              className="w-full rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              {refundBoothMutation.isPending ? 'Memproses Refund Saldo...' : 'Konfirmasi Refund Saldo →'}
            </button>
          </form>
        </div>
      )}

      {/* Modal: Apply to Event */}
      {applyModalEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleApplySubmit}
            className="glass-card relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4"
          >
            <button
              type="button"
              onClick={() => setApplyModalEvent(null)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/20">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Pengajuan Tenant Vendor</h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Ajukan booth untuk: <strong className="text-red-600">{applyModalEvent.title}</strong>
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Catatan Pengajuan / Profil Produk (Opsional)
              </label>
              <textarea
                rows={3}
                placeholder="Contoh: Kami menjual aneka minuman & cemilan khas nusantara..."
                value={applyNotes}
                onChange={(e) => setApplyNotes(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={applyMutation.isPending}
              className="w-full rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>{applyMutation.isPending ? 'Mengirimkan Pengajuan...' : 'Kirim Pengajuan Vendor →'}</span>
            </button>
          </form>
        </div>
      )}

      {/* ── Modal: Create Cashier ──────────────────────────────── */}
      {showCreateCashierModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!cashierFormName.trim()) return;
              setCashierFormError(null);
              try {
                const result = await createCashierMutation.mutateAsync({
                  name: cashierFormName.trim(),
                  email: cashierFormEmail.trim() || undefined,
                  phone: cashierFormPhone.trim() || undefined,
                });
                setShowCreateCashierModal(false);
                setRevealedCodes(prev => ({ ...prev, [result.id]: result.loginCode }));
                setSelectedCashierQR({ loginCode: result.loginCode, cashierCode: result.cashierCode, name: result.name, email: result.email });
              } catch (err: any) {
                const msg = getApiErrorMessage(err, 'Gagal membuat akun kasir. Pastikan kuota paket mencukupi dan data valid.');
                setCashierFormError(msg);
              }
            }}
            className="relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa] p-6 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d] space-y-4"
          >
            <button type="button" onClick={() => setShowCreateCashierModal(false)} className="absolute right-4 top-4 rounded-full p-1 text-neutral-400 hover:text-neutral-600 cursor-pointer">
              <X className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EC5B13] text-white">
                <KeyRound className="h-4 w-4" />
              </div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Tambah Kasir Baru</h3>
            </div>
            <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Login Code akan ditampilkan sekali setelah kasir dibuat. Scan QR atau catat kodenya untuk login di aplikasi POS.</p>

            {cashierFormError && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-50/90 dark:bg-red-950/40 p-3.5 text-xs text-red-700 dark:text-red-300 shadow-sm animate-fadeIn">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p className="font-bold">{cashierFormError}</p>
                  {cashierFormError.toLowerCase().includes('upgrade') && (
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateCashierModal(false);
                        setActiveTab('overview');
                      }}
                      className="mt-1 inline-flex items-center gap-1 font-black text-red-800 dark:text-red-200 underline hover:no-underline cursor-pointer"
                    >
                      <span>Upgrade Paket Vendor Sekarang →</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Kasir *</label>
                <input
                  type="text"
                  required
                  value={cashierFormName}
                  onChange={e => {
                    setCashierFormName(e.target.value);
                    if (cashierFormError) setCashierFormError(null);
                  }}
                  placeholder="Contoh: Budi Santoso"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white focus:border-[#EC5B13] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Email (opsional)</label>
                <input
                  type="email"
                  value={cashierFormEmail}
                  onChange={e => {
                    setCashierFormEmail(e.target.value);
                    if (cashierFormError) setCashierFormError(null);
                  }}
                  placeholder="kasir@booth.com (kosongkan untuk auto-generate)"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white focus:border-[#EC5B13] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">No. Telp (opsional)</label>
                <input
                  type="tel"
                  value={cashierFormPhone}
                  onChange={e => {
                    setCashierFormPhone(e.target.value);
                    if (cashierFormError) setCashierFormError(null);
                  }}
                  placeholder="08xxxxxxxxxx"
                  className="w-full rounded-xl border border-[#ebdcc4] p-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white focus:border-[#EC5B13] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={createCashierMutation.isPending}
              className="w-full py-2.5 rounded-xl bg-[#EC5B13] text-white font-bold text-xs hover:bg-[#d44d0f] disabled:opacity-60 transition cursor-pointer flex items-center justify-center gap-2"
            >
              {createCashierMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Membuat Akun Kasir...</span>
                </>
              ) : (
                'Buat Kasir & Lihat QR Login'
              )}
            </button>
          </form>
        </div>
      )}

      {/* ── Modal: Cashier QR Login Badge ─────────────────────── */}
      {selectedCashierQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm overflow-y-auto">
          <div className="relative w-full max-w-md rounded-3xl border border-[#EC5B13]/30 bg-[#fffdfa] dark:bg-[#1a0a0d] p-6 shadow-2xl space-y-4 text-center my-8">
            <button type="button" onClick={() => setSelectedCashierQR(null)} className="absolute right-4 top-4 rounded-full p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-white cursor-pointer">
              <X className="h-5 w-5" />
            </button>

            <div className="flex justify-center">
              <div className="p-2 rounded-2xl bg-gradient-to-tr from-[#EC5B13] to-amber-500 text-white shadow-lg">
                <QrCode className="h-8 w-8" />
              </div>
            </div>

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Kartu Kasir — {selectedCashierQR.name}</h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Scan QR ini di aplikasi Kasir Flutter untuk login otomatis</p>
            </div>

            <div className="flex flex-col items-center gap-3 p-5 rounded-2xl bg-white dark:bg-[#140709] border-2 border-dashed border-[#EC5B13]/40">
              <div className="p-3 bg-white rounded-xl shadow-sm">
                <QRCodeSVG
                  value={JSON.stringify({
                    type: 'RAMAIKAN_CASHIER_BADGE',
                    cashierCode: selectedCashierQR.cashierCode,
                    loginCode: selectedCashierQR.loginCode,
                  })}
                  size={180}
                  level="H"
                  includeMargin
                />
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 max-w-xs">
                Scan menggunakan tombol <strong>"Scan Barcode / QR Kasir"</strong> di halaman login aplikasi kasir.
              </p>
            </div>

            <div className="rounded-xl bg-[#EC5B13]/10 border border-[#EC5B13]/20 p-3 text-left text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-neutral-500">Nama:</span>
                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{selectedCashierQR.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Kode Kasir:</span>
                <span className="font-mono font-bold text-[#EC5B13]">{selectedCashierQR.cashierCode}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-neutral-500">Login Code:</span>
                <span className="font-mono font-black text-base text-amber-700 dark:text-amber-300 tracking-widest select-all">{selectedCashierQR.loginCode}</span>
              </div>
              {selectedCashierQR.email && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Email:</span>
                  <span className="font-mono text-[11px] truncate max-w-[200px]">{selectedCashierQR.email}</span>
                </div>
              )}
            </div>

            <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
              ⚠️ Login Code hanya ditampilkan sekali. Simpan atau scan QR sekarang.
            </p>

            <button type="button" onClick={() => setSelectedCashierQR(null)} className="w-full py-2.5 rounded-xl bg-[#EC5B13] text-white font-bold text-xs hover:bg-[#d44d0f] transition">
              Tutup Kartu Kasir
            </button>
          </div>
        </div>
      )}

      {/* Modal: Register Vendor Gate */}
      {showCreateGateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleCreateGateSubmit}
            className="glass-card relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4"
          >
            <button
              type="button"
              onClick={() => setShowCreateGateModal(false)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/20">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Registrasi Gate Kasir Booth</h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Atur titik gate kasir / antrean scanner tiket & pesanan mandiri untuk booth Anda (bukan pintu masuk venue)
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Gate Kasir / Counter POS *</label>
              <input
                type="text"
                placeholder="Contoh: Gate Kasir 1 - Antrean Booth Minuman"
                value={gateFormName}
                onChange={(e) => setGateFormName(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            {/* Informasi Penautan ke Event dilakukan di Booth */}
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 text-[11px] text-[#7a5c48] dark:text-[#decbaa] flex items-start space-x-2">
              <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Gate kasir ini adalah counter mandiri merchant. Penautan ke <strong>Event</strong> dilakukan di menu <strong>Booth Saya</strong> saat Anda membuat atau mengalokasikan booth.
              </span>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Lokasi Penempatan Booth</label>
              <input
                type="text"
                placeholder="Contoh: Depan Booth C-04 / Sayap Barat"
                value={gateFormLocation}
                onChange={(e) => setGateFormLocation(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Staff PIC</label>
                <input
                  type="text"
                  placeholder="Contoh: Dimas Wahyu"
                  value={gateFormStaffName}
                  onChange={(e) => setGateFormStaffName(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">No. WhatsApp Staff</label>
                <input
                  type="text"
                  placeholder="081234567890"
                  value={gateFormStaffPhone}
                  onChange={(e) => setGateFormStaffPhone(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Kode Akses Gate (Opsional)
              </label>
              <input
                type="text"
                placeholder="Kosongkan untuk auto generate (GATE-VND-...)"
                value={gateFormAccessCode}
                onChange={(e) => setGateFormAccessCode(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white font-mono"
              />
            </div>

            <button
              type="submit"
              disabled={createGateMutation.isPending}
              className="w-full rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Shield className="h-4 w-4" />
              <span>{createGateMutation.isPending ? 'Mendaftarkan Gate...' : 'Registrasi Gate Kasir Booth →'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Modal: Barcode Login Scanner for Gate Staff */}
      {selectedGateForQR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-md rounded-3xl border border-amber-500/30 bg-[#fffdfa] dark:bg-[#1a0a0d] p-6 shadow-2xl space-y-4 text-center">
            <button
              type="button"
              onClick={() => setSelectedGateForQR(null)}
              className="absolute right-4 top-4 rounded-full p-1.5 text-neutral-400 hover:text-neutral-600 dark:hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex justify-center">
              <div className="p-3 rounded-2xl bg-neutral-900 text-amber-400 border border-amber-500/30">
                <QrCode className="h-10 w-10" />
              </div>
            </div>

            <div>
              <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">
                {selectedGateForQR.name}
              </h3>
              <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                Akses Khusus Login Petugas Scanner & Kasir Booth (Gate Cashier)
              </p>
            </div>

            {/* Visual Barcode Token Box */}
            <div className="p-4 rounded-2xl bg-white dark:bg-[#200c10] border-2 border-dashed border-amber-500/40 space-y-3">
              <div className="p-3 bg-neutral-950 rounded-xl flex flex-col items-center justify-center text-amber-400 font-mono">
                <div className="text-2xl tracking-widest font-black py-2 select-all">
                  ||||| | |||| ||| |||| |
                </div>
                <span className="text-xs font-bold">{selectedGateForQR.barcodeToken}</span>
              </div>
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Arahkan smartphone staff scanner gate pada barcode ini di aplikasi Scanner untuk verifikasi gate otomatis.
              </p>
            </div>

            <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-left text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-neutral-500">Kode Akses Gate:</span>
                <span className="font-mono font-bold text-red-600">{selectedGateForQR.accessCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Staff Scanner:</span>
                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{selectedGateForQR.staffName}</span>
              </div>
              {selectedGateForQR.staffPhone && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">WhatsApp PIC:</span>
                  <span className="font-bold text-emerald-600">{selectedGateForQR.staffPhone}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-neutral-500">Lokasi Penempatan:</span>
                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{selectedGateForQR.location}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Posisi Saat Ini:</span>
                <span className="text-emerald-600 font-bold">{selectedGateForQR.currentLocation}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSelectedGateForQR(null)}
              className="w-full py-2.5 rounded-xl bg-neutral-900 text-white dark:bg-amber-600 font-bold text-xs hover:opacity-90 transition cursor-pointer"
            >
              Tutup QR Login
            </button>
          </div>
        </div>
      )}

      {/* Confirm Modal: Delete Gate */}
      {gateToDelete && (
        <ConfirmActionModal
          isOpen={!!gateToDelete}
          onClose={() => setGateToDelete(null)}
          onConfirm={handleConfirmDeleteGate}
          title="Hapus Gate Kasir Booth?"
          description={`Tindakan ini akan menonaktifkan gate '${gateToDelete.name}'. Petugas scanner di gate ini tidak akan dapat login lagi.`}
          expectedPhrase="HAPUS GATE"
          confirmButtonLabel="Hapus Gate Sekarang"
          variant="danger"
          isLoading={deleteGateMutation.isPending}
        />
      )}

      {/* ========================================================= */}
      {/* MODAL 1: TAMBAH PRODUK BARU                               */}
      {/* ========================================================= */}
      {showCreateProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleCreateProductSubmit}
            className="glass-card relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setShowCreateProductModal(false)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/20">
                <Package className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Tambah Produk Booth Baru
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Daftarkan item menu atau produk yang dijual di booth Anda
                </p>
              </div>
            </div>

            {/* Nama Produk & Kategori */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Nama Produk *
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Nasi Goreng Spesial / Iced Matcha Latte"
                  value={prodFormName}
                  onChange={(e) => setProdFormName(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Kategori *
                </label>
                <select
                  value={prodFormCategory}
                  onChange={(e) => setProdFormCategory(e.target.value as ProductCategory)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="FOOD">🍲 Makanan</option>
                  <option value="BEVERAGE">🧋 Minuman</option>
                  <option value="SNACK">🍿 Camilan</option>
                  <option value="MERCHANDISE">👕 Merchandise</option>
                  <option value="OTHER">📦 Lainnya</option>
                </select>
              </div>
            </div>

            {/* Harga Jual & Harga Modal */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Harga Jual (Rp) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  placeholder="25000"
                  value={prodFormPrice}
                  onChange={(e) => setProdFormPrice(Number(e.target.value))}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-black text-emerald-700 dark:text-emerald-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Harga Modal Pokok (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  placeholder="15000 (Opsional)"
                  value={prodFormCostPrice}
                  onChange={(e) => setProdFormCostPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            {/* Stok Awal & Min Stock Alert */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Stok Awal Fisik *
                </label>
                <input
                  type="number"
                  min="0"
                  value={prodFormStock}
                  onChange={(e) => setProdFormStock(Number(e.target.value))}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-mono font-black text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Batas Peringatan Stok Menipis
                </label>
                <input
                  type="number"
                  min="1"
                  value={prodFormMinStock}
                  onChange={(e) => setProdFormMinStock(Number(e.target.value))}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-mono text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            {/* Notice: Master Catalog CRUD */}
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-3 text-xs text-[#5a3825] dark:text-[#decbaa] space-y-1">
              <div className="flex items-center space-x-1.5 font-bold text-amber-800 dark:text-amber-300">
                <Package className="h-4 w-4 shrink-0" />
                <span>Katalog Master Produk Vendor</span>
              </div>
              <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                Produk ini akan disimpan ke Katalog Master Pusat Anda terlebih dahulu. Setelah tersimpan, Anda dapat mengalokasikan stoknya ke satu atau beberapa booth event yang aktif.
              </p>
            </div>

            {/* Kode SKU */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Kode SKU (Opsional)
              </label>
              <input
                type="text"
                placeholder="Auto-generate jika kosong (Contoh: BEV-ES-01)"
                value={prodFormSku}
                onChange={(e) => setProdFormSku(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-mono text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            {/* Foto Produk: Upload Device atau URL */}
            <div className="space-y-2 rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 dark:border-[#45141b] dark:bg-[#200c10]">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Foto Produk (Opsional)
                </label>
                <div className="flex items-center space-x-1 bg-[#ebdcc4]/30 dark:bg-[#381015]/60 p-0.5 rounded-xl text-[10px]">
                  <button
                    type="button"
                    onClick={() => setProdFormImageSource('DEVICE')}
                    className={`px-2.5 py-1 font-bold rounded-lg transition ${
                      prodFormImageSource === 'DEVICE'
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'text-[#7a5c48] dark:text-[#decbaa] hover:text-red-600'
                    }`}
                  >
                    📱 Dari Device
                  </button>
                  <button
                    type="button"
                    onClick={() => setProdFormImageSource('URL')}
                    className={`px-2.5 py-1 font-bold rounded-lg transition ${
                      prodFormImageSource === 'URL'
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'text-[#7a5c48] dark:text-[#decbaa] hover:text-red-600'
                    }`}
                  >
                    🔗 Tautan URL
                  </button>
                </div>
              </div>

              {prodFormImageSource === 'DEVICE' ? (
                <div>
                  <input
                    type="file"
                    ref={prodImageFileInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleProductImageFileUpload(file);
                    }}
                  />
                  <div
                    onClick={() => prodImageFileInputRef.current?.click()}
                    className="cursor-pointer border-2 border-dashed border-[#ebdcc4] dark:border-[#45141b] rounded-2xl p-4 text-center hover:bg-amber-500/5 transition flex flex-col items-center justify-center gap-1.5"
                  >
                    <Upload className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <span className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Pilih Foto dari Galeri / Folder Komputer
                    </span>
                    <span className="text-[10px] text-[#7a5c48] dark:text-[#a08573]">
                      Format PNG, JPG, WEBP (Maksimal 5 MB)
                    </span>
                  </div>
                </div>
              ) : (
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/photo-..."
                  value={prodFormImageUrl}
                  onChange={(e) => setProdFormImageUrl(e.target.value)}
                  className="w-full rounded-xl border border-[#ebdcc4] bg-[#fffdf8] p-2.5 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                />
              )}

              {prodFormImageUrl && (
                <div className="relative mt-2 rounded-xl border border-emerald-300 dark:border-emerald-900/60 bg-emerald-500/10 p-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-2.5 overflow-hidden">
                    <img
                      src={prodFormImageUrl}
                      alt="Pratinjau Foto"
                      className="h-10 w-10 shrink-0 rounded-lg object-cover border border-emerald-400 shadow-xs"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                        <Check className="h-3 w-3" /> Pratinjau Foto Terpasang
                      </p>
                      <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] truncate">
                        {prodFormImageUrl.startsWith('data:') ? 'Foto dari perangkat lokal' : prodFormImageUrl}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProdFormImageUrl('')}
                    className="shrink-0 px-2 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100/50 dark:hover:bg-rose-950/40 rounded-lg transition"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>

            {/* Deskripsi */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Deskripsi Singkat (Opsional)
              </label>
              <textarea
                rows={2}
                placeholder="Deskripsi bahan, varian, atau catatan penyajian..."
                value={prodFormDescription}
                onChange={(e) => setProdFormDescription(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={createProductMutation.isPending}
              className="w-full rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3.5 text-xs font-black text-white shadow-md hover:brightness-105 transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              {createProductMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyimpan Produk ke Master...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Simpan ke Katalog Master Vendor</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: EDIT PRODUK                                      */}
      {/* ========================================================= */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleUpdateProductSubmit}
            className="glass-card relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => setEditingProduct(null)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-red-600 text-white shadow-md shadow-amber-500/20">
                <Edit3 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Edit Produk: {editingProduct.name}
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Perbarui detail informasi, harga, dan pengaturan produk
                </p>
              </div>
            </div>

            {/* Nama Produk & Kategori */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Nama Produk *
                </label>
                <input
                  type="text"
                  value={prodFormName}
                  onChange={(e) => setProdFormName(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Kategori *
                </label>
                <select
                  value={prodFormCategory}
                  onChange={(e) => setProdFormCategory(e.target.value as ProductCategory)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="FOOD">🍲 Makanan</option>
                  <option value="BEVERAGE">🧋 Minuman</option>
                  <option value="SNACK">🍿 Camilan</option>
                  <option value="MERCHANDISE">👕 Merchandise</option>
                  <option value="OTHER">📦 Lainnya</option>
                </select>
              </div>
            </div>

            {/* Harga Jual & Harga Modal */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Harga Jual (Rp) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  value={prodFormPrice}
                  onChange={(e) => setProdFormPrice(Number(e.target.value))}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-black text-emerald-700 dark:text-emerald-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Harga Modal Pokok (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  placeholder="Opsional"
                  value={prodFormCostPrice}
                  onChange={(e) => setProdFormCostPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            {/* Stok Fisik & Min Stock Alert */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Stok Fisik Saat Ini *
                </label>
                <input
                  type="number"
                  min="0"
                  value={prodFormStock}
                  onChange={(e) => setProdFormStock(Number(e.target.value))}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-mono font-black text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Batas Peringatan Stok Menipis
                </label>
                <input
                  type="number"
                  min="1"
                  value={prodFormMinStock}
                  onChange={(e) => setProdFormMinStock(Number(e.target.value))}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-mono text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            {/* Booth Selector & Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Salurkan ke Booth (Opsional)
                </label>
                <select
                  value={prodFormBoothId}
                  onChange={(e) => setProdFormBoothId(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="">Gudang Pusat Vendor (Belum Disalurkan)</option>
                  {activeBooths.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.boothName} ({b.boothLocation || 'Lokasi Booth'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Status Produk
                </label>
                <select
                  value={prodFormStatus}
                  onChange={(e) => setProdFormStatus(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="ACTIVE">🟢 Aktif (Dijual)</option>
                  <option value="INACTIVE">⚪ Non-Aktif (Disembunyikan)</option>
                  <option value="OUT_OF_STOCK">🔴 Stok Habis</option>
                </select>
              </div>
            </div>

            {/* Foto Produk: Upload Device atau URL */}
            <div className="space-y-2 rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 dark:border-[#45141b] dark:bg-[#200c10]">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Foto Produk
                </label>
                <div className="flex items-center space-x-1 bg-[#ebdcc4]/30 dark:bg-[#381015]/60 p-0.5 rounded-xl text-[10px]">
                  <button
                    type="button"
                    onClick={() => setProdFormImageSource('DEVICE')}
                    className={`px-2.5 py-1 font-bold rounded-lg transition ${
                      prodFormImageSource === 'DEVICE'
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'text-[#7a5c48] dark:text-[#decbaa] hover:text-red-600'
                    }`}
                  >
                    📱 Dari Device
                  </button>
                  <button
                    type="button"
                    onClick={() => setProdFormImageSource('URL')}
                    className={`px-2.5 py-1 font-bold rounded-lg transition ${
                      prodFormImageSource === 'URL'
                        ? 'bg-red-600 text-white shadow-xs'
                        : 'text-[#7a5c48] dark:text-[#decbaa] hover:text-red-600'
                    }`}
                  >
                    🔗 Tautan URL
                  </button>
                </div>
              </div>

              {prodFormImageSource === 'DEVICE' ? (
                <div>
                  <input
                    type="file"
                    ref={prodEditImageFileInputRef}
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleProductImageFileUpload(file);
                    }}
                  />
                  <div
                    onClick={() => prodEditImageFileInputRef.current?.click()}
                    className="cursor-pointer border-2 border-dashed border-[#ebdcc4] dark:border-[#45141b] rounded-2xl p-4 text-center hover:bg-amber-500/5 transition flex flex-col items-center justify-center gap-1.5"
                  >
                    <Upload className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                    <span className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                      Pilih Foto Baru dari Galeri / Folder Komputer
                    </span>
                    <span className="text-[10px] text-[#7a5c48] dark:text-[#a08573]">
                      Format PNG, JPG, WEBP (Maksimal 5 MB)
                    </span>
                  </div>
                </div>
              ) : (
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/photo-..."
                  value={prodFormImageUrl}
                  onChange={(e) => setProdFormImageUrl(e.target.value)}
                  className="w-full rounded-xl border border-[#ebdcc4] bg-[#fffdf8] p-2.5 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                />
              )}

              {prodFormImageUrl && (
                <div className="relative mt-2 rounded-xl border border-emerald-300 dark:border-emerald-900/60 bg-emerald-500/10 p-2.5 flex items-center justify-between">
                  <div className="flex items-center space-x-2.5 overflow-hidden">
                    <img
                      src={prodFormImageUrl}
                      alt="Pratinjau Foto"
                      className="h-10 w-10 shrink-0 rounded-lg object-cover border border-emerald-400 shadow-xs"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1">
                        <Check className="h-3 w-3" /> Foto Produk Aktif
                      </p>
                      <p className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] truncate">
                        {prodFormImageUrl.startsWith('data:') ? 'Foto dari perangkat lokal' : prodFormImageUrl}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProdFormImageUrl('')}
                    className="shrink-0 px-2 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-100/50 dark:hover:bg-rose-950/40 rounded-lg transition"
                  >
                    Hapus
                  </button>
                </div>
              )}
            </div>

            {/* Deskripsi */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Deskripsi Singkat
              </label>
              <textarea
                rows={2}
                value={prodFormDescription}
                onChange={(e) => setProdFormDescription(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={updateProductMutation.isPending}
              className="w-full rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3.5 text-xs font-black text-white shadow-md hover:brightness-105 transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              {updateProductMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Menyimpan Perubahan...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Simpan Perubahan Produk</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: ATUR STOK CEPAT (RESTOCK / ADJUSTMENT)           */}
      {/* ========================================================= */}
      {adjustingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleAdjustStockSubmit}
            className="glass-card relative w-full max-w-md rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4"
          >
            <button
              type="button"
              onClick={() => setAdjustingProduct(null)}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-teal-600 text-white shadow-md shadow-amber-500/20">
                <SlidersHorizontal className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Atur Stok: {adjustingProduct.name}
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Restock pasokan baru atau sesuaikan jumlah inventaris
                </p>
              </div>
            </div>

            {/* Current Stock Banner */}
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/80 dark:bg-[#200c10] dark:border-[#45141b]">
              <span className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Stok Fisik Saat Ini:
              </span>
              <span className="font-mono font-black text-base text-[#2c1710] dark:text-[#fff8eb]">
                {adjustingProduct.stock} Unit
              </span>
            </div>

            {/* Mode Tabs */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Tipe Penyesuaian *
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { mode: 'ADD', label: 'Tambah', desc: 'Restock' },
                  { mode: 'SUBTRACT', label: '- Kurangi', desc: 'Rusak/Hilang' },
                  { mode: 'SET', label: '= Set Baru', desc: 'Opname' },
                ].map((item) => (
                  <button
                    key={item.mode}
                    type="button"
                    onClick={() => setAdjMode(item.mode as any)}
                    className={`py-2 px-1.5 rounded-xl border text-center transition-all cursor-pointer ${
                      adjMode === item.mode
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-800 font-black shadow-xs dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-600'
                        : 'border-[#ebdcc4] bg-[#fffdf8] text-[#5a3825] hover:bg-amber-50 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa]'
                    }`}
                  >
                    <span className="block text-xs">{item.label}</span>
                    <span className="block text-[9px] opacity-75">{item.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Jumlah Input */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                {adjMode === 'ADD'
                  ? 'Jumlah Tambahan Stok Masuk *'
                  : adjMode === 'SUBTRACT'
                  ? 'Jumlah Stok Yang Dikurangkan *'
                  : 'Jumlah Stok Baru Sebenarnya *'}
              </label>
              <input
                type="number"
                min={adjMode === 'SET' ? '0' : '1'}
                value={adjQty}
                onChange={(e) => setAdjQty(Number(e.target.value))}
                required
                className="w-full rounded-2xl border-2 border-amber-400/80 bg-amber-50/40 p-3 text-lg font-mono font-black text-[#2c1710] focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-amber-800/80 dark:bg-amber-950/30 dark:text-white"
              />
            </div>

            {/* Preview After Adjustment */}
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-center justify-between text-emerald-800 dark:text-emerald-300">
              <span>Estimasi Stok Baru:</span>
              <span className="font-mono font-black text-sm">
                {adjMode === 'ADD'
                  ? adjustingProduct.stock + adjQty
                  : adjMode === 'SUBTRACT'
                  ? Math.max(0, adjustingProduct.stock - adjQty)
                  : Math.max(0, adjQty)}{' '}
                Unit
              </span>
            </div>

            {/* Catatan / Alasan */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Catatan Alasan (Opsional)
              </label>
              <input
                type="text"
                placeholder="Contoh: Pasokan baru tiba dari dapur / kadaluarsa"
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <button
              type="submit"
              disabled={adjustStockMutation.isPending}
              className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3.5 text-xs font-black text-white shadow-md hover:brightness-105 transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
            >
              {adjustStockMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Memperbarui Stok...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Simpan Perubahan Stok</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ALOKASIKAN PRODUK DARI MASTER KATALOG KE BOOTH    */}
      {/* ========================================================= */}
      {/* ========================================================= */}
      {/* MODAL: ALOKASIKAN PRODUK DARI MASTER KATALOG KE BOOTH    */}
      {/* ========================================================= */}
      {(assignBoothTarget || assignFromMasterProduct) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={handleAssignProductSubmit}
            className="glass-card relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => {
                setAssignBoothTarget(null);
                setAssignFromMasterProduct(null);
                setSelectedBoothIdForAssign('');
                setAssignErrorMsg(null);
                setAssignSuccessMsg(null);
              }}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white shadow-md shadow-amber-500/20">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                  Alokasikan Produk ke Booth
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  {assignFromMasterProduct
                    ? `Pilih booth tujuan untuk mendistribusikan: ${assignFromMasterProduct.name}`
                    : `Pilih produk dari Master Katalog untuk dijual di booth: ${assignBoothTarget?.boothName || ''}`}
                </p>
              </div>
            </div>

            {assignErrorMsg && (
              <div className="rounded-2xl bg-rose-500/15 border border-rose-500/30 p-3 text-xs font-bold text-rose-700 dark:text-rose-300">
                {assignErrorMsg}
              </div>
            )}

            {assignSuccessMsg && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                {assignSuccessMsg}
              </div>
            )}

            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-[#5a3825] dark:text-[#decbaa] space-y-1">
              <div className="flex items-center space-x-1.5 font-bold text-amber-800 dark:text-amber-300">
                <Info className="h-4 w-4 shrink-0" />
                <span>Distribusi dari Master Katalog ke Booth</span>
              </div>
              <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                Produk di-CRUD di Master Katalog pusat. Saat dialokasikan ke booth, stok master didistribusikan ke booth acara yang dipilih dan harga jual dapat disesuaikan.
              </p>
            </div>

            {/* Booth Tujuan */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Booth Tujuan Penjualan *
              </label>
              {assignFromMasterProduct ? (
                activeBooths.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-rose-500/30 bg-rose-500/5 p-3 text-xs text-rose-700 dark:text-rose-300">
                    Anda belum memiliki booth event aktif. Ajukan partisipasi event terlebih dahulu agar organizer dapat menugaskan booth.
                  </div>
                ) : (
                  <select
                    value={selectedBoothIdForAssign || assignBoothTarget?.id || ''}
                    onChange={(e) => {
                      const bId = e.target.value;
                      setSelectedBoothIdForAssign(bId);
                      const b = activeBooths.find((ab) => ab.id === bId);
                      setAssignBoothTarget(b || null);
                      const currC = (cashiersData || []).find((c: any) => c.currentBoothId === bId || c.activeAssignment?.boothId === bId);
                      setAssignCashierId(currC?.id || '');
                      setAssignGateId(b?.gateId || '');
                    }}
                    required
                    className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                  >
                    {activeBooths.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.boothName} ({b.boothLocation || 'Lokasi Booth'}) · Event: {b.event?.title || 'Acara'}
                      </option>
                    ))}
                  </select>
                )
              ) : (
                <div className="rounded-2xl border border-[#ebdcc4] bg-amber-500/5 p-3 text-xs font-bold text-[#2c1710] dark:border-[#45141b] dark:bg-[#200c10] dark:text-white flex items-center justify-between">
                  <span>{assignBoothTarget?.boothName}</span>
                  <span className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] font-normal">{assignBoothTarget?.boothLocation || 'Lokasi Aktif'}</span>
                </div>
              )}
            </div>

            {/* Konfigurasi Gate Kasir & Petugas Kasir Booth */}
            <div className="rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 space-y-3 dark:border-[#45141b] dark:bg-[#200c10]">
              <div className="flex items-center justify-between border-b border-[#ebdcc4]/60 pb-2 dark:border-[#381015]/60">
                <div className="flex items-center space-x-2">
                  <KeyRound className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-black text-[#2c1710] dark:text-[#fff8eb]">
                    Gate Kasir & Petugas Cashier
                  </span>
                </div>
                <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  Poin kasir booth (bukan pintu masuk acara)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Petugas Kasir Bertugas */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#5a3825] dark:text-[#decbaa]">
                    Petugas Kasir / Gate Cashier
                  </label>
                  {(!cashiersData || cashiersData.length === 0) ? (
                    <div className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] bg-amber-500/5 p-2 rounded-xl border border-amber-500/20">
                      Belum ada kasir.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAssignBoothTarget(null);
                          setAssignFromMasterProduct(null);
                          setSelectedBoothIdForAssign('');
                          handleOpenCreateCashier();
                        }}
                        className="text-red-600 font-bold underline cursor-pointer"
                      >
                        Buat Kasir
                      </button>
                    </div>
                  ) : (
                    <select
                      value={assignCashierId}
                      onChange={(e) => setAssignCashierId(e.target.value)}
                      className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                    >
                      <option value="">-- Belum Ditugaskan --</option>
                      {cashiersData.map((c: any) => {
                        const targetB = assignBoothTarget || activeBooths.find((b) => b.id === selectedBoothIdForAssign);
                        const isCurrentBooth = c.currentBoothId === targetB?.id || c.activeAssignment?.boothId === targetB?.id;
                        return (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.cashierCode}) {isCurrentBooth ? '✓ Sedang di Booth Ini' : c.currentBoothName ? `(di ${c.currentBoothName})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  )}
                </div>

                {/* Gate Kasir / Poin Layanan */}
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-[#5a3825] dark:text-[#decbaa]">
                    Titik Gate Kasir / Access Point
                  </label>
                  <select
                    value={assignGateId}
                    onChange={(e) => setAssignGateId(e.target.value)}
                    className="w-full rounded-xl border border-[#ebdcc4] bg-white p-2.5 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-white"
                  >
                    <option value="">-- Bebas / Semua Gate Kasir --</option>
                    {connectedGatesData && connectedGatesData.length > 0 && (
                      <optgroup label="Gate Kasir Event">
                        {connectedGatesData.map((g: any) => (
                          <option key={g.id} value={g.id}>
                            Gate Event: {g.name} ({g.location || 'Utama'})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {vendorGatesData && vendorGatesData.length > 0 && (
                      <optgroup label="Gate Kasir Mandiri Booth">
                        {vendorGatesData.map((g: any) => (
                          <option key={g.id} value={g.id}>
                            Gate Kasir: {g.name} ({g.location || 'Booth'})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              </div>
            </div>

            {/* Produk dari Master Katalog */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                Produk dari Master Katalog *
              </label>
              {assignFromMasterProduct ? (
                <div className="rounded-2xl border border-[#ebdcc4] bg-amber-500/5 p-3 text-xs dark:border-[#45141b] dark:bg-[#200c10] space-y-1">
                  <div className="flex items-center justify-between font-black text-[#2c1710] dark:text-[#fff8eb]">
                    <span>{assignFromMasterProduct.name}</span>
                    <span className="text-emerald-700 dark:text-emerald-400">{formatCurrency(assignFromMasterProduct.price)}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                    <span>SKU: {assignFromMasterProduct.sku || '-'}</span>
                    <span>Stok Master Tersedia: <strong>{assignFromMasterProduct.stock} unit</strong></span>
                  </div>
                </div>
              ) : productsList.filter((p) => !p.boothId).length === 0 ? (
                <div className="rounded-2xl border border-dashed border-amber-500/30 bg-amber-500/5 p-4 text-center text-xs text-[#7a5c48] dark:text-[#decbaa] space-y-2">
                  <Package className="mx-auto h-6 w-6 text-amber-600 opacity-60" />
                  <p className="font-bold">Belum ada produk di Master Katalog Pusat.</p>
                  <p className="text-[11px]">Tambahkan produk baru di tab Katalog & Stok dengan tombol "Tambah Produk Baru".</p>
                </div>
              ) : (
                <select
                  value={assignMasterProductId}
                  onChange={(e) => {
                    const pid = e.target.value;
                    setAssignMasterProductId(pid);
                    const chosen = productsList.find((p) => p.id === pid);
                    if (chosen) {
                      setAssignPrice(chosen.price);
                      if (assignStock > chosen.stock) {
                        setAssignStock(Math.max(1, chosen.stock));
                      }
                    }
                  }}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="">-- Pilih Produk Master --</option>
                  {productsList
                    .filter((p) => !p.boothId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (Stok Tersedia: {p.stock} Unit | {formatCurrency(p.price)})
                      </option>
                    ))}
                </select>
              )}
            </div>

            {/* Jumlah Stok & Harga Jual di Booth */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Stok Dialokasikan ke Booth *
                </label>
                <input
                  type="number"
                  min="1"
                  max={currentAssignMaxStock > 0 ? currentAssignMaxStock : undefined}
                  value={assignStock}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (currentAssignMaxStock > 0 && val > currentAssignMaxStock) {
                      setAssignStock(currentAssignMaxStock);
                      setAssignErrorMsg(`Maksimal alokasi adalah ${currentAssignMaxStock} unit sesuai stok master yang tersedia.`);
                    } else {
                      setAssignStock(val);
                      setAssignErrorMsg(null);
                    }
                  }}
                  required
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-mono font-black text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-[#7a5c48] dark:text-[#decbaa]">
                    Unit fisik yang dibawa ke booth ini
                  </span>
                  {currentAssignMasterProduct && (
                    <span className={`font-bold ${assignStock > currentAssignMaxStock ? 'text-rose-600' : 'text-emerald-600 dark:text-emerald-400'}`}>
                      Maksimal: {currentAssignMaxStock} unit
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Harga Jual di Booth (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  step="500"
                  placeholder="Sesuai harga master"
                  value={assignPrice}
                  onChange={(e) => setAssignPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-black text-emerald-700 dark:text-emerald-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10]"
                />
                <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  Opsional jika berbeda dengan harga master
                </span>
              </div>
            </div>

            <div className="flex items-center space-x-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setAssignBoothTarget(null);
                  setAssignFromMasterProduct(null);
                  setSelectedBoothIdForAssign('');
                  setAssignErrorMsg(null);
                  setAssignSuccessMsg(null);
                }}
                className="w-1/3 rounded-2xl border border-[#ebdcc4] py-3 text-xs font-bold text-[#7a5c48] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
              >
                Batal
              </button>

              <button
                type="submit"
                disabled={
                  assignProductMutation.isPending ||
                  (!assignBoothTarget && !selectedBoothIdForAssign) ||
                  (!assignMasterProductId && !assignFromMasterProduct) ||
                  assignStock <= 0 ||
                  (currentAssignMaxStock > 0 && assignStock > currentAssignMaxStock)
                }
                className="w-2/3 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 py-3 text-xs font-black text-white shadow-md hover:brightness-105 transition active:scale-95 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
              >
                {assignProductMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Mengalokasikan...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    <span>Alokasikan ke Booth</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: DETAIL EVENT LENGKAP SEBELUM JOIN                 */}
      {/* ========================================================= */}
      {selectedEventForDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="glass-card relative w-full max-w-2xl rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedEventForDetail(null)}
              className="absolute right-4 top-4 z-10 rounded-xl bg-black/40 p-1.5 text-white hover:bg-black/60 transition cursor-pointer backdrop-blur-md"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Banner Header */}
            <div className="relative -mx-6 -mt-6 sm:-mx-7 sm:-mt-7 h-48 sm:h-56 overflow-hidden rounded-t-3xl bg-gradient-to-tr from-red-900 via-rose-900 to-amber-900">
              {selectedEventForDetail.bannerUrl ? (
                <img
                  src={selectedEventForDetail.bannerUrl}
                  alt={selectedEventForDetail.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/40">
                  <Calendar className="h-16 w-16" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-end p-6">
                <div className="text-white space-y-1">
                  <div className="flex items-center space-x-2">
                    <span className="rounded-full bg-red-600 px-3 py-0.5 text-[10px] font-black uppercase tracking-wider">
                      {selectedEventForDetail.category || 'EVENT'}
                    </span>
                    <span className="rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-black text-emerald-300">
                      STATUS: {selectedEventForDetail.status}
                    </span>
                    {activeEventParticipation && (
                      <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase ${
                        activeEventParticipation.status === 'APPROVED'
                          ? 'bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
                          : activeEventParticipation.status === 'REJECTED'
                          ? 'bg-rose-500/30 border-rose-400/50 text-rose-200'
                          : 'bg-amber-500/30 border-amber-400/50 text-amber-200'
                      }`}>
                        PENGAJUAN: {activeEventParticipation.status === 'APPROVED' ? 'DISETUJUI' : activeEventParticipation.status === 'REJECTED' ? 'DITOLAK' : 'PENDING'}
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-white leading-tight">
                    {selectedEventForDetail.title}
                  </h2>
                </div>
              </div>
            </div>

            {/* Status Pengajuan Partisipasi Alert */}
            {activeEventParticipation && (
              <div className={`rounded-2xl p-4 border flex items-start space-x-3 ${
                activeEventParticipation.status === 'APPROVED'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                  : activeEventParticipation.status === 'REJECTED'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-900 dark:text-rose-200'
                  : 'bg-amber-500/10 border-amber-500/30 text-amber-900 dark:text-amber-200'
              }`}>
                {activeEventParticipation.status === 'APPROVED' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : activeEventParticipation.status === 'REJECTED' ? (
                  <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-black text-sm">
                      Status Pengajuan: {activeEventParticipation.status === 'APPROVED' ? 'Disetujui' : activeEventParticipation.status === 'REJECTED' ? 'Ditolak' : 'PENDING (Menunggu Persetujuan Organizer)'}
                    </span>
                  </div>
                  <p className="text-[11px] opacity-90 leading-relaxed">
                    {activeEventParticipation.status === 'APPROVED'
                      ? 'Selamat! Pengajuan tenant Anda telah disetujui pihak organizer. Anda sekarang dapat mulai mengelola booth kasir dan alokasi produk di menu Booth Saya.'
                      : activeEventParticipation.status === 'REJECTED'
                      ? 'Mohon maaf, pengajuan tenant Anda untuk event ini belum dapat diterima oleh pihak penyelenggara.'
                      : 'Pengajuan partisipasi Anda sudah berhasil dikirimkan dan tercatat di sistem. Saat ini pengajuan berstatus PENDING dan sedang menunggu review serta verifikasi dari pihak penyelenggara acara (organizer).'}
                  </p>
                  {activeEventParticipation.notes && (
                    <div className="text-[11px] bg-black/5 dark:bg-white/5 p-2 rounded-xl mt-1.5 space-y-0.5">
                      <span className="font-bold">Catatan Pengajuan Anda:</span>
                      <p className="italic">"{activeEventParticipation.notes}"</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Window Pendaftaran Tenant Highlight Alert */}
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/25 p-4 text-xs text-[#5a3825] dark:text-[#decbaa] space-y-2">
              <div className="flex items-center space-x-2 font-black text-amber-800 dark:text-amber-300 text-sm">
                <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                <span>Jadwal Pendaftaran Tenant / Vendor</span>
              </div>
              <p className="text-xs leading-relaxed text-[#7a5c48] dark:text-[#decbaa]">
                Pendaftaran tenant terbuka resmi sejak event <strong>DIPUBLIKASIKAN</strong> hingga <strong>HARI-H EVENT DIMULAI</strong> ({formatDate(selectedEventForDetail.startAt)}).
              </p>
              <div className="flex items-center space-x-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 rounded-xl p-2 border border-emerald-500/20">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>Independen: Vendor dapat mendaftar tanpa harus menunggu pembukaan penjualan tiket (War Tiket) pengunjung!</span>
              </div>
            </div>

            {/* Event Overview & Venue Information */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Venue Card */}
              <div className="rounded-2xl bg-[#ebdcc4]/20 dark:bg-[#250d11]/40 border border-[#ebdcc4]/60 dark:border-[#381015]/60 p-4 space-y-2">
                <div className="flex items-center space-x-2 text-xs font-black text-red-600">
                  <Building2 className="h-4 w-4" />
                  <span>Informasi Venue & Lokasi</span>
                </div>
                <div>
                  <div className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {selectedEventForDetail.venue?.name || 'Area Venue Event'}
                  </div>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                    {selectedEventForDetail.venue?.address || '-'}, {selectedEventForDetail.venue?.city || ''}
                  </p>
                </div>
                <div className="pt-1 text-[11px] text-[#5a3825] dark:text-[#decbaa] space-y-1">
                  <div className="flex items-center justify-between">
                    <span>Kapasitas Venue:</span>
                    <span className="font-bold font-mono text-[#2c1710] dark:text-[#fff8eb]">
                      {selectedEventForDetail.venue?.capacity ? `${selectedEventForDetail.venue.capacity} Orang` : 'Standard Area'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Waktu Sewa / Operasional:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      {selectedEventForDetail.venue?.openingTime || '08:00'} - {selectedEventForDetail.venue?.closingTime || '22:00'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Schedule Card */}
              <div className="rounded-2xl bg-[#ebdcc4]/20 dark:bg-[#250d11]/40 border border-[#ebdcc4]/60 dark:border-[#381015]/60 p-4 space-y-2">
                <div className="flex items-center space-x-2 text-xs font-black text-amber-600">
                  <Calendar className="h-4 w-4" />
                  <span>Jadwal Pelaksanaan Event</span>
                </div>
                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] block">Mulai:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      {formatDate(selectedEventForDetail.startAt)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa] block">Selesai:</span>
                    <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">
                      {formatDate(selectedEventForDetail.endAt)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Description */}
            {selectedEventForDetail.description && (
              <div className="space-y-1">
                <span className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Deskripsi & Profil Acara:
                </span>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa] leading-relaxed rounded-2xl bg-[#fffdf8] dark:bg-[#1a0a0d] border border-[#ebdcc4]/60 dark:border-[#381015]/60 p-3.5">
                  {selectedEventForDetail.description}
                </p>
              </div>
            )}

            {/* Promotional Poster Preview (if available) */}
            {selectedEventForDetail.promotionBannerUrl && (
              <div className="rounded-2xl border border-[#ebdcc4] dark:border-[#381015] bg-[#fffdf8] dark:bg-[#1a0a0d] p-4 space-y-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  <Sparkles className="h-4 w-4 text-amber-500" />
                  <span>Materi Promosi Resmi Acara (Format 3:4)</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  <div className="w-32 shrink-0 aspect-[3/4] rounded-xl overflow-hidden border border-[#ebdcc4] dark:border-[#381015] shadow-xs">
                    <img
                      src={selectedEventForDetail.promotionBannerUrl}
                      alt="Promosi Event"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {selectedEventForDetail.promotionDescription && (
                    <div className="text-xs text-[#7a5c48] dark:text-[#decbaa] space-y-1">
                      <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">Narasi Promosi Publik:</span>
                      <p className="italic leading-relaxed">"{selectedEventForDetail.promotionDescription}"</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Action Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
              <div>
                {activeEventParticipation ? (
                  <span className={`inline-flex items-center space-x-1.5 text-xs font-bold ${
                    activeEventParticipation.status === 'APPROVED'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : activeEventParticipation.status === 'REJECTED'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}>
                    {activeEventParticipation.status === 'APPROVED' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : activeEventParticipation.status === 'REJECTED' ? (
                      <XCircle className="h-4 w-4" />
                    ) : (
                      <Clock className="h-4 w-4" />
                    )}
                    <span>
                      {activeEventParticipation.status === 'APPROVED'
                        ? 'Pengajuan Disetujui (APPROVED)'
                        : activeEventParticipation.status === 'REJECTED'
                        ? 'Pengajuan Ditolak (REJECTED)'
                        : 'Pengajuan Terkirim (Status: PENDING)'}
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Pendaftaran tenant terbuka untuk event ini
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setSelectedEventForDetail(null)}
                  className="rounded-2xl border border-[#ebdcc4] px-5 py-2.5 text-xs font-bold text-[#7a5c48] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:text-[#decbaa] cursor-pointer"
                >
                  Tutup
                </button>

                {!activeEventParticipation && (
                  <button
                    type="button"
                    onClick={() => {
                      const evt = selectedEventForDetail;
                      setSelectedEventForDetail(null);
                      setApplyModalEvent({ id: evt.id, title: evt.title });
                    }}
                    className="rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-6 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer flex items-center space-x-1.5"
                  >
                    <span>Ajukan Sebagai Vendor Sekarang →</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* CONFIRM MODAL: HAPUS PRODUK                               */}
      {/* ========================================================= */}
      {productToDelete && (
        <ConfirmActionModal
          isOpen={!!productToDelete}
          onClose={() => setProductToDelete(null)}
          onConfirm={handleConfirmDeleteProduct}
          title="Hapus Produk dari Katalog Booth?"
          description={`Tindakan ini akan menghapus produk '${productToDelete.name}' secara permanen dari katalog booth merchant Anda.`}
          expectedPhrase="HAPUS PRODUK"
          confirmButtonLabel="Hapus Produk Sekarang"
          variant="danger"
          isLoading={deleteProductMutation.isPending}
        />
      )}

      {/* ========================================================= */}
      {/* MODAL: BUAT / EDIT BOOTH VENDOR                           */}
      {/* ========================================================= */}
      {(showCreateBoothModal || editingBooth) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/80 p-4 backdrop-blur-sm animate-fadeIn">
          <form
            onSubmit={editingBooth ? handleUpdateBoothSubmit : handleCreateBoothSubmit}
            className="glass-card relative w-full max-w-lg rounded-3xl border border-[#ebdcc4] bg-[#fffdfa]/98 p-6 sm:p-7 shadow-2xl dark:border-[#381015] dark:bg-[#1a0a0d]/98 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <button
              type="button"
              onClick={() => {
                setShowCreateBoothModal(false);
                setEditingBooth(null);
              }}
              className="absolute right-4 top-4 rounded-xl p-1.5 text-[#7a5c48] hover:bg-amber-500/10 dark:text-[#decbaa] transition cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex items-center space-x-3 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 to-rose-600 text-white shadow-md shadow-red-500/20">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">
                  {editingBooth ? 'Edit Informasi Booth & Gate Kasir' : 'Buat Booth Kasir Baru'}
                </h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  {editingBooth
                    ? 'Perbarui data lokasi, titik gate kasir, dan petugas kasir yang melayani booth Anda.'
                    : 'Daftarkan titik booth baru, hubungkan ke event, titik gate kasir, dan tugaskan petugas kasir POS.'}
                </p>
              </div>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* Event Selector (Only on create, readonly on edit) */}
              <div>
                <label className="block text-[11px] font-black uppercase text-[#5a3825] dark:text-[#decbaa] mb-1">
                  Event Terkait <span className="text-red-500">*</span>
                </label>
                {editingBooth ? (
                  <input
                    type="text"
                    disabled
                    value={editingBooth.event?.title || 'Event Terkait'}
                    className="w-full rounded-2xl border border-[#ebdcc4] bg-[#ebdcc4]/20 px-3.5 py-2.5 text-xs text-[#7a5c48] dark:border-[#45141b] dark:bg-[#250d11]/40"
                  />
                ) : (
                  <select
                    required
                    value={boothFormEventId}
                    onChange={(e) => setBoothFormEventId(e.target.value)}
                    className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-2 focus:ring-red-500 font-semibold"
                  >
                    <option value="" disabled>-- Pilih Event --</option>
                    {(availableEventsData || []).map((item: any) => {
                      const evt = item.event || item;
                      return (
                        <option key={evt.id} value={evt.id}>
                          {evt.title} ({evt.city || 'Event'})
                        </option>
                      );
                    })}
                    {(!availableEventsData || availableEventsData.length === 0) &&
                      activeBooths.map((b) => (
                        <option key={b.eventId} value={b.eventId}>
                          {b.event?.title || `Event #${b.eventId.slice(0, 6)}`}
                        </option>
                      ))}
                  </select>
                )}
              </div>

              {/* Booth Name */}
              <div>
                <label className="block text-[11px] font-black uppercase text-[#5a3825] dark:text-[#decbaa] mb-1">
                  Nama Booth <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Booth Minuman Segar - Panggung Utama"
                  value={boothFormName}
                  onChange={(e) => setBoothFormName(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              {/* Booth Location */}
              <div>
                <label className="block text-[11px] font-black uppercase text-[#5a3825] dark:text-[#decbaa] mb-1">
                  Lokasi / Zona Booth
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Zona Kuliner Blok B-08, Dekat Gate Kasir 2"
                  value={boothFormLocation}
                  onChange={(e) => setBoothFormLocation(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-2 focus:ring-red-500"
                />
              </div>

              {/* Gate Assignment */}
              <div>
                <label className="block text-[11px] font-black uppercase text-[#5a3825] dark:text-[#decbaa] mb-1">
                  Titik Gate Kasir / Counter POS yang Melayani Booth
                </label>
                <select
                  value={boothFormGateId}
                  onChange={(e) => setBoothFormGateId(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-2 focus:ring-red-500"
                >
                  <option value="">-- Bebas / Tidak Terikat Gate Khusus --</option>
                  {connectedGatesData && connectedGatesData.length > 0 && (
                    <optgroup label="Gate Kasir Event">
                      {connectedGatesData.map((g: any) => (
                        <option key={g.id} value={g.id}>
                          Gate Event: {g.name} ({g.location || 'Utama'})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {vendorGatesData && vendorGatesData.length > 0 && (
                    <optgroup label="Gate Kasir Mandiri Booth">
                      {vendorGatesData.map((g: any) => (
                        <option key={g.id} value={g.id}>
                          Gate Kasir: {g.name} ({g.location || 'Booth'})
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <p className="mt-1 text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  Poin transaksi / gate antrean yang melayani booth kasir Anda (bukan pintu masuk acara).
                </p>
              </div>

              {/* Petugas Kasir Assignment */}
              <div>
                <label className="block text-[11px] font-black uppercase text-[#5a3825] dark:text-[#decbaa] mb-1">
                  Petugas Kasir / Gate Cashier Bertugas
                </label>
                {(!cashiersData || cashiersData.length === 0) ? (
                  <div className="rounded-2xl border border-dashed border-[#ebdcc4] p-3 text-[11px] text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] bg-[#ebdcc4]/10">
                    Belum ada kasir terdaftar.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setShowCreateBoothModal(false);
                        setEditingBooth(null);
                        handleOpenCreateCashier();
                      }}
                      className="text-red-600 font-bold underline cursor-pointer"
                    >
                      Buat Akun Kasir
                    </button>
                  </div>
                ) : (
                  <select
                    value={boothFormCashierId}
                    onChange={(e) => setBoothFormCashierId(e.target.value)}
                    className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-2 focus:ring-red-500 font-semibold"
                  >
                    <option value="">-- Belum Ditugaskan / Bebas --</option>
                    {cashiersData.map((c: any) => {
                      const isCurrentBooth = editingBooth && (c.currentBoothId === editingBooth.id || c.activeAssignment?.boothId === editingBooth.id);
                      return (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.cashierCode}) {isCurrentBooth ? '✓ Saat Ini di Booth Ini' : c.currentBoothName ? `(di ${c.currentBoothName})` : ''}
                        </option>
                      );
                    })}
                  </select>
                )}
                <p className="mt-1 text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                  Kasir yang ditugaskan dapat login di aplikasi Flutter POS untuk melayani transaksi booth ini.
                </p>
              </div>

              {/* Status (when editing) */}
              {editingBooth && (
                <div>
                  <label className="block text-[11px] font-black uppercase text-[#5a3825] dark:text-[#decbaa] mb-1">
                    Status Operasional
                  </label>
                  <select
                    value={boothFormStatus}
                    onChange={(e) => setBoothFormStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                    className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-3.5 py-2.5 text-xs text-[#2c1710] dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#fff8eb] focus:outline-none focus:ring-2 focus:ring-red-500 font-semibold"
                  >
                    <option value="ACTIVE">ACTIVE (Buka / Siap Transaksi)</option>
                    <option value="INACTIVE">INACTIVE (Tutup Sementara)</option>
                  </select>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-[#ebdcc4]/60 dark:border-[#381015]/60">
              <button
                type="button"
                onClick={() => {
                  setShowCreateBoothModal(false);
                  setEditingBooth(null);
                }}
                className="rounded-2xl border border-[#ebdcc4] px-4 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:text-[#decbaa] transition cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={createBoothMutation.isPending || updateBoothMutation.isPending}
                className="rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-5 py-2.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer disabled:opacity-50 flex items-center space-x-1.5"
              >
                {(createBoothMutation.isPending || updateBoothMutation.isPending) ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    <span>{editingBooth ? 'Simpan Perubahan' : 'Buat Booth Sekarang'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================= */}
      {/* CONFIRM MODAL: HAPUS BOOTH                                */}
      {/* ========================================================= */}
      {boothToDelete && (
        <ConfirmActionModal
          isOpen={!!boothToDelete}
          onClose={() => setBoothToDelete(null)}
          onConfirm={handleConfirmDeleteBooth}
          title="Hapus Booth Kasir?"
          description={`Tindakan ini akan menghapus booth '${boothToDelete.boothName}' secara permanen dari akun vendor Anda.`}
          expectedPhrase="HAPUS BOOTH"
          confirmButtonLabel="Hapus Booth Sekarang"
          variant="danger"
          isLoading={deleteBoothMutation.isPending}
        />
      )}
    </div>
  );
};

export default VendorDashboardPage;
