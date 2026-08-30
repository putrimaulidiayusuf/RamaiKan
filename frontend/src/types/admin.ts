// Super Admin domain interfaces matching backend models

export interface SystemHealth {
  status: string;
  database: string;
  tenants: number;
  users: number;
  events: number;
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
  name: string;
  status?: string;
  createdAt: string;
}

export interface SubscriptionAdmin {
  id: string;
  tenantId: string;
  plan: string;
  status: string;
  startsAt?: string;
  expiresAt?: string;
  createdAt: string;
}

export interface AuditLogAdmin {
  id: string;
  tenantId?: string;
  userId?: string;
  action: string;
  resource?: string;
  ipAddress?: string;
  createdAt: string;
}
