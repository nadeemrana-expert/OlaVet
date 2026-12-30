import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Observable, forkJoin, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { HANDLED_ERRORS } from '../interceptors/error.interceptor';
import { fileForm, saveDownload } from './file-download';
import { queryParams } from './query-params';
import {
  AppointmentQuery,
  VetAppointment,
  LabAppointment,
  LabAppointmentSummary,
  CreateVetAppointmentRequest,
  CreateLabAppointmentRequest,
  TimeSlot,
  PagedResult,
  UpdateAppointmentStatusRequest,
  RecordLabResultRequest,
  Review,
  SaveReviewRequest,
} from '../models';

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/appointments`;

  // ── Vet Appointments ─────────────────────────

  getVetAppointments(query: AppointmentQuery = {}): Observable<PagedResult<VetAppointment>> {
    return this.http.get<PagedResult<VetAppointment>>(`${this.apiUrl}/vet`, {
      params: queryParams(query),
    });
  }

  getVetAppointment(id: number): Observable<VetAppointment> {
    return this.http.get<VetAppointment>(`${this.apiUrl}/vet/${id}`);
  }

  getVetAppointmentsByOwner(ownerId: number): Observable<VetAppointment[]> {
    return this.http.get<VetAppointment[]>(`${this.apiUrl}/vet/owner/${ownerId}`);
  }

  /** An owner's visits still to come, to a vet and to a lab alike, the soonest first. */
  getOwnUpcoming(): Observable<(VetAppointment | LabAppointmentSummary)[]> {
    const query: AppointmentQuery = { when: 'upcoming', pageSize: 100 };
    return forkJoin([this.getVetAppointments(query), this.getLabAppointments(query)]).pipe(
      map(([vet, lab]) =>
        [...vet.items, ...lab.items].sort((a, b) =>
          a.appointmentDateTime.localeCompare(b.appointmentDateTime),
        ),
      ),
    );
  }

  /** @param date the clinic's local date, yyyy-MM-dd */
  getVetSchedule(vetId: number, date: string): Observable<VetAppointment[]> {
    const params = new HttpParams().set('vetId', vetId).set('date', date);
    return this.http.get<VetAppointment[]>(`${this.apiUrl}/vet/schedule`, { params });
  }

  getUpcomingVetAppointments(days = 7): Observable<VetAppointment[]> {
    const params = new HttpParams().set('days', days);
    return this.http.get<VetAppointment[]>(`${this.apiUrl}/vet/upcoming`, { params });
  }

  getPetHistory(petId: number): Observable<VetAppointment[]> {
    return this.http.get<VetAppointment[]>(`${this.apiUrl}/vet/pet/${petId}/history`);
  }

  /** @param date the clinic's local date, yyyy-MM-dd */
  getAvailableSlots(vetId: number, date: string): Observable<TimeSlot[]> {
    const params = new HttpParams().set('vetId', vetId).set('date', date);
    return this.http.get<TimeSlot[]>(`${this.apiUrl}/vet/available-slots`, { params });
  }

  /** 409 when someone else has just taken the time: the booking page says so beside the times. */
  createVetAppointment(request: CreateVetAppointmentRequest): Observable<VetAppointment> {
    const context = new HttpContext().set(HANDLED_ERRORS, [409]);
    return this.http.post<VetAppointment>(`${this.apiUrl}/vet`, request, { context });
  }

  changeVetAppointmentStatus(
    id: number,
    request: UpdateAppointmentStatusRequest,
  ): Observable<VetAppointment> {
    return this.http.patch<VetAppointment>(`${this.apiUrl}/vet/${id}/status`, request);
  }

  // ── Lab Appointments ─────────────────────────

  getLabAppointments(
    query: Omit<AppointmentQuery, 'vetId'> = {},
  ): Observable<PagedResult<LabAppointmentSummary>> {
    return this.http.get<PagedResult<LabAppointmentSummary>>(`${this.apiUrl}/lab`, {
      params: queryParams(query),
    });
  }

  getLabAppointment(id: number): Observable<LabAppointment> {
    return this.http.get<LabAppointment>(`${this.apiUrl}/lab/${id}`);
  }

  getLabAppointmentsByOwner(ownerId: number): Observable<LabAppointmentSummary[]> {
    return this.http.get<LabAppointmentSummary[]>(`${this.apiUrl}/lab/owner/${ownerId}`);
  }

  getUpcomingLabAppointments(days = 7): Observable<LabAppointmentSummary[]> {
    const params = new HttpParams().set('days', days);
    return this.http.get<LabAppointmentSummary[]>(`${this.apiUrl}/lab/upcoming`, { params });
  }

  createLabAppointment(request: CreateLabAppointmentRequest): Observable<LabAppointment> {
    return this.http.post<LabAppointment>(`${this.apiUrl}/lab`, request);
  }

  changeLabAppointmentStatus(
    id: number,
    request: UpdateAppointmentStatusRequest,
  ): Observable<LabAppointment> {
    return this.http.patch<LabAppointment>(`${this.apiUrl}/lab/${id}/status`, request);
  }

  recordLabResult(
    id: number,
    labAppointmentTestId: number,
    request: RecordLabResultRequest,
  ): Observable<LabAppointment> {
    return this.http.put<LabAppointment>(
      `${this.apiUrl}/lab/${id}/tests/${labAppointmentTestId}/result`,
      request,
    );
  }

  /** The lab uploads a test's report (PDF or image), replacing any earlier one. */
  uploadLabResultFile(
    id: number,
    labAppointmentTestId: number,
    file: File,
  ): Observable<LabAppointment> {
    return this.http.put<LabAppointment>(
      `${this.apiUrl}/lab/${id}/tests/${labAppointmentTestId}/result-file`,
      fileForm(file),
    );
  }

  downloadLabResultFile(id: number, labAppointmentTestId: number): Observable<void> {
    return this.http
      .get(`${this.apiUrl}/lab/${id}/tests/${labAppointmentTestId}/result-file`, {
        observe: 'response',
        responseType: 'blob',
      })
      .pipe(map((response) => saveDownload(response, `lab-result-${labAppointmentTestId}`)));
  }

  // ── Reviews (the owner, once the appointment is completed) ─────────

  /** Creates the review, or replaces it when the appointment already has one. */
  saveReview(
    kind: 'vet' | 'lab',
    id: number,
    request: SaveReviewRequest,
    exists: boolean,
  ): Observable<Review> {
    const url = `${this.apiUrl}/${kind}/${id}/review`;
    return exists ? this.http.put<Review>(url, request) : this.http.post<Review>(url, request);
  }

  deleteReview(kind: 'vet' | 'lab', id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${kind}/${id}/review`);
  }
}
