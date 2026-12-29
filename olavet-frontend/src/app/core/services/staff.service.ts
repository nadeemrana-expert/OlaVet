import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateStaffAccountRequest, StaffAccount } from '../models';

/** Staff accounts (admins only). */
@Injectable({ providedIn: 'root' })
export class StaffService {
  private readonly http = inject(HttpClient);

  getAll(): Observable<StaffAccount[]> {
    return this.http.get<StaffAccount[]>(`${environment.apiUrl}/staff`);
  }

  create(request: CreateStaffAccountRequest): Observable<unknown> {
    return this.http.post(`${environment.apiUrl}/auth/create-staff-account`, request);
  }

  /** Deactivating also ends the person's sessions. */
  setActive(userId: number, isActive: boolean): Observable<StaffAccount> {
    return this.http.patch<StaffAccount>(`${environment.apiUrl}/staff/${userId}`, { isActive });
  }
}
