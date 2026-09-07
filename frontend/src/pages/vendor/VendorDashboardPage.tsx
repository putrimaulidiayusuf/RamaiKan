import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import useAuthStore from '../../stores/useAuthStore';
import useThemeStore from '../../stores/useThemeStore';
import { useBoothSales, useProcessBoothPayment, useRefundBoothTransaction } from '../../hooks/useCashless';
import {
  useVendorOverview,
  useVendorProfile,
  useVendorBooths,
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
} from '../../hooks/useVendor';
import { ConfirmActionModal } from '../../components/common/ConfirmActionModal';
import { formatCurrency } from '../../utils';
import {
  Store, QrCode, RefreshCw, CheckCircle2,
  AlertCircle, X, Loader2, RotateCcw, ChevronLeft, ChevronRight,
  DollarSign, Calendar, MapPin, Inbox, Send, Receipt,
  Check, XCircle, ShieldCheck, LayoutDashboard, Menu,
  Sparkles, Sun, Moon, LogOut, Shield, Plus, Trash2, Phone,
  Package, Search, Edit3, SlidersHorizontal,
  ShoppingBag, AlertTriangle, Layers
} from 'lucide-react';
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

// Tabs ordered from most important operational priorities:
// 1. Kasir POS -> 2. Katalog & Stok -> 3. Penjualan & Refund -> 4. Ringkasan -> 5. Booth Saya -> 6. Pintu Gate Booth -> 7. Partisipasi Event -> 8. Undangan -> 9. Profil
type VendorTab = 'pos' | 'products' | 'sales' | 'overview' | 'booths' | 'gates' | 'events' | 'invitations' | 'profile';

