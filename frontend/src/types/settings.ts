// User Settings & Profile Types

export interface UserSettings {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  status: string;
  avatarUrl?: string;
  createdAt: string;
  organizer?: {
    id: string;
    companyName: string;
    description?: string;
    phone?: string;
    address?: string;
    logoUrl?: string;
    status: string;
  };
  vendor?: {
    id: string;
    name: string;
    location?: string;
    phone?: string;
    email?: string;
    type: string;
    bankAccount?: string;
    status: string;
  };
}

export interface UpdateSettingsPayload {
  name?: string;
  email?: string;
  phone?: string;
  avatarUrl?: string;
  companyName?: string;
  companyDescription?: string;
  companyPhone?: string;
  companyAddress?: string;
  companyLogoUrl?: string;
  storeName?: string;
  storeLocation?: string;
  storePhone?: string;
  storeEmail?: string;
  storeType?: string;
  storeBankAccount?: string;
}

export interface ChangePasswordPayload {
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
  accessCode?: string;
}
