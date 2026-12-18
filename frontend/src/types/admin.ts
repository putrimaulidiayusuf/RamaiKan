// Super Admin domain interfaces matching backend models

export interface SystemHealth {
  status: string;
  api: string;
  database: string;
  storage: string;
  tenants: number;
  users: number;
  events: number;
  venues?: number;
  tickets?: number;
  orders?: number;
  posOrders?: number;
  payoutsPending?: number;
  dbLatencyMs?: number;
  dbOpenConns?: number;
  dbInUseConns?: number;
  dbIdleConns?: number;
  dbMaxOpenConns?: number;
  uploadsFiles?: number;
  uploadsSizeKB?: number;
  goVersion?: string;
  goroutines?: number;
  memoryAllocMB?: number;
  uptime: string;
  uptimeDuration?: string;
  checkedAt?: string;
}

export interface PlatformOverviewStats {
  totalVisitors: number;
  totalUsers?: number;
  totalOrganizers: number;
  activeOrganizers?: number;
  totalVendors: number;
  activeVendors?: number;
  totalVenues: number;
  activeVenues?: number;
  totalEvents: number;
  activeEvents: number;
  pendingEventReviews: number;
  pendingPromotionRequests: number;
  totalSubscriptions?: number;
  activeSubscriptions: number;
  expiredSubscriptions: number;
  expiringSoonSubscriptions: number;
  totalOrganizerSubscriptions: number;
  totalVendorSubscriptions: number;
}

export interface TenantAdmin {
  id: string;
  name: string;
  subdomain?: string;
  plan?: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OrganizerAdmin {
  id: string;
  tenantId?: string;
  userId?: string;
  companyName: string;
  idCard?: string;
  address?: string;
  phone?: string;
  description?: string;
  logoUrl?: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    status: string;
  };
  subscription?: SubscriptionAdmin;
}

export interface VendorAdmin {
  id: string;
  tenantId?: string;
  organizerId?: string;
  ownerId?: string;
  name: string;
  type: string;
  idCard?: string;
  location?: string;
  phone?: string;
  email?: string;
  bankAccount?: string;
  status: string;
  createdAt: string;
  updatedAt?: string;
  owner?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    status: string;
  };
  subscription?: SubscriptionAdmin;
}

export interface VenueAdmin {
  id: string;
  tenantId?: string;
  organizerId?: string;
  name: string;
  address: string;
  city: string;
  capacity: number;
  rentalStartDate?: string;
  rentalEndDate?: string;
  openingTime?: string;
  closingTime?: string;
  latitude?: number;
  longitude?: number;
  status: string;
  createdAt: string;
  updatedAt?: string;
  organizer?: {
    id: string;
    companyName: string;
    user?: {
      name: string;
      email: string;
    };
  };
}

export interface CreateVenueAdminPayload {
  organizerId?: string;
  name: string;
  address: string;
  city: string;
  capacity: number;
  rentalStartDate?: string;
  rentalEndDate?: string;
  openingTime?: string;
  closingTime?: string;
  latitude?: number;
  longitude?: number;
  status?: string;
}

export interface UpdateVenueAdminPayload {
  organizerId?: string;
  name?: string;
  address?: string;
  city?: string;
  capacity?: number;
  rentalStartDate?: string;
  rentalEndDate?: string;
  openingTime?: string;
  closingTime?: string;
  latitude?: number;
  longitude?: number;
  status?: string;
}

export interface SubscriptionAdmin {
  id: string;
  tenantId?: string;
  userId?: string;
  accountType: 'ORGANIZER' | 'VENDOR';
  plan: string;
  barcodeType?: 'STATIC' | 'DYNAMIC' | 'ALL';
  allowCustomCategories?: boolean;
  allowedCategories?: string;
  status: string;
  startDate?: string;
  endDate?: string;
  contractDuration?: string;
  contractFile?: string;
  createdAt: string;
  updatedAt?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
    status: string;
  };
  tenant?: {
    id: string;
    name: string;
    subdomain: string;
  };
}

export interface AuditLogAdmin {
  id: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  description?: string;
  createdAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
  };
}

export interface CreateOrganizerPayload {
  name: string;
  companyName: string;
  idCard: string;
  location: string;
  email: string;
  phone: string;
  password: string;
  subscriptionPlan: string;
  subscriptionDuration: string;
  barcodeType?: string;
  startDate?: string;
  endDate?: string;
  contractFile?: string;
}

export interface CreateVendorPayload {
  name: string;
  ownerName: string;
  type: string;
  idCard: string;
  location: string;
  email: string;
  phone: string;
  password: string;
  subscriptionPlan: string;
  subscriptionDuration: string;
  startDate?: string;
  endDate?: string;
  contractFile?: string;
}

export interface UpdateSubscriptionPayload {
  startDate?: string;
  endDate?: string;
  contractDuration?: string;
  contractFile?: string;
  plan?: string;
  barcodeType?: string;
  status?: string;
}

export interface UserAdmin {
  id: string;
  tenantId?: string;
  name: string;
  email: string;
  phone?: string;
  role: 'VISITOR' | 'ORGANIZER' | 'GATE_STAFF' | 'VENDOR' | 'SUPER_ADMIN';
  provider: string;
  status: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  accessCode?: string;
  deletedAt?: string;
  avatarUrl?: string;
  subscription?: SubscriptionAdmin;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: 'VISITOR' | 'ORGANIZER' | 'VENDOR';
  status?: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  accessCode?: string;
  subscriptionPlan?: string;
  subscriptionDuration?: string;
  barcodeType?: string;
  allowedCategories?: string[];
  startDate?: string;
  endDate?: string;
  contractFile?: string;
}

export interface UpdateUserPayload {
  name?: string;
  email?: string;
  phone?: string;
  password?: string;
  role?: 'VISITOR' | 'ORGANIZER' | 'VENDOR';
  status?: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  accessCode?: string;
  subscriptionPlan?: string;
  subscriptionDuration?: string;
  barcodeType?: string;
  allowedCategories?: string[];
  startDate?: string;
  endDate?: string;
  contractFile?: string;
}

export interface AccessCodeUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'VISITOR' | 'ORGANIZER' | 'VENDOR';
  status: string;
  avatarUrl?: string;
  accessCode?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminWallet {
  walletId?: string;
  adminUserId?: string;
  balance: number;
  totalRevenue: number;
  organizerRevenue?: number;
  organizerFeeRevenue: number;
  vendorRevenue?: number;
  vendorFeeRevenue: number;
  updatedAt?: string;
}

export interface AdminRevenueRecord {
  id: string;
  transactionId?: string;
  accountName?: string;
  accountEmail?: string;
  category?: string;
  sourceType: string;
  source?: string;
  amount: number;
  grossAmount?: number;
  description: string;
  referenceId: string;
  status?: string;
  createdAt: string;
}

