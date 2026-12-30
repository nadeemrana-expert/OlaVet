import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { DashboardStats, AppointmentStats, PaymentStats } from '../models';
import { Review } from '../models';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/dashboard`;

  getStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${this.apiUrl}/stats`);
  }

  getPaymentStats(startDate?: string, endDate?: string): Observable<PaymentStats> {
    let params = new HttpParams();
    if (startDate) params = params.set('startDate', startDate);
    if (endDate) params = params.set('endDate', endDate);
    return this.http.get<PaymentStats>(`${this.apiUrl}/payments`, { params });
  }

  getRecentReviews(count = 10): Observable<Review[]> {
    const params = new HttpParams().set('count', count);
    return this.http.get<Review[]>(`${this.apiUrl}/recent-reviews`, { params });
  }

  getAppointmentStats(): Observable<AppointmentStats> {
    return this.http.get<AppointmentStats>(`${this.apiUrl}/appointments`);
  }
}
