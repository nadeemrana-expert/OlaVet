import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pet, PetWithOwner, CreatePetRequest, UpdatePetRequest, PagedResult } from '../models';

@Injectable({ providedIn: 'root' })
export class PetService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/pets`;

  /**
   * The pets the user is connected to, by name. `search` matches part of the name or breed and, for staff, of the
   * owner's name; both filters cover every page, not just the one returned.
   */
  getAll(
    page = 1,
    pageSize = 10,
    filter: { search?: string; species?: string } = {},
  ): Observable<PagedResult<Pet>> {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (filter.search) params = params.set('search', filter.search);
    if (filter.species) params = params.set('species', filter.species);
    return this.http.get<PagedResult<Pet>>(this.apiUrl, { params });
  }

  getById(id: number): Observable<Pet> {
    return this.http.get<Pet>(`${this.apiUrl}/${id}`);
  }

  getWithOwner(id: number): Observable<PetWithOwner> {
    return this.http.get<PetWithOwner>(`${this.apiUrl}/${id}/with-owner`);
  }

  getByOwner(ownerId: number): Observable<Pet[]> {
    return this.http.get<Pet[]>(`${this.apiUrl}/owner/${ownerId}`);
  }

  getDueForCheckup(daysThreshold = 180): Observable<Pet[]> {
    const params = new HttpParams().set('daysThreshold', daysThreshold);
    return this.http.get<Pet[]>(`${this.apiUrl}/due-for-checkup`, { params });
  }

  create(pet: CreatePetRequest): Observable<Pet> {
    return this.http.post<Pet>(this.apiUrl, pet);
  }

  update(id: number, pet: UpdatePetRequest): Observable<Pet> {
    return this.http.put<Pet>(`${this.apiUrl}/${id}`, pet);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
