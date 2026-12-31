import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ALL_ERRORS, HANDLED_ERRORS } from '../interceptors/error.interceptor';
import { queryParams } from './query-params';
import {
  InventoryItem,
  MedicineOption,
  SaveStoreRequest,
  Store,
  StoreWithInventory,
  UpdateInventoryRequest,
  MedicineOrder,
  CreateOrderRequest,
  PagedResult,
} from '../models';
import {
  MedicineOrderSummary,
  OrderQuery,
  Review,
  SaveReviewRequest,
  UpdateOrderStatusRequest,
} from '../models';

@Injectable({ providedIn: 'root' })
export class StoreService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/stores`;
  private readonly ordersUrl = `${environment.apiUrl}/orders`;

  // ── Stores ───────────────────────────────────

  getAll(page = 1, pageSize = 10): Observable<PagedResult<Store>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<Store>>(this.apiUrl, { params });
  }

  getById(id: number): Observable<Store> {
    return this.http.get<Store>(`${this.apiUrl}/${id}`);
  }

  /** Adds one, or with an id changes it (admins only). A number that is taken (409) is said at the field. */
  save(id: number | null, request: SaveStoreRequest): Observable<Store> {
    const context = new HttpContext().set(HANDLED_ERRORS, [409]);
    return id === null
      ? this.http.post<Store>(this.apiUrl, request, { context })
      : this.http.put<Store>(`${this.apiUrl}/${id}`, request, { context });
  }

  /** Closes or reopens it (admins only). */
  setActive(id: number, isActive: boolean): Observable<Store> {
    return this.http.patch<Store>(`${this.apiUrl}/${id}`, { isActive });
  }

  getWithInventory(id: number): Observable<StoreWithInventory> {
    return this.http.get<StoreWithInventory>(`${this.apiUrl}/${id}/inventory`);
  }

  /** Catalogue medicines the store doesn't stock yet (its manager or an admin). */
  getMedicinesToAdd(id: number, search = ''): Observable<MedicineOption[]> {
    const params = search ? new HttpParams().set('search', search) : undefined;
    return this.http.get<MedicineOption[]>(`${this.apiUrl}/${id}/medicines-to-add`, { params });
  }

  /** Sets the stock and price of one medicine, adding it if it's new to the store. */
  updateInventory(
    id: number,
    medicineId: number,
    request: UpdateInventoryRequest,
  ): Observable<InventoryItem> {
    // The editor says why beside the row.
    const context = new HttpContext().set(HANDLED_ERRORS, ALL_ERRORS);
    return this.http.put<InventoryItem>(`${this.apiUrl}/${id}/inventory/${medicineId}`, request, {
      context,
    });
  }

  getWithRatings(): Observable<Store[]> {
    return this.http.get<Store[]>(`${this.apiUrl}/with-ratings`);
  }

  getTopRated(count = 10): Observable<Store[]> {
    const params = new HttpParams().set('count', count);
    return this.http.get<Store[]>(`${this.apiUrl}/top-rated`, { params });
  }

  search(term: string): Observable<Store[]> {
    const params = new HttpParams().set('term', term);
    return this.http.get<Store[]>(`${this.apiUrl}/search`, { params });
  }

  getReviews(id: number): Observable<Review[]> {
    return this.http.get<Review[]>(`${this.apiUrl}/${id}/reviews`);
  }

  // ── Orders ───────────────────────────────────

  getOrders(query: OrderQuery = {}): Observable<PagedResult<MedicineOrderSummary>> {
    return this.http.get<PagedResult<MedicineOrderSummary>>(this.ordersUrl, {
      params: queryParams(query),
    });
  }

  getOrderById(id: number): Observable<MedicineOrder> {
    return this.http.get<MedicineOrder>(`${this.ordersUrl}/${id}`);
  }

  /** Turned down when something has sold out meanwhile, or costs more than the wallet has: the shop says which. */
  createOrder(request: CreateOrderRequest): Observable<MedicineOrder> {
    const context = new HttpContext().set(HANDLED_ERRORS, [400, 409]);
    return this.http.post<MedicineOrder>(this.ordersUrl, request, { context });
  }

  changeOrderStatus(id: number, request: UpdateOrderStatusRequest): Observable<MedicineOrder> {
    return this.http.patch<MedicineOrder>(`${this.ordersUrl}/${id}/status`, request);
  }

  /** The owner's review of a delivered order: creates it, or replaces it when there is one. */
  saveOrderReview(id: number, request: SaveReviewRequest, exists: boolean): Observable<Review> {
    const url = `${this.ordersUrl}/${id}/review`;
    return exists ? this.http.put<Review>(url, request) : this.http.post<Review>(url, request);
  }

  deleteOrderReview(id: number): Observable<void> {
    return this.http.delete<void>(`${this.ordersUrl}/${id}/review`);
  }
}
