import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ALL_ERRORS, HANDLED_ERRORS } from '../interceptors/error.interceptor';
import {
  Lab,
  LabTestOption,
  LabTestSetting,
  SaveLabRequest,
  UpdateLabTestSettingRequest,
} from '../models';
import { Review, RatingDistribution, PagedResult } from '../models';

@Injectable({ providedIn: 'root' })
export class LabService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/labs`;

  getAll(page = 1, pageSize = 10): Observable<PagedResult<Lab>> {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.http.get<PagedResult<Lab>>(this.apiUrl, { params });
  }

  getById(id: number): Observable<Lab> {
    return this.http.get<Lab>(`${this.apiUrl}/${id}`);
  }

  /** Adds one, or with an id changes it (admins only). A number that is taken (409) is said at the field. */
  save(id: number | null, request: SaveLabRequest): Observable<Lab> {
    const context = new HttpContext().set(HANDLED_ERRORS, [409]);
    return id === null
      ? this.http.post<Lab>(this.apiUrl, request, { context })
      : this.http.put<Lab>(`${this.apiUrl}/${id}`, request, { context });
  }

  /** Closes or reopens it (admins only). */
  setActive(id: number, isActive: boolean): Observable<Lab> {
    return this.http.patch<Lab>(`${this.apiUrl}/${id}`, { isActive });
  }

  /** The test catalogue: at list prices, or at a lab's prices (its discount applied). */
  getTests(labId?: number): Observable<LabTestOption[]> {
    return this.http.get<LabTestOption[]>(
      labId ? `${this.apiUrl}/${labId}/tests` : `${this.apiUrl}/tests`,
    );
  }

  /** The whole catalogue with what the lab offers and charges (its technicians or an admin). */
  getTestSettings(id: number): Observable<LabTestSetting[]> {
    return this.http.get<LabTestSetting[]>(`${this.apiUrl}/${id}/test-settings`);
  }

  updateTestSetting(
    id: number,
    testId: number,
    request: UpdateLabTestSettingRequest,
  ): Observable<LabTestSetting> {
    // The editor says why beside the row.
    const context = new HttpContext().set(HANDLED_ERRORS, ALL_ERRORS);
    return this.http.put<LabTestSetting>(`${this.apiUrl}/${id}/test-settings/${testId}`, request, {
      context,
    });
  }

  getWithRatings(): Observable<Lab[]> {
    return this.http.get<Lab[]>(`${this.apiUrl}/with-ratings`);
  }

  getTopRated(count = 10): Observable<Lab[]> {
    const params = new HttpParams().set('count', count);
    return this.http.get<Lab[]>(`${this.apiUrl}/top-rated`, { params });
  }

  search(term: string): Observable<Lab[]> {
    const params = new HttpParams().set('term', term);
    return this.http.get<Lab[]>(`${this.apiUrl}/search`, { params });
  }

  getBySpecialization(specialization: string): Observable<Lab[]> {
    return this.http.get<Lab[]>(`${this.apiUrl}/specialization/${specialization}`);
  }

  getReviews(id: number): Observable<Review[]> {
    return this.http.get<Review[]>(`${this.apiUrl}/${id}/reviews`);
  }

  getRatingDistribution(id: number): Observable<RatingDistribution> {
    return this.http.get<RatingDistribution>(`${this.apiUrl}/${id}/rating-distribution`);
  }
}