export const VendorDashboardPage = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab') as VendorTab | null;
  const activeTab: VendorTab = (rawTab && [
    'pos', 'products', 'sales', 'overview', 'booths', 'gates', 'events', 'invitations', 'profile'
  ].includes(rawTab)) ? rawTab : 'pos';

  const setActiveTab = (tab: VendorTab) => {
    if (tab === 'pos') {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.delete('tab');
      setSearchParams(nextParams);
    } else {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('tab', tab);
      setSearchParams(nextParams);
    }
  };

  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const [eventsSubTab, setEventsSubTab] = useState<'available' | 'applications'>('available');

  // Queries
  const { data: overviewData, isLoading: isOverviewLoading, refetch: refetchOverview } = useVendorOverview();
  const { data: profileData } = useVendorProfile();
  const { data: boothsData, isLoading: isBoothsLoading } = useVendorBooths();
  const { data: availableEventsData, isLoading: isEventsLoading } = useAvailableEvents();
  const { data: applicationsData, isLoading: isAppsLoading } = useVendorApplications();
  const { data: invitationsData, isLoading: isInvitesLoading, refetch: refetchInvites } = useVendorInvitations();

  // POS State
  const [selectedBoothId, setSelectedBoothId] = useState<string>('');
  const [qrToken, setQrToken] = useState('');
  const [amount, setAmount] = useState<number>(25000);
  const [lastTx, setLastTx] = useState<BoothTransaction | null>(null);

  // Sales & Refund State
  const [salesPage, setSalesPage] = useState(1);
  const { data: salesData, isLoading: isSalesLoading, refetch: refetchSales } = useBoothSales(salesPage, 10);
  const [selectedRefundTx, setSelectedRefundTx] = useState<BoothTransaction | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Application Modal State
  const [applyModalEvent, setApplyModalEvent] = useState<{ id: string; title: string } | null>(null);
  const [applyNotes, setApplyNotes] = useState('');

  // Mutations
  const processPaymentMutation = useProcessBoothPayment();
  const refundBoothMutation = useRefundBoothTransaction();
  const applyMutation = useApplyToEvent();
  const respondInviteMutation = useRespondToInvitation();

  // Auto-select first active booth if available
  useEffect(() => {
    if (boothsData && boothsData.length > 0 && !selectedBoothId) {
      setSelectedBoothId(boothsData[0].id);
    }
  }, [boothsData, selectedBoothId]);

  const transactions = salesData?.data ?? [];
  const pagination = salesData?.pagination;

  // Handle POS Payment Submission
  const handleProcessPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrToken.trim() || !selectedBoothId.trim() || amount < 100) return;

    const idempotencyKey = `boothpay_${selectedBoothId}_${Date.now()}`;
    processPaymentMutation.mutate(
      {
        payload: {
          boothId: selectedBoothId.trim(),
          qrToken: qrToken.trim(),
          amount: Number(amount),
        },
        idempotencyKey,
      },
      {
        onSuccess: (tx) => {
          setLastTx(tx);
          setQrToken('');
          setPosCart([]);
          refetchSales();
          refetchOverview();
          refetchProducts();
        },
      }
    );
  };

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
        },
      }
    );
  };

  // Gate Management State
  const [gateSubTab, setGateSubTab] = useState<'my_gates' | 'connected_gates'>('my_gates');
  const [showCreateGateModal, setShowCreateGateModal] = useState(false);
  const [selectedGateForQR, setSelectedGateForQR] = useState<any | null>(null);
  const [gateToDelete, setGateToDelete] = useState<any | null>(null);

  const [gateFormName, setGateFormName] = useState('');
  const [gateFormEventId, setGateFormEventId] = useState('');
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
        eventId: gateFormEventId || undefined,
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
          setGateFormEventId('');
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

  const activeBooths = boothsData || [];
  const pendingInvitesCount = (invitationsData || []).filter((inv) => inv.status === 'PENDING').length;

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
  const [prodFormStatus, setProdFormStatus] = useState<string>('ACTIVE');

  // Stock Adjustment Form State
  const [adjMode, setAdjMode] = useState<'ADD' | 'SUBTRACT' | 'SET'>('ADD');
  const [adjQty, setAdjQty] = useState<number>(10);
  const [adjReason, setAdjReason] = useState<string>('');

  // POS Cart State
  interface CartItem {
    product: Product;
    quantity: number;
  }
  const [posCart, setPosCart] = useState<CartItem[]>([]);

  const handleAddToCart = (product: Product) => {
    if (product.stock <= 0) return;
    setPosCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      let nextCart: CartItem[];
      if (existing) {
        if (existing.quantity >= product.stock) return prev; // Do not exceed available stock
        nextCart = prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      } else {
        nextCart = [...prev, { product, quantity: 1 }];
      }
      const total = nextCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
      setAmount(total);
      return nextCart;
    });
  };

  const handleRemoveFromCart = (productId: string) => {
    setPosCart((prev) => {
      const existing = prev.find((item) => item.product.id === productId);
      if (!existing) return prev;
      let nextCart: CartItem[];
      if (existing.quantity > 1) {
        nextCart = prev.map((item) =>
          item.product.id === productId ? { ...item, quantity: item.quantity - 1 } : item
        );
      } else {
        nextCart = prev.filter((item) => item.product.id !== productId);
      }
      const total = nextCart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
      setAmount(total > 0 ? total : 25000);
      return nextCart;
    });
  };

  const handleClearCart = () => {
    setPosCart([]);
    setAmount(25000);
  };

  // Open Handlers
  const handleOpenCreateProductModal = () => {
    setProdFormName('');
    setProdFormCategory('FOOD');
    setProdFormPrice(25000);
    setProdFormCostPrice(15000);
    setProdFormStock(20);
    setProdFormMinStock(5);
    setProdFormBoothId(selectedBoothId || '');
    setProdFormSku('');
    setProdFormDescription('');
    setProdFormImageUrl('');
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
    return matchesSearch && matchesCategory && matchesStock;
  });

  const productPageSize = 10;
  const productTotalPages = Math.ceil(filteredProducts.length / productPageSize) || 1;
  const paginatedProducts = filteredProducts.slice(
    (productPage - 1) * productPageSize,
    productPage * productPageSize
  );

  // Ordered strictly from most critical operational priorities:
  const vendorNavItems = [
    { id: 'pos', label: 'Kasir POS', icon: QrCode, badge: activeBooths.length > 0 ? undefined : 'Perlu Booth' },
    { id: 'products', label: 'Katalog & Stok', icon: Package, count: productsList.length, badge: lowStockCount > 0 ? `${lowStockCount} Menipis` : undefined },
    { id: 'sales', label: 'Penjualan & Refund', icon: Receipt, count: overviewData?.total_transactions },
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'booths', label: 'Booth Saya', icon: MapPin, count: activeBooths.length },
    { id: 'gates', label: 'Pintu Gate Booth', icon: Shield, count: (vendorGatesData || []).length },
    { id: 'events', label: 'Partisipasi Event', icon: Calendar, count: (applicationsData || []).length },
    { id: 'invitations', label: 'Undangan Masuk', icon: Inbox, count: pendingInvitesCount },
    { id: 'profile', label: 'Profil Toko', icon: Store },
  ];

  return (
    <div className="flex min-h-screen w-full relative bg-[#faf6ee] text-[#2c1710] dark:bg-[#140709] dark:text-[#fff8eb]">
      {/* ========================================================================= */}
      {/* Left Full-Height Sidebar (Organizer-matched design)                       */}
      {/* ========================================================================= */}
      <aside
        className={`fixed inset-y-0 left-0 h-screen z-30 shrink-0 border-r border-[#ebdcc4] dark:border-[#381015] bg-[#fffdfa]/95 dark:bg-[#1a0a0d]/95 backdrop-blur-xl transition-all duration-300 flex flex-col justify-between shadow-xs ${
          isSidebarExpanded ? 'w-64 sm:w-72' : 'w-16 sm:w-20'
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
                Operasional Kasir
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
                    isSidebarExpanded ? 'justify-between px-3.5 py-2.5' : 'justify-center p-2.5 sm:p-3'
                  } rounded-2xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/25 scale-[1.02]'
                      : 'text-[#5a3825] hover:bg-amber-500/10 hover:text-red-600 dark:text-[#decbaa] dark:hover:bg-white/5 dark:hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-3 truncate">
                    <Icon className={`h-4.5 w-4.5 shrink-0 transition-transform ${isActive ? 'scale-110' : 'group-hover:scale-110'}`} />
                    {isSidebarExpanded && (
                      <span className="truncate font-bold text-xs">{item.label}</span>
                    )}
                  </div>

                  {/* Badge count */}
                  {item.count !== undefined && item.count > 0 && (
                    isSidebarExpanded ? (
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#ebdcc4]/60 text-[#5a3825] dark:bg-[#381015] dark:text-[#decbaa]'
                      }`}>
                        {item.count}
                      </span>
                    ) : (
                      <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-gradient-to-r from-red-600 to-amber-500 text-[9px] font-black text-white shadow-xs">
                        {item.count > 99 ? '99+' : item.count}
                      </span>
                    )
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
            onClick={() => setActiveTab('pos')}
            title="Buka Kasir POS"
            className={`flex w-full items-center ${
              isSidebarExpanded ? 'justify-center space-x-1.5 px-3.5 py-2.5' : 'justify-center p-2.5'
            } rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-xs font-black text-white shadow-xs transition hover:brightness-105 active:scale-95 cursor-pointer`}
          >
            <QrCode className="h-4 w-4 shrink-0" />
            {isSidebarExpanded && <span>Buka Kasir POS</span>}
          </button>
        </div>
      </aside>

      {/* ========================================================= */}
      {/* Mobile Backdrop Overlay                                   */}
      {/* ========================================================= */}
      {isSidebarExpanded && (
        <div
          onClick={() => setIsSidebarExpanded(false)}
          className="fixed inset-0 z-40 bg-[#140709]/40 dark:bg-black/60 backdrop-blur-md transition-all duration-300 animate-fadeIn cursor-pointer lg:hidden"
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
                  {profileData?.name || 'Kasir Cashless'}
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

        <div className="pt-4 border-t border-[#ebdcc4]/80 dark:border-[#381015]">
          <button
            type="button"
            onClick={() => {
              setActiveTab('pos');
              setIsSidebarExpanded(false);
            }}
            className="flex w-full items-center justify-center space-x-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3 text-xs font-black text-white shadow-xs transition hover:brightness-105 active:scale-95 cursor-pointer"
          >
            <QrCode className="h-4 w-4" />
            <span>Mulai Pembayaran Kasir</span>
          </button>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* Right Main Content Area (Offset by fixed sidebar width)                   */}
      {/* ========================================================================= */}
      <div
        className={`flex-1 min-w-0 flex flex-col min-h-screen transition-all duration-300 ${
          isSidebarExpanded ? 'lg:pl-64 sm:lg:pl-72' : 'lg:pl-20'
        } pl-16 sm:pl-20`}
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
          {/* Grand Vendor Hero Banner (Matches Organizer Aesthetic)     */}
          {/* ========================================================= */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 p-6 sm:p-7 text-white shadow-xl shadow-red-500/15">
            {/* Ambient Background Glow Highlights */}
            <div className="absolute -right-10 -bottom-10 h-56 w-56 rounded-full bg-white/10 blur-2xl pointer-events-none" />
            <div className="absolute right-36 -top-12 h-36 w-36 rounded-full bg-amber-300/20 blur-xl pointer-events-none" />

            <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2.5">
                  <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-black uppercase tracking-wider backdrop-blur-md">
                    🏪 Portal Merchant Vendor
                  </span>
                  <span className="text-xs text-white/80">· Manajemen Kasir & Booth RamaiKan</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  Vendor Dashboard & Kasir POS
                </h1>
                <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
                  Pusat operasional kasir: terminal kasir QR scanner, pantau debit saldo pengunjung real-time, audit omzet penjualan, manajemen penugasan booth, hingga pengajuan partisipasi tenant baru.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('pos')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-black text-emerald-700 shadow-md transition hover:bg-emerald-50 active:scale-95 cursor-pointer"
                >
                  <QrCode className="h-4 w-4" />
                  <span>Buka Kasir POS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('events')}
                  className="flex items-center space-x-1.5 rounded-2xl bg-white/20 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/30 active:scale-95 cursor-pointer"
                >
                  <Calendar className="h-4 w-4" />
                  <span>Jelajah Event</span>
                </button>
              </div>
            </div>
          </div>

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
              TAB 1: KASIR POS TERMINAL (PRIORITY 1)
             ========================================================= */}
          {activeTab === 'pos' && (
            <div className="space-y-6">
              {activeBooths.length === 0 ? (
                <div className="glass-card rounded-3xl border border-dashed border-amber-300 bg-amber-50/50 p-8 sm:p-10 text-center text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/20 dark:text-amber-300 space-y-3 shadow-md">
                  <AlertCircle className="mx-auto h-9 w-9 text-amber-600 dark:text-amber-400" />
                  <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Belum Ada Booth Yang Ditugaskan</h3>
                  <p className="max-w-md mx-auto text-[#7a5c48] dark:text-[#decbaa]">
                    Anda belum memiliki booth aktif pada event yang disetujui. Silakan ajukan partisipasi ke event atau tunggu penugasan booth dari organizer event.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('events')}
                    className="inline-flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-5 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/25 hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>Lihat Event Tersedia →</span>
                  </button>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-5">
                  {/* Terminal Form (3 cols) */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-6 sm:p-7 shadow-md lg:col-span-3 space-y-6">
                    <div className="flex items-center justify-between border-b border-[#ebdcc4]/60 pb-4 dark:border-[#381015]/60">
                      <div className="flex items-center space-x-3">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20">
                          <QrCode className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">Terminal Kasir Booth Cashless</h3>
                          <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">Scan QR pengunjung untuk debit saldo dompet otomatis</p>
                        </div>
                      </div>
                      <span className="hidden sm:inline-flex items-center space-x-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
                        <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span>Terminal Siap</span>
                      </span>
                    </div>

                    <form onSubmit={handleProcessPayment} className="space-y-5">
                      {/* Booth Selector */}
                      <div>
                        <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa] mb-1">
                          Pilih Booth Kasir Operasional *
                        </label>
                        <select
                          value={selectedBoothId}
                          onChange={(e) => setSelectedBoothId(e.target.value)}
                          required
                          className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 text-xs font-bold text-[#2c1710] shadow-xs focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                        >
                          {activeBooths.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.boothName} {b.boothLocation ? `(${b.boothLocation})` : ''} — {b.event?.title || 'Event'}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* POS Quick Product Catalogue Grid */}
                      <div className="space-y-2 rounded-2xl bg-amber-50/40 p-4 border border-[#ebdcc4] dark:bg-[#1a0a0d]/50 dark:border-[#381015]">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            <ShoppingBag className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fff8eb]">
                              Pilih Produk Booth (Katalog Cepat)
                            </span>
                          </div>
                          {posCart.length > 0 && (
                            <button
                              type="button"
                              onClick={handleClearCart}
                              className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                            >
                              Reset ({posCart.reduce((sum, i) => sum + i.quantity, 0)} item)
                            </button>
                          )}
                        </div>

                        {isProductsLoading ? (
                          <div className="h-20 animate-pulse rounded-xl bg-[#ebdcc4]/40" />
                        ) : productsList.length === 0 ? (
                          <div className="text-center py-4 px-3 rounded-xl border border-dashed border-[#ebdcc4] text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa]">
                            <p className="font-bold">Belum ada produk di katalog booth.</p>
                            <p className="text-[11px] mt-0.5">
                              Tambahkan produk di tab <strong className="text-red-600 dark:text-red-400 cursor-pointer" onClick={() => setActiveTab('products')}>Katalog & Stok</strong> untuk kemudahan 1-klik kasir.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                            {productsList.map((prod) => {
                              const cartItem = posCart.find((i) => i.product.id === prod.id);
                              const isOutOfStock = prod.stock <= 0;
                              return (
                                <div
                                  key={prod.id}
                                  onClick={() => !isOutOfStock && handleAddToCart(prod)}
                                  className={`relative flex flex-col justify-between p-2.5 rounded-xl border text-left transition-all ${
                                    isOutOfStock
                                      ? 'opacity-40 border-dashed border-gray-300 dark:border-neutral-800 cursor-not-allowed bg-neutral-100 dark:bg-neutral-900/50'
                                      : cartItem
                                      ? 'border-emerald-500 bg-emerald-50/70 shadow-xs dark:bg-emerald-950/30 dark:border-emerald-500 cursor-pointer'
                                      : 'border-[#ebdcc4] bg-[#fffdfa] hover:border-emerald-400 hover:bg-emerald-50/30 dark:border-[#45141b] dark:bg-[#200c10] cursor-pointer'
                                  }`}
                                >
                                  <div>
                                    <div className="flex items-start justify-between gap-1">
                                      <h5 className="font-black text-xs text-[#2c1710] dark:text-[#fff8eb] line-clamp-1">
                                        {prod.name}
                                      </h5>
                                      {cartItem && (
                                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white font-black text-[10px] shadow-xs">
                                          {cartItem.quantity}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] font-black text-emerald-700 dark:text-emerald-400 mt-0.5">
                                      {formatCurrency(prod.price)}
                                    </p>
                                  </div>

                                  <div className="mt-2 flex items-center justify-between border-t border-[#ebdcc4]/40 pt-1.5 dark:border-[#45141b]/40">
                                    <span className="text-[10px] text-[#7a5c48] dark:text-[#decbaa]">
                                      {isOutOfStock ? (
                                        <span className="font-bold text-rose-600 dark:text-rose-400">Habis</span>
                                      ) : (
                                        <span>Stok: {prod.stock}</span>
                                      )}
                                    </span>
                                    {cartItem ? (
                                      <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveFromCart(prod.id)}
                                          className="flex h-5 w-5 items-center justify-center rounded-md bg-rose-100 text-rose-700 hover:bg-rose-200 dark:bg-rose-950 dark:text-rose-300"
                                        >
                                          -
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleAddToCart(prod)}
                                          disabled={cartItem.quantity >= prod.stock}
                                          className="flex h-5 w-5 items-center justify-center rounded-md bg-emerald-100 text-emerald-800 hover:bg-emerald-200 disabled:opacity-40 dark:bg-emerald-950 dark:text-emerald-300"
                                        >
                                          +
                                        </button>
                                      </div>
                                    ) : (
                                      !isOutOfStock && (
                                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                                          + Tambah
                                        </span>
                                      )
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {posCart.length > 0 && (
                          <div className="border-t border-[#ebdcc4]/60 pt-2 text-[11px] text-[#5a3825] dark:text-[#decbaa] flex items-center justify-between">
                            <span className="truncate">
                              Keranjang: {posCart.map((i) => `${i.quantity}x ${i.product.name}`).join(', ')}
                            </span>
                            <span className="font-black text-emerald-700 dark:text-emerald-400 shrink-0 ml-2">
                              Total: {formatCurrency(amount)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Nominal Input */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                            Nominal Pembayaran *
                          </label>
                          <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                            Min. Rp 100
                          </span>
                        </div>
                        <div className="relative">
                          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 font-black text-emerald-700 dark:text-emerald-400 text-lg">
                            Rp
                          </div>
                          <input
                            type="number"
                            min="100"
                            value={amount}
                            onChange={(e) => setAmount(Number(e.target.value))}
                            required
                            className="w-full rounded-2xl border-2 border-emerald-400/80 bg-emerald-50/40 py-3.5 pl-12 pr-4 text-2xl sm:text-3xl font-black text-emerald-800 dark:text-emerald-300 focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/20 focus:outline-none dark:border-emerald-800/80 dark:bg-emerald-950/30"
                          />
                        </div>

                        {/* Quick Nominal Chips */}
                        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[10000, 25000, 50000, 100000].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setAmount(preset)}
                              className={`rounded-xl border py-2 text-xs font-black transition-all active:scale-95 cursor-pointer ${
                                amount === preset
                                  ? 'border-emerald-500 bg-emerald-500 text-white shadow-xs'
                                  : 'border-[#ebdcc4] bg-amber-50/50 text-[#5a3825] hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800 dark:border-[#45141b] dark:bg-[#200c10] dark:text-[#decbaa] dark:hover:border-emerald-600 dark:hover:bg-emerald-950/40'
                              }`}
                            >
                              +{formatCurrency(preset)}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* QR Token Input */}
                      <div>
                        <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa] mb-1">
                          QR Token Pengunjung / Dynamic Wallet Token *
                        </label>
                        <div className="relative">
                          <input
                            type="text"
                            placeholder="Scan QR token atau masukkan token dompet..."
                            value={qrToken}
                            onChange={(e) => setQrToken(e.target.value)}
                            required
                            className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3.5 pr-11 text-sm font-mono text-[#2c1710] shadow-xs focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                          />
                          <QrCode className="absolute right-3.5 top-3.5 h-5 w-5 text-[#7a5c48] dark:text-[#decbaa]" />
                        </div>
                        <p className="mt-1 text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                          Pengunjung membuka kartu dompet di aplikasi RamaiKan untuk menampilkan QR Token.
                        </p>
                      </div>

                      {processPaymentMutation.isError && (
                        <div className="rounded-2xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 dark:border-red-950 dark:bg-red-950/40 dark:text-red-300 flex items-center space-x-2">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          <span>{processPaymentMutation.error?.message || 'Gagal memproses pembayaran booth'}</span>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={processPaymentMutation.isPending}
                        className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 py-4 text-sm font-black text-white shadow-lg shadow-emerald-600/30 hover:brightness-105 active:scale-[0.99] transition-all disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
                      >
                        {processPaymentMutation.isPending ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            <span>Memproses Debit Saldo Dompet...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-5 w-5" />
                            <span>Konfirmasi Pembayaran ({formatCurrency(amount)})</span>
                          </>
                        )}
                      </button>
                    </form>
                  </div>

                  {/* Receipt / Last TX Preview (2 cols) */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-6 sm:p-7 shadow-md lg:col-span-2 space-y-4 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center space-x-2 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]/60">
                        <Receipt className="h-4 w-4 text-emerald-600" />
                        <h4 className="text-xs font-black uppercase tracking-wider text-[#2c1710] dark:text-[#fff8eb]">
                          Struk Transaksi Terakhir
                        </h4>
                      </div>

                      {lastTx ? (
                        <div className="space-y-4 rounded-2xl bg-emerald-50/70 p-5 border border-emerald-200/80 dark:bg-emerald-950/30 dark:border-emerald-900/50">
                          <div className="flex items-center space-x-2 text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-5 w-5" />
                            <span className="text-xs font-black uppercase tracking-wider">PEMBAYARAN BERHASIL</span>
                          </div>

                          <div>
                            <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider block">
                              Total Diterima
                            </span>
                            <div className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                              {formatCurrency(lastTx.amount)}
                            </div>
                          </div>

                          <div className="space-y-2 border-t border-emerald-200/60 pt-3 text-xs text-[#5a3825] dark:text-[#decbaa] dark:border-emerald-900/40">
                            <div className="flex justify-between">
                              <span>ID Transaksi:</span>
                              <span className="font-mono text-[11px] font-bold">{lastTx.id.slice(0, 12)}...</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Booth ID:</span>
                              <span className="font-mono text-[11px] font-bold">{lastTx.boothId.slice(0, 10)}...</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Status:</span>
                              <span className="font-bold text-emerald-700 dark:text-emerald-300">BERHASIL DIDEBIT</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Waktu:</span>
                              <span>{formatDate(lastTx.createdAt)}</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-dashed border-[#ebdcc4] p-8 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-2">
                          <Receipt className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                          <p className="font-bold">Belum ada transaksi di sesi kasir ini.</p>
                          <p className="text-[11px]">Struk dan konfirmasi debit akan tampil di sini setelah transaksi selesai.</p>
                        </div>
                      )}
                    </div>

                    {lastTx && (
                      <button
                        type="button"
                        onClick={() => setLastTx(null)}
                        className="w-full rounded-xl border border-emerald-300 bg-emerald-50/50 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                      >
                        Siap Transaksi Baru
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 2: KATALOG & PENGELOLAAN STOK BOOTH (PRIORITY 2)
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
                    {outOfStockCount > 0 ? 'Tidak dapat dipesan kasir' : 'Tidak ada produk kosong'}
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
              </div>

              {/* Products Table */}
              {isProductsLoading ? (
                <div className="h-64 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : filteredProducts.length === 0 ? (
                <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-12 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] shadow-md space-y-3">
                  <Package className="mx-auto h-12 w-12 text-[#ebdcc4] dark:text-[#45141b]" />
                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">
                    {productSearch || productCategoryFilter !== 'ALL' || productStockFilter !== 'ALL'
                      ? 'Tidak ada produk yang cocok dengan filter pencarian.'
                      : 'Belum ada produk yang didaftarkan di katalog booth merchant.'}
                  </h4>
                  <p className="max-w-md mx-auto text-[11px]">
                    Tambahkan menu makanan, minuman, atau merchandise yang akan Anda jual di booth untuk dipindai kasir POS.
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
                                <span className="inline-flex items-center rounded-md bg-neutral-500/10 px-2 py-0.5 text-[10px] font-bold text-neutral-600 dark:text-neutral-400">
                                  Semua Booth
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

                            {/* Quick Actions */}
                            <td className="p-3.5 text-right">
                              <div className="inline-flex items-center space-x-1.5">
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
                  {filteredProducts.length > productPageSize && (
                    <div className="flex items-center justify-between border-t border-[#ebdcc4] p-4 dark:border-[#381015]">
                      <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Menampilkan <strong className="text-[#2c1710] dark:text-[#fff8eb]">{(productPage - 1) * productPageSize + 1}</strong> - <strong className="text-[#2c1710] dark:text-[#fff8eb]">{Math.min(productPage * productPageSize, filteredProducts.length)}</strong> dari <strong className="text-[#2c1710] dark:text-[#fff8eb]">{filteredProducts.length}</strong> produk
                      </span>

                      <div className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setProductPage((p) => Math.max(1, p - 1))}
                          disabled={productPage <= 1}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdfa] text-xs font-bold text-[#5a3825] disabled:opacity-40 hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <span className="text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                          {productPage} / {productTotalPages}
                        </span>
                        <button
                          type="button"
                          onClick={() => setProductPage((p) => Math.min(productTotalPages, p + 1))}
                          disabled={productPage >= productTotalPages}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#ebdcc4] bg-[#fffdfa] text-xs font-bold text-[#5a3825] disabled:opacity-40 hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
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
                <button
                  type="button"
                  onClick={() => refetchSales()}
                  className="flex items-center space-x-1.5 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-4 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] transition active:scale-95 cursor-pointer shadow-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Perbarui Data</span>
                </button>
              </div>

              {isSalesLoading ? (
                <div className="h-48 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : transactions.length === 0 ? (
                <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-12 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] shadow-md">
                  Belum ada data penjualan tercatat untuk booth merchant Anda.
                </div>
              ) : (
                <div className="glass-card overflow-x-auto rounded-3xl border border-[#ebdcc4] dark:border-[#381015] shadow-md">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#ebdcc4] bg-gradient-to-r from-amber-500/10 via-rose-500/5 to-amber-500/10 text-[#5a3825] dark:border-[#381015] dark:text-[#decbaa]">
                      <tr>
                        <th className="p-4 font-black">ID Transaksi</th>
                        <th className="p-4 font-black">Booth</th>
                        <th className="p-4 font-black">Nominal</th>
                        <th className="p-4 font-black">Tipe</th>
                        <th className="p-4 font-black">Status</th>
                        <th className="p-4 font-black">Waktu</th>
                        <th className="p-4 font-black text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ebdcc4]/40 dark:divide-[#381015]/40 text-[#2c1710] dark:text-[#fff8eb]">
                      {transactions.map((tx) => (
                        <tr key={tx.id} className="hover:bg-amber-500/5 dark:hover:bg-white/5 transition-colors">
                          <td className="p-4 font-mono text-[11px]">{tx.id.slice(0, 10)}...</td>
                          <td className="p-4 font-mono text-[11px]">{tx.boothId.slice(0, 8)}...</td>
                          <td className="p-4 font-black text-emerald-700 dark:text-emerald-400">{formatCurrency(tx.amount)}</td>
                          <td className="p-4 font-bold">{tx.type}</td>
                          <td className="p-4">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-black border ${
                                tx.status === 'COMPLETED' || tx.status === 'SUCCESS'
                                  ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/20 dark:text-emerald-300'
                                  : tx.status === 'CANCELLED' || tx.status === 'REFUNDED'
                                  ? 'bg-rose-500/15 text-rose-700 border-rose-500/20 dark:text-rose-300'
                                  : 'bg-amber-500/15 text-amber-800 border-amber-500/20 dark:text-amber-300'
                              }`}
                            >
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
                  {pagination && pagination.totalPages > 1 && (
                    <div className="flex items-center justify-between border-t border-[#ebdcc4] p-4 dark:border-[#381015]">
                      <span className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Halaman {pagination.page} dari {pagination.totalPages}
                      </span>
                      <div className="flex space-x-2">
                        <button
                          disabled={salesPage <= 1}
                          onClick={() => setSalesPage((p) => Math.max(1, p - 1))}
                          className="rounded-xl border border-[#ebdcc4] p-2 text-[#5a3825] hover:bg-[#ebdcc4]/30 disabled:opacity-30 dark:border-[#45141b] dark:text-[#decbaa] transition cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          disabled={salesPage >= pagination.totalPages}
                          onClick={() => setSalesPage((p) => p + 1)}
                          className="rounded-xl border border-[#ebdcc4] p-2 text-[#5a3825] hover:bg-[#ebdcc4]/30 disabled:opacity-30 dark:border-[#45141b] dark:text-[#decbaa] transition cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB 3: RINGKASAN / OVERVIEW (PRIORITY 3)
             ========================================================= */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {isOverviewLoading ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-28 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                  ))}
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Card 1: Today Sales */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md relative overflow-hidden group hover:shadow-lg transition-all duration-300 space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold uppercase tracking-wider">Penjualan Hari Ini</span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20">
                        <DollarSign className="h-5 w-5" />
                      </div>
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {formatCurrency(overviewData?.today_sales ?? 0)}
                    </div>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold flex items-center space-x-1">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Terima saldo dompet pengunjung</span>
                    </p>
                  </div>

                  {/* Card 2: Total Transactions */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md relative overflow-hidden group hover:shadow-lg transition-all duration-300 space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold uppercase tracking-wider">Total Transaksi</span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/20">
                        <Receipt className="h-5 w-5" />
                      </div>
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {overviewData?.total_transactions ?? 0}
                    </div>
                    <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">Seluruh aktivitas kasir booth</p>
                  </div>

                  {/* Card 3: Successful */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md relative overflow-hidden group hover:shadow-lg transition-all duration-300 space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold uppercase tracking-wider">Transaksi Berhasil</span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-teal-500 to-emerald-600 text-white shadow-md shadow-teal-500/20">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {overviewData?.successful_transactions ?? 0}
                    </div>
                    <p className="text-[11px] text-teal-700 dark:text-teal-400 font-bold">Sukses didebit dari wallet</p>
                  </div>

                  {/* Card 4: Refunded */}
                  <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md relative overflow-hidden group hover:shadow-lg transition-all duration-300 space-y-2">
                    <div className="flex items-center justify-between text-[#7a5c48] dark:text-[#decbaa]">
                      <span className="text-xs font-bold uppercase tracking-wider">Transaksi Refund</span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/20">
                        <RotateCcw className="h-5 w-5" />
                      </div>
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      {overviewData?.refunded_transactions ?? 0}
                    </div>
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-bold">Saldo kembali ke pengunjung</p>
                  </div>
                </div>
              )}

              {/* Action Cards Grid */}
              <div className="grid gap-6 md:grid-cols-2">
                {/* Quick POS Card */}
                <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-6 shadow-md space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20">
                      <QrCode className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">Buka Terminal Kasir POS</h3>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Scan QR token dompet pengunjung untuk memproses transaksi belanja langsung.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pos')}
                    className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-3.5 text-xs font-black text-white shadow-md hover:from-emerald-700 hover:to-teal-700 transition active:scale-95 cursor-pointer"
                  >
                    Mulai Pembayaran Kasir →
                  </button>
                </div>

                {/* Quick Event Participation Card */}
                <div className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-6 shadow-md space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-red-600 via-rose-600 to-amber-500 text-white shadow-md shadow-red-500/20">
                      <Calendar className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="font-black text-base text-[#2c1710] dark:text-[#fff8eb]">Partisipasi Event & Undangan</h3>
                      <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                        Ajukan tenant booth ke event baru atau respon undangan langsung dari organizer.
                      </p>
                    </div>
                  </div>
                  <div className="flex space-x-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab('events')}
                      className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3.5 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer"
                    >
                      Jelajah Event
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('invitations')}
                      className="flex-1 rounded-2xl border border-amber-300 bg-amber-50 py-3.5 text-xs font-black text-amber-800 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300 transition active:scale-95 cursor-pointer"
                    >
                      Undangan ({pendingInvitesCount})
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              TAB 4: BOOTH SAYA (PRIORITY 4)
             ========================================================= */}
          {activeTab === 'booths' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Daftar Booth Saya</h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Booth kasir operasional yang ditugaskan organizer untuk merchant Anda di berbagai arena event.
                </p>
              </div>

              {isBoothsLoading ? (
                <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
              ) : activeBooths.length === 0 ? (
                <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-2 shadow-md">
                  <MapPin className="mx-auto h-8 w-8 text-[#ebdcc4] dark:text-[#45141b]" />
                  <p className="font-bold">Belum ada booth yang ditugaskan kepada vendor Anda.</p>
                  <p className="text-[11px]">
                    Setelah aplikasi event atau undangan disetujui, organizer akan menetapkan booth Anda.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {activeBooths.map((b) => (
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
                        <span className="rounded-full bg-emerald-500/15 border border-emerald-500/20 px-2.5 py-0.5 text-[10px] font-black text-emerald-800 dark:text-emerald-300">
                          {b.status}
                        </span>
                      </div>

                      <div className="space-y-1.5 rounded-2xl bg-[#ebdcc4]/25 p-3.5 text-xs dark:bg-[#250d11]/60">
                        <div className="flex items-center space-x-2 text-[#5a3825] dark:text-[#decbaa]">
                          <Calendar className="h-4 w-4 text-red-600 shrink-0" />
                          <span className="font-bold">{b.event?.title || 'Event Terkait'}</span>
                        </div>
                        <div className="flex items-center space-x-2 text-[#7a5c48] dark:text-[#decbaa]">
                          <MapPin className="h-4 w-4 text-amber-600 shrink-0" />
                          <span>{b.boothLocation || 'Lokasi Area Event Utama'}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBoothId(b.id);
                          setActiveTab('pos');
                        }}
                        className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 py-2.5 text-xs font-black text-white shadow-md hover:from-emerald-700 hover:to-teal-700 transition active:scale-95 cursor-pointer"
                      >
                        Buka Kasir di Booth Ini →
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              TAB: PINTU GATE BOOTH (ACCESS CONTROL & SCANNER)
             ========================================================= */}
          {activeTab === 'gates' && (
            <div className="space-y-6 animate-fadeIn">
              {/* Header */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#ebdcc4] pb-5 dark:border-[#381015]">
                <div>
                  <div className="flex items-center space-x-2">
                    <Shield className="h-6 w-6 text-red-600" />
                    <h3 className="text-xl font-black text-[#2c1710] dark:text-[#fff8eb]">
                      Manajemen Pintu Masuk & Gate Booth (Access Control)
                    </h3>
                  </div>
                  <p className="mt-1 text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Vendor dapat membuat pintu gate antrean sendiri untuk booth atau terhubung dengan gate resmi event.
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateGateModal(true)}
                    className="flex items-center space-x-2 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 px-4 py-2.5 text-xs font-black text-white shadow-md shadow-red-500/20 hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Daftarkan Gate Baru</span>
                  </button>
                </div>
              </div>

              {/* Sub-tabs for Own Booth Gates vs Connected Event Gates */}
              <div className="flex flex-wrap gap-2 border-b border-[#ebdcc4]/60 pb-3 dark:border-[#381015]">
                <button
                  type="button"
                  onClick={() => setGateSubTab('my_gates')}
                  className={`flex items-center space-x-2 rounded-2xl px-4 py-2 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                    gateSubTab === 'my_gates'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/20'
                      : 'bg-[#fffdfa] text-[#5a3825] hover:bg-amber-500/10 dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                  }`}
                >
                  <Shield className="h-4 w-4" />
                  <span>Gate Milik Booth Saya ({(vendorGatesData || []).length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGateSubTab('connected_gates')}
                  className={`flex items-center space-x-2 rounded-2xl px-4 py-2 text-xs font-bold transition-all active:scale-95 cursor-pointer ${
                    gateSubTab === 'connected_gates'
                      ? 'bg-gradient-to-r from-red-600 to-rose-600 text-white font-black shadow-md shadow-red-500/20'
                      : 'bg-[#fffdfa] text-[#5a3825] hover:bg-amber-500/10 dark:bg-[#1a0a0d] dark:text-[#decbaa]'
                  }`}
                >
                  <Store className="h-4 w-4" />
                  <span>Gate Terhubung dari Event ({(connectedGatesData || []).length})</span>
                </button>
              </div>

              {/* SUBTAB 1: MY VENDOR GATES */}
              {gateSubTab === 'my_gates' && (
                <div>
                  {isVendorGatesLoading ? (
                    <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                  ) : !vendorGatesData || vendorGatesData.length === 0 ? (
                    <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] space-y-3 shadow-md">
                      <Shield className="mx-auto h-10 w-10 text-[#ebdcc4] dark:text-[#45141b]" />
                      <p className="font-bold text-sm text-[#2c1710] dark:text-[#fff8eb]">
                        Belum ada pintu gate yang didaftarkan untuk booth Anda.
                      </p>
                      <p className="text-[11px] max-w-md mx-auto">
                        Buat gate khusus untuk mengatur antrean booth, validasi barcode tiket pengunjung, atau jalur VIP merchandise.
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowCreateGateModal(true)}
                        className="inline-flex items-center space-x-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-red-700 cursor-pointer"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Daftarkan Gate Booth Pertama</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {vendorGatesData.slice(0, 15).map((gate: any, index: number) => {
                        const accessCode = gate.accessCode || `GATE-VND-0${index + 1}`;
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
                                  #{index + 1}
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
                                <span className="text-neutral-500 dark:text-neutral-400">Staff Scanner:</span>
                                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{staffName}</span>
                              </div>
                              {staffPhone && (
                                <div className="flex items-center justify-between">
                                  <span className="text-neutral-500 dark:text-neutral-400">WhatsApp Staff:</span>
                                  <a
                                    href={`https://wa.me/${staffPhone.replace(/[^0-9]/g, '')}?text=Halo%20${encodeURIComponent(staffName)},%20koordinasi%20Scanner%20Gate%20${encodeURIComponent(gate.name)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1 font-bold text-emerald-600 hover:underline text-[11px]"
                                  >
                                    <Phone className="h-3 w-3" />
                                    <span>{staffPhone}</span>
                                  </a>
                                </div>
                              )}
                              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#ebdcc4]/40 dark:border-[#381015]">
                                <span className="text-neutral-500">Posisi Saat Ini:</span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{currentLocation}</span>
                              </div>
                            </div>

                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedGateForQR({
                                    ...gate,
                                    accessCode,
                                    barcodeToken,
                                    location,
                                    staffName,
                                    staffPhone,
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
                  )}
                </div>
              )}

              {/* SUBTAB 2: CONNECTED EVENT GATES */}
              {gateSubTab === 'connected_gates' && (
                <div>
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
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {connectedGatesData.slice(0, 15).map((gate: any, index: number) => {
                        const accessCode = gate.accessCode || `GATE-EVT-0${index + 1}`;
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
                                  #{index + 1}
                                </div>
                                <div>
                                  <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{gate.name}</h4>
                                  <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa]">
                                    Event: <strong className="text-blue-600 dark:text-blue-400">{eventTitle}</strong>
                                  </p>
                                </div>
                              </div>
                              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-black text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                                EVENT GATE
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
                                <span className="text-neutral-500 dark:text-neutral-400">Staff Scanner:</span>
                                <span className="font-bold text-[#2c1710] dark:text-[#fff8eb]">{staffName}</span>
                              </div>
                              <div className="flex items-center justify-between text-[11px] pt-1 border-t border-[#ebdcc4]/40 dark:border-[#381015]">
                                <span className="text-neutral-500">Posisi Saat Ini:</span>
                                <span className="text-emerald-600 dark:text-emerald-400 font-bold">{currentLocation}</span>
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
                  )}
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

                <div className="flex space-x-2">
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
                  <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {availableEventsData.map(({ event, participation }) => (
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
                          <div>
                            <h4 className="font-black text-sm text-[#2c1710] dark:text-[#fff8eb]">{event.title}</h4>
                            <p className="text-[11px] text-[#7a5c48] dark:text-[#decbaa] mt-0.5">
                              {event.venue?.name || 'Venue Area Event'}
                            </p>
                          </div>

                          <div className="flex items-center space-x-2 text-xs text-[#5a3825] dark:text-[#decbaa]">
                            <Calendar className="h-3.5 w-3.5 text-red-600 shrink-0" />
                            <span>{new Date(event.startAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                          </div>
                        </div>

                        {participation ? (
                          <div className="rounded-2xl bg-[#ebdcc4]/30 p-3 text-center space-y-1 dark:bg-[#250d11]/60">
                            <span className="text-[10px] font-bold text-[#7a5c48] dark:text-[#decbaa]">Status Partisipasi:</span>
                            <div className="font-black text-xs text-amber-800 dark:text-amber-300">
                              {participation.status} ({participation.type})
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setApplyModalEvent({ id: event.id, title: event.title })}
                            className="w-full rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 py-3 text-xs font-black text-white shadow-md hover:from-red-700 hover:to-rose-700 transition active:scale-95 cursor-pointer"
                          >
                            Ajukan Sebagai Vendor →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                /* Sub-view: My Submitted Applications */
                isAppsLoading ? (
                  <div className="h-32 animate-pulse rounded-3xl bg-[#ebdcc4]/40" />
                ) : !applicationsData || applicationsData.length === 0 ? (
                  <div className="glass-card rounded-3xl border border-dashed border-[#ebdcc4] p-10 text-center text-xs text-[#7a5c48] dark:border-[#45141b] dark:text-[#decbaa] shadow-md">
                    Anda belum mengajukan partisipasi ke event manapun.
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {applicationsData.map((app) => (
                      <div
                        key={app.id}
                        className="glass-card rounded-3xl border border-[#ebdcc4] dark:border-[#381015] p-5 sm:p-6 shadow-md space-y-3"
                      >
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

                        {app.notes && (
                          <div className="rounded-2xl bg-[#ebdcc4]/25 p-3 text-xs text-[#5a3825] dark:bg-[#250d11]/50 dark:text-[#decbaa]">
                            <span className="font-bold">Catatan: </span>
                            {app.notes}
                          </div>
                        )}

                        {app.status === 'APPROVED' && app.booth && (
                          <div className="rounded-2xl bg-emerald-50 p-2.5 text-xs font-black text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40">
                            Booth Terpilih: {app.booth.boothName}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          )}

          {/* =========================================================
              TAB 6: UNDANGAN MASUK (PRIORITY 6)
             ========================================================= */}
          {activeTab === 'invitations' && (
            <div className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-black text-[#2c1710] dark:text-[#fff8eb]">Undangan Partisipasi Event</h3>
                  <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                    Organizer event mengundang merchant Anda untuk mengisi booth tenant di arena event mereka.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => refetchInvites()}
                  className="flex items-center space-x-1.5 rounded-2xl border border-[#ebdcc4] bg-[#fffdfa] px-4 py-2.5 text-xs font-bold text-[#5a3825] hover:bg-[#ebdcc4]/30 dark:border-[#45141b] dark:bg-[#1a0a0d] dark:text-[#decbaa] transition active:scale-95 cursor-pointer shadow-xs"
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
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {invitationsData.map((inv) => (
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
                                ? 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
                                : 'bg-amber-500/15 text-amber-800 border-amber-500/20 dark:text-amber-300'
                            }`}
                          >
                            {inv.status}
                          </span>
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
                              respondInviteMutation.mutate({
                                invitationId: inv.id,
                                accept: true,
                              })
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
                              respondInviteMutation.mutate({
                                invitationId: inv.id,
                                accept: false,
                              })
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
                        <div className="rounded-2xl bg-slate-100 p-2.5 text-center text-xs font-bold text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                          Telah Ditolak / Dibatalkan
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/50 dark:bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/50 dark:bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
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

      {/* Modal: Register Vendor Gate */}
      {showCreateGateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/50 dark:bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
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
                <h3 className="text-base font-black text-[#2c1710] dark:text-[#fff8eb]">Registrasi Pintu Gate Booth</h3>
                <p className="text-xs text-[#7a5c48] dark:text-[#decbaa]">
                  Atur pintu gerbang antrean scanner tiket mandiri untuk booth Anda
                </p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Nama Pintu Gate *</label>
              <input
                type="text"
                placeholder="Contoh: Gate 1 - Antrean Booth Minuman"
                value={gateFormName}
                onChange={(e) => setGateFormName(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">Hubungkan ke Event / Booth</label>
              <select
                value={gateFormEventId}
                onChange={(e) => setGateFormEventId(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              >
                <option value="">Gate Mandiri (Seluruh Event / Booth)</option>
                {activeBooths.map((b) => (
                  <option key={b.id} value={b.eventId}>
                    {b.event?.title ? `Event: ${b.event.title} (${b.boothName})` : b.boothName}
                  </option>
                ))}
              </select>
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
              <span>{createGateMutation.isPending ? 'Mendaftarkan Gate...' : 'Registrasi Pintu Gate Booth →'}</span>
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
                Akses Khusus Login Petugas Scanner Pintu Gerbang Booth
              </p>
            </div>

            {/* Visual Barcode Token Box */}
            <div className="p-4 rounded-2xl bg-white dark:bg-black/40 border-2 border-dashed border-amber-500/40 space-y-3">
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
          title="Hapus Pintu Gate Booth?"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/50 dark:bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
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

            {/* Booth Selector & SKU */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Tugaskan ke Booth (Opsional)
                </label>
                <select
                  value={prodFormBoothId}
                  onChange={(e) => setProdFormBoothId(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="">Semua Booth Merchant</option>
                  {activeBooths.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.boothName} ({b.boothLocation || 'Lokasi Booth'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                  Kode SKU (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Auto-generate jika kosong"
                  value={prodFormSku}
                  onChange={(e) => setProdFormSku(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-mono text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                />
              </div>
            </div>

            {/* URL Gambar */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                URL Foto Produk (Opsional)
              </label>
              <input
                type="url"
                placeholder="https://images.unsplash.com/photo-..."
                value={prodFormImageUrl}
                onChange={(e) => setProdFormImageUrl(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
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
                  <span>Menyimpan Produk...</span>
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  <span>Simpan Produk ke Katalog Booth</span>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/50 dark:bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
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
                  Tugaskan ke Booth
                </label>
                <select
                  value={prodFormBoothId}
                  onChange={(e) => setProdFormBoothId(e.target.value)}
                  className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs font-bold text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
                >
                  <option value="">Semua Booth Merchant</option>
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

            {/* URL Gambar */}
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#5a3825] dark:text-[#decbaa]">
                URL Foto Produk
              </label>
              <input
                type="url"
                value={prodFormImageUrl}
                onChange={(e) => setProdFormImageUrl(e.target.value)}
                className="w-full rounded-2xl border border-[#ebdcc4] bg-[#fffdf8] p-3 text-xs text-[#2c1710] focus:border-red-500 focus:ring-2 focus:ring-red-500/20 focus:outline-none dark:border-[#45141b] dark:bg-[#200c10] dark:text-white"
              />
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140709]/50 dark:bg-black/70 p-4 backdrop-blur-sm animate-fadeIn">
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
                  { mode: 'ADD', label: '+ Tambah', desc: 'Restock' },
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
    </div>
  );
};

export default VendorDashboardPage;
