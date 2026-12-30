import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PetOwner,
  CreatePetOwnerRequest,
  UpdatePetOwnerRequest,
  AddFundsRequest,
  WalletBalance,
  PagedResult,
  WalletTransaction,
} from '../models';

@Injectable({ providedIn: 'root' })
export class PetOwnerService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/petowners`;

  getAll(page = 1, pageSize = 10): Observable<PagedResult<PetOwner>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<PetOwner>>(this.apiUrl, { params });
  }

  getById(id: number): Observable<PetOwner> {
    return this.http.get<PetOwner>(`${this.apiUrl}/${id}`);
  }

  search(term: string): Observable<PetOwner[]> {
    const params = new HttpParams().set('term', term);
    return this.http.get<PetOwner[]>(`${this.apiUrl}/search`, { params });
  }

  create(owner: CreatePetOwnerRequest): Observable<PetOwner> {
    return this.http.post<PetOwner>(this.apiUrl, owner);
  }

  update(id: number, owner: UpdatePetOwnerRequest): Observable<PetOwner> {
    return this.http.put<PetOwner>(`${this.apiUrl}/${id}`, owner);
  }

  addFunds(id: number, request: AddFundsRequest): Observable<WalletBalance> {
    return this.http.post<WalletBalance>(`${this.apiUrl}/${id}/add-funds`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  /** The wallet ledger, newest first (the owner or an admin). */
  getWalletTransactions(
    id: number,
    page = 1,
    pageSize = 20,
  ): Observable<PagedResult<WalletTransaction>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<WalletTransaction>>(
      `${this.apiUrl}/${id}/wallet-transactions`,
      { params },
    );
  }
}
