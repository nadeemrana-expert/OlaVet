import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CreateMedicalRecordRequest, MedicalRecord, UpdateMedicalRecordRequest } from '../models';
import { fileForm, saveDownload } from './file-download';
import { HANDLED_ERRORS } from '../interceptors/error.interceptor';

@Injectable({ providedIn: 'root' })
export class MedicalRecordService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/medical-records`;

  /**
   * A pet's records, newest first. 404 unless you are its owner, an admin, or a vet who has seen it; that is
   * an expected answer the caller explains, so it doesn't raise an error toast.
   */
  getByPet(petId: number): Observable<MedicalRecord[]> {
    return this.http.get<MedicalRecord[]>(`${this.apiUrl}/pet/${petId}`, {
      context: new HttpContext().set(HANDLED_ERRORS, [404]),
    });
  }

  create(request: CreateMedicalRecordRequest): Observable<MedicalRecord> {
    return this.http.post<MedicalRecord>(this.apiUrl, request);
  }

  update(id: number, request: UpdateMedicalRecordRequest): Observable<MedicalRecord> {
    return this.http.put<MedicalRecord>(`${this.apiUrl}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  /** Attaches a file, replacing any earlier one. */
  uploadAttachment(id: number, file: File): Observable<MedicalRecord> {
    return this.http.put<MedicalRecord>(`${this.apiUrl}/${id}/attachment`, fileForm(file));
  }

  downloadAttachment(id: number): Observable<void> {
    return this.http
      .get(`${this.apiUrl}/${id}/attachment`, { observe: 'response', responseType: 'blob' })
      .pipe(map((response) => saveDownload(response, `record-${id}`)));
  }

  deleteAttachment(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}/attachment`);
  }
}
