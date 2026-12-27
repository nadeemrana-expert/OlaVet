// =============================================
// Store and order models — mirror OlaVet.Application.DTOs.Store / .Order
// =============================================

export interface Store {
  storeId: number;
  storeName: string;
  storeAddress?: string;
  contactNumber: string;
  since?: string;
  /** "HH:mm", local time */
  openingTime?: string;
  closingTime?: string;
  isActive: boolean;
  averageRating: number;
  reviewCount: number;
}

export interface StoreWithInventory extends Store {
  inventory: InventoryItem[];
}

export interface InventoryItem {
  inventoryId: number;
  medicineId: number;
  medicineName: string;
  mg?: number;
  price: number;
  quantity: number;
  requiresPrescription: boolean;
  lastRestocked?: string;
}

/** An order as listed (no lines). */
export interface MedicineOrderSummary {
  medicineOrderId: number;
  orderDateTime: string;
  totalAmount: number;
  status: string;
  deliveryAddress?: string;
  deliveredDate?: string;
  store?: { storeId: number; storeName: string };
  owner?: { petOwnerId: number; ownerName: string };
}

/** An order with its lines. */
export interface MedicineOrder extends MedicineOrderSummary {
  items: OrderItem[];
}

export interface OrderItem {
  orderDetailId: number;
  medicineId: number;
  medicineName: string;
  quantity: number;
  /** The price when the order was placed. */
  unitPrice: number;
  subtotal: number;
}

export interface CreateOrderRequest {
  petOwnerId: number;
  storeId: number;
  items: CreateOrderItem[];
  /** Defaults to the owner's home address. */
  deliveryAddress?: string;
}

export interface CreateOrderItem {
  medicineId: number;
  quantity: number;
}
