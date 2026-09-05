// Product & Stock Inventory Types

export type ProductCategory = 'FOOD' | 'BEVERAGE' | 'SNACK' | 'MERCHANDISE' | 'OTHER';
export type ProductStatus = 'ACTIVE' | 'INACTIVE' | 'OUT_OF_STOCK';

export interface Product {
  id: string;
  vendorId: string;
  boothId?: string;
  masterProductId?: string;
  name: string;
  sku?: string;
  category: ProductCategory | string;
  description?: string;
  price: number;
  costPrice?: number;
  stock: number;
  minStockAlert: number;
  imageUrl?: string;
  status: ProductStatus | string;
  createdAt: string;
  updatedAt: string;
  booth?: {
    id: string;
    boothName: string;
  };
}

export interface CreateProductPayload {
  boothId?: string;
  name: string;
  sku?: string;
  category?: string;
  description?: string;
  price: number;
  costPrice?: number;
  stock: number;
  minStockAlert?: number;
  imageUrl?: string;
}

export interface UpdateProductPayload {
  boothId?: string;
  name?: string;
  sku?: string;
  category?: string;
  description?: string;
  price?: number;
  costPrice?: number;
  stock?: number;
  minStockAlert?: number;
  imageUrl?: string;
  status?: string;
}

export interface AdjustStockPayload {
  adjustment?: number;
  newStock?: number;
  reason?: string;
}

export interface AssignProductToBoothPayload {
  masterProductId: string;
  stock: number;
  price?: number;
}
