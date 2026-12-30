import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, map, of, switchMap } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { MEDICAL_RECORD_TYPES, MedicalRecord, MedicalRecordType } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { MedicalRecordService } from '../../../core/services/medical-record.service';
import { NotificationService } from '../../../core/services/notification.service';
import { clinicDay, clinicInstant, formatDate } from '../../../shared/clinic-time';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { FileFieldComponent } from '../../../shared/components/file-field/file-field.component';
import { fileSize } from '../../../shared/text';
import { UnsavedChanges } from '../../../shared/unsaved-changes';

/** Writes a pet's new medical record, or corrects one, in the place where it stands. */
@Component({
  selector: 'app-record-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ConfirmDialogComponent, FileFieldComponent],
  templateUrl: './record-form.component.html',
  styleUrl: './record-form.component.scss',
})
export class RecordFormComponent implements OnInit {
  private readonly medicalRecords = inject(MedicalRecordService);
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly petId = input.required<number>();
  /** The one to correct; without it, this writes a new one. */
  readonly record = input<MedicalRecord>();
  /** The reader is done here; true when the list has changed. */
  readonly closed = output<boolean>();

  /** Who mostly puts in papers from elsewhere, and isn't asked for a diagnosis. */
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly types = MEDICAL_RECORD_TYPES;
  protected readonly size = fileSize;
  protected readonly today = clinicDay();
  protected readonly form = inject(NonNullableFormBuilder).group({
    recordType: ['Report' as MedicalRecordType],
    day: [this.today, Validators.required],
    diagnosis: [''],
    treatment: [''],
  });
  protected readonly file = signal<File | null>(null);
  protected readonly saving = signal(false);
  protected readonly deleting = signal(false);

  private readonly first = viewChild.required<ElementRef<HTMLSelectElement>>('first');
  private readonly draft = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  /** What the API asks for: a day that has begun, and something found or done on it. */
  protected readonly complete = computed(() => {
    const { day, diagnosis, treatment } = this.draft();
    return !!day && day <= this.today && !!(diagnosis?.trim() || treatment?.trim());
  });
  /** Owners delete what they wrote; what a vet wrote is corrected instead. */
  protected readonly canDelete = computed(() => {
    const record = this.record();
    return !!record && (this.auth.hasRole(RoleNames.Admin) || (this.isOwner && !record.vetId));
  });

  constructor() {
    afterNextRender(() => this.first().nativeElement.focus()); // which brings it into view
    const changed = toSignal(this.form.valueChanges.pipe(map(() => this.form.dirty)));
    inject(UnsavedChanges).watch(computed(() => !!changed() || !!this.file()));
  }

  ngOnInit(): void {
    const record = this.record();
    if (!record) return;
    this.form.setValue({
      recordType: record.recordType,
      day: clinicDay(record.recordDate),
      diagnosis: record.diagnosis ?? '',
      treatment: record.treatmentDescription ?? '',
    });
  }

  protected save(): void {
    if (!this.complete()) return;
    const { recordType, day, diagnosis, treatment } = this.form.getRawValue();
    const text = {
      recordType,
      diagnosis: diagnosis.trim() || undefined,
      treatmentDescription: treatment.trim() || undefined,
    };
    const before = this.record();
    const file = this.file();

    this.saving.set(true);
    (before
      ? this.medicalRecords.update(before.recordId, {
          ...text,
          // Correcting a word doesn't touch the time it was written.
          recordDate:
            day === clinicDay(before.recordDate) ? before.recordDate : clinicInstant(day, '00:00'),
        })
      : this.medicalRecords.create({
          ...text,
          petId: this.petId(),
          recordDate: day === this.today ? undefined : clinicInstant(day, '00:00'), // or now
        })
    )
      .pipe(
        switchMap(({ recordId }) =>
          file
            ? this.medicalRecords.uploadAttachment(recordId, file).pipe(
                map(() => true),
                catchError(() => of(false)),
              )
            : of(true),
        ),
      )
      .subscribe({
        next: (allOfIt) => {
          if (allOfIt) this.notify.success('Record saved');
          else this.notify.warning('Saved without the file', 'Edit the record to attach it again.');
          this.closed.emit(true);
        },
        error: () => this.saving.set(false), // the error interceptor has said why
      });
  }

  protected delete(): void {
    this.deleting.set(false);
    this.saving.set(true);
    this.medicalRecords.delete(this.record()!.recordId).subscribe({
      next: () => {
        this.notify.success('Record deleted');
        this.closed.emit(true);
      },
      error: () => this.saving.set(false),
    });
  }

  protected question({ recordType, recordDate, attachment }: MedicalRecord): string {
    const what = `${recordType} of ${formatDate(recordDate)}`;
    return `${what}${attachment ? ', with its file' : ''}. It can't be brought back.`;
  }
}
