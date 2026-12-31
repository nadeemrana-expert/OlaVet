import { OrderStatus, PaymentInfo } from './appointment.model';
import { Review } from './review.model';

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
  /** False: closed for good or for a while. It takes no new orders. */
  isActive: boolean;
  averageRating: number;
  reviewCount: number;
  /** For admins, of one pharmacy: orders still to be delivered. */
  openOrders?: number | null;
}

/** POST /stores, PUT /stores/{id} (admins only). */
export interface SaveStoreRequest {
  storeName: string;
  storeAddress: string;
  contactNumber: string;
  /** "HH:mm", local time; one that closes after midnight closes "earlier" than it opens. */
  openingTime: string;
  closingTime: string;
}

export interface StoreWithInventory extends Store {
  inventory: InventoryItem[];
}

export interface InventoryItem {
  inventoryId: number;
  medicineId: number;
  medicineName: string;
  mg?: number;
  /** What an owner pays per unit at this store. */
  price: number;
  /** The catalogue price, which applies unless the store set its own. */
  listPrice: number;
  quantity: number;
  requiresPrescription: boolean;
  lastRestocked?: string;
}

/** PUT /stores/{id}/inventory/{medicineId} (its manager or an admin). */
export interface UpdateInventoryRequest {
  quantity: number;
  /** The quantity shown when editing began (null when adding): the API answers 409 if orders changed it since. */
  expectedQuantity: number | null;
  /** The store's own price; null sells at the catalogue price. */
  price: number | null;
}

/** A catalogue medicine a store could start stocking. */
export interface MedicineOption {
  medicineId: number;
  medicineName: string;
  mg?: number | null;
  manufacturer?: string | null;
  listPrice: number;
  requiresPrescription: boolean;
}

/** GET /orders: which ones to list. */
export interface OrderQuery {
  page?: number;
  pageSize?: number;
  /** True: still to be delivered, the longest waiting first. False: delivered or cancelled, newest first. */
  open?: boolean;
  status?: OrderStatus;
  /** An order number ("#12"), or part of the owner's, pharmacy's or a medicine's name. */
  search?: string;
}

/** An order as listed. */
export interface MedicineOrderSummary {
  medicineOrderId: number;
  orderDateTime: string;
  totalAmount: number;
  status: OrderStatus;
  deliveryAddress?: string;
  deliveredDate?: string;
  store?: { storeId: number; storeName: string };
  owner?: { petOwnerId: number; ownerName: string };
  items: OrderItem[];
}

/** An order with what was paid and the owner's review. */
export interface MedicineOrder extends MedicineOrderSummary {
  /** Paid from the wallet when ordered; absent for orders from before payments existed. */
  payment?: PaymentInfo | null;
  /** The owner's review, once delivered and reviewed. */
  review?: Review | null;
}

/**
 * PATCH /orders/{id}/status. The store (or an admin) moves an order Pending → Confirmed → Dispatched →
 * Delivered, or cancels it before dispatch; the owner may cancel only while it is Pending.
 */
export interface UpdateOrderStatusRequest {
  status: OrderStatus;
}

export interface OrderItem {
  orderDetailId: number;
  medicineId: number;
  medicineName: string;
  mg?: number | null;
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
  /** What the page showed. The API answers 409 when it costs something else by now. */
  expectedTotal: number;
}

export interface CreateOrderItem {
  medicineId: number;
  quantity: number;
}
