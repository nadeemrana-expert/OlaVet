import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, of, switchMap } from 'rxjs';
import { PetService } from '../../../core/services/pet.service';
import { MedicalRecordService } from '../../../core/services/medical-record.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import {
  ACCEPTED_FILE_TYPES,
  CreateMedicalRecordRequest,
  MEDICAL_RECORD_TYPES,
  MedicalRecord,
  MedicalRecordType,
} from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

interface RecordDraft {
  recordType: MedicalRecordType;
  /** yyyy-MM-dd from the date input; empty means now. */
  recordDate: string;
  diagnosis: string;
  treatmentDescription: string;
  file: File | null;
}

@Component({
  selector: 'app-pet-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LoadingSpinnerComponent],
  templateUrl: './pet-detail.component.html',
  styleUrl: './pet-detail.component.scss',
})
export class PetDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private petService = inject(PetService);
  private records = inject(MedicalRecordService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);

  readonly recordTypes = MEDICAL_RECORD_TYPES;
  readonly acceptedTypes = ACCEPTED_FILE_TYPES;
  readonly today = localDate(new Date());

  pet: any = null;
  medicalHistory: MedicalRecord[] = [];
  /** Set when the records can't be shown to you (e.g. a vet who hasn't seen this pet). */
  recordsError = '';
  loading = true;
  saving = false;
  activeTab: 'info' | 'medical' = 'info';
  draft: RecordDraft = emptyDraft();

  get canWrite(): boolean {
    return ['Admin', 'Vet', 'PetOwner'].some((role) => this.auth.hasRole(role));
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.loadPet(id);
  }

  loadPet(id: number): void {
    this.petService.getWithOwner(id).subscribe((pet) => {
      this.pet = pet;
      this.loading = false;
    });
    this.loadRecords(id);
  }

  loadRecords(petId: number): void {
    this.records.getByPet(petId).subscribe({
      next: (records) => {
        this.medicalHistory = records;
        this.recordsError = '';
      },
      error: (e: HttpErrorResponse) => {
        this.recordsError =
          e.status === 404
            ? "You can see this pet's records once you've had an appointment with it."
            : 'The medical records could not be loaded.';
      },
    });
  }

  pickFile(event: Event): void {
    this.draft.file = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  get draftIsEmpty(): boolean {
    return !this.draft.diagnosis.trim() && !this.draft.treatmentDescription.trim();
  }

  addRecord(): void {
    if (!this.pet || this.draftIsEmpty) return;
    const request: CreateMedicalRecordRequest = {
      petId: this.pet.petId,
      recordType: this.draft.recordType,
      // A past day is sent as local noon; today (or nothing) means "now", which can never be in the future.
      recordDate:
        this.draft.recordDate && this.draft.recordDate !== this.today
          ? new Date(`${this.draft.recordDate}T12:00`).toISOString()
          : undefined,
      diagnosis: this.draft.diagnosis.trim() || undefined,
      treatmentDescription: this.draft.treatmentDescription.trim() || undefined,
    };
    const file = this.draft.file;

    this.saving = true;
    this.records
      .create(request)
      .pipe(
        switchMap((record) =>
          file ? this.records.uploadAttachment(record.recordId, file) : of(record),
        ),
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.draft = emptyDraft();
          this.notify.success('Record saved');
          this.loadRecords(this.pet.petId);
        },
        error: () => {
          // The record may have been saved even if its file was refused; show what is there now.
          this.saving = false;
          this.loadRecords(this.pet.petId);
        },
      });
  }

  attach(record: MedicalRecord, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.run(this.records.uploadAttachment(record.recordId, file), 'File attached');
  }

  download(record: MedicalRecord): void {
    this.records.downloadAttachment(record.recordId).subscribe();
  }

  /** Owners delete what they wrote; a vet's record is corrected, not deleted. */
  canDelete(record: MedicalRecord): boolean {
    return (
      this.auth.hasRole('Admin') ||
      (record.canEdit && !record.vetId && this.auth.hasRole('PetOwner'))
    );
  }

  remove(record: MedicalRecord): void {
    if (
      !confirm(
        `Delete this ${record.recordType.toLowerCase()} record${record.attachment ? ' and its attachment' : ''}?`,
      )
    )
      return;
    this.run(this.records.delete(record.recordId), 'Record deleted');
  }

  private run(action: Observable<unknown>, done: string): void {
    this.saving = true;
    action.subscribe({
      complete: () => {
        this.saving = false;
        this.notify.success(done);
        this.loadRecords(this.pet.petId);
      },
      error: () => (this.saving = false),
    });
  }
}

function emptyDraft(): RecordDraft {
  return {
    recordType: 'Report',
    recordDate: '',
    diagnosis: '',
    treatmentDescription: '',
    file: null,
  };
}

/** yyyy-MM-dd in the browser's time zone, as a date input uses. */
function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
