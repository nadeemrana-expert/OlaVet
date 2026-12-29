import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CatalogueLabTest,
  CatalogueMedicine,
  MedicineType,
  PagedResult,
  SaveLabTestRequest,
  SaveMedicineRequest,
} from '../models';

export interface CatalogueQuery {
  page: number;
  pageSize: number;
  search: string;
  includeRetired: boolean;
}

/** The medicines and lab tests every pharmacy and lab chooses from (admins only). */
@Injectable({ providedIn: 'root' })
export class CatalogueService {
  private readonly http = inject(HttpClient);
  private readonly medicinesUrl = `${environment.apiUrl}/catalogue/medicines`;
  private readonly labTestsUrl = `${environment.apiUrl}/catalogue/lab-tests`;

  getMedicines(query: CatalogueQuery): Observable<PagedResult<CatalogueMedicine>> {
    return this.http.get<PagedResult<CatalogueMedicine>>(this.medicinesUrl, {
      params: params(query),
    });
  }

  getMedicine(id: number): Observable<CatalogueMedicine> {
    return this.http.get<CatalogueMedicine>(`${this.medicinesUrl}/${id}`);
  }

  getMedicineTypes(): Observable<MedicineType[]> {
    return this.http.get<MedicineType[]>(`${environment.apiUrl}/catalogue/medicine-types`);
  }

  /** Adds a medicine, or replaces the one with this id. */
  saveMedicine(id: number | null, request: SaveMedicineRequest): Observable<CatalogueMedicine> {
    return id === null
      ? this.http.post<CatalogueMedicine>(this.medicinesUrl, request)
      : this.http.put<CatalogueMedicine>(`${this.medicinesUrl}/${id}`, request);
  }

  getLabTests(query: CatalogueQuery): Observable<PagedResult<CatalogueLabTest>> {
    return this.http.get<PagedResult<CatalogueLabTest>>(this.labTestsUrl, {
      params: params(query),
    });
  }

  getLabTest(id: number): Observable<CatalogueLabTest> {
    return this.http.get<CatalogueLabTest>(`${this.labTestsUrl}/${id}`);
  }

  /** Adds a lab test, or replaces the one with this id. */
  saveLabTest(id: number | null, request: SaveLabTestRequest): Observable<CatalogueLabTest> {
    return id === null
      ? this.http.post<CatalogueLabTest>(this.labTestsUrl, request)
      : this.http.put<CatalogueLabTest>(`${this.labTestsUrl}/${id}`, request);
  }
}

function params({ page, pageSize, search, includeRetired }: CatalogueQuery): HttpParams {
  let result = new HttpParams().set('page', page).set('pageSize', pageSize);
  if (search) result = result.set('search', search);
  if (includeRetired) result = result.set('includeRetired', true);
  return result;
}
