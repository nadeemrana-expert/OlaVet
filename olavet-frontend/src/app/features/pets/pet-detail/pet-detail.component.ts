import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, of, switchMap } from 'rxjs';
import { PetService } from '../../../core/services/pet.service';
import { MedicalRecordService } from '../../../core/services/medical-record.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import {
  ACCEPTED_FILE_TYPES,
  CreateMedicalRecordRequest,
  MEDICAL_RECORD_TYPES,
  MedicalRecord,
  MedicalRecordType,
  PetWithOwner,
} from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent, speciesIcon } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-pet-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    RouterLink,
    LoadingSpinnerComponent,
    ConfirmDialogComponent,
    AvatarComponent,
    EmptyStateComponent,
    IconComponent,
  ],
  templateUrl: './pet-detail.component.html',
  styleUrl: './pet-detail.component.scss',
})
export class PetDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly petService = inject(PetService);
  private readonly records = inject(MedicalRecordService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly recordTypes = MEDICAL_RECORD_TYPES;
  protected readonly acceptedTypes = ACCEPTED_FILE_TYPES;
  protected readonly today = localDate(new Date());

  protected readonly pet = signal<PetWithOwner | null>(null);
  protected readonly loading = signal(true);
  protected readonly medicalHistory = signal<MedicalRecord[]>([]);
  /** Set when the records can't be shown to you (e.g. a vet who hasn't seen this pet). */
  protected readonly recordsError = signal('');
  protected readonly saving = signal(false);
  /** Whether the "add a record" form is open. */
  protected readonly adding = signal(false);
  protected readonly icon = speciesIcon;
  protected readonly pendingDelete = signal<MedicalRecord | null>(null);
  private readonly draftFile = signal<File | null>(null);
  private readonly newFileInput = viewChild<ElementRef<HTMLInputElement>>('newFile');

  protected readonly recordForm = this.fb.group({
    recordType: this.fb.control<MedicalRecordType>('Report'),
    /** yyyy-MM-dd from the date input; empty means now. */
    recordDate: [''],
    diagnosis: ['', Validators.maxLength(500)],
    treatmentDescription: ['', Validators.maxLength(2000)],
  });
  private readonly draft = toSignal(this.recordForm.valueChanges, {
    initialValue: this.recordForm.getRawValue(),
  });
  /** A record needs a diagnosis or a treatment. */
  protected readonly draftIsEmpty = computed(
    () => !this.draft().diagnosis?.trim() && !this.draft().treatmentDescription?.trim(),
  );

  protected readonly canEditPet = computed(() => this.auth.hasPermission(Permissions.PetsUpdate));
  protected readonly canBook = computed(() =>
    this.auth.hasPermission(Permissions.AppointmentsCreate),
  );
  /** Owners know whose pet it is. */
  protected readonly showOwner = computed(() => !this.auth.hasRole(RoleNames.PetOwner));
  /** Admins, and vets (this owner is their client). Owners themselves have no page under /pet-owners. */
  protected readonly canOpenOwner = computed(() =>
    [RoleNames.Admin, RoleNames.Vet].some((role) => this.auth.hasRole(role)),
  );
  protected readonly canWrite = computed(() =>
    [RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner].some((role) => this.auth.hasRole(role)),
  );

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.petService.getWithOwner(id).subscribe({
      next: (pet) => {
        this.pet.set(pet);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    this.loadRecords(id);
  }

  protected pickFile(event: Event): void {
    this.draftFile.set((event.target as HTMLInputElement).files?.[0] ?? null);
  }

  protected addRecord(): void {
    const pet = this.pet();
    if (!pet || this.draftIsEmpty() || this.recordForm.invalid) return;
    const v = this.recordForm.getRawValue();
    const request: CreateMedicalRecordRequest = {
      petId: pet.petId,
      recordType: v.recordType,
      // A past day is sent as local noon; today (or nothing) means "now", which can never be in the future.
      recordDate:
        v.recordDate && v.recordDate !== this.today
          ? new Date(`${v.recordDate}T12:00`).toISOString()
          : undefined,
      diagnosis: v.diagnosis.trim() || undefined,
      treatmentDescription: v.treatmentDescription.trim() || undefined,
    };
    const file = this.draftFile();

    this.saving.set(true);
    this.records
      .create(request)
      .pipe(
        switchMap((record) =>
          file ? this.records.uploadAttachment(record.recordId, file) : of(record),
        ),
      )
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.resetDraft();
          this.adding.set(false);
          this.notify.success('Record saved');
          this.loadRecords(pet.petId);
        },
        error: () => {
          // The record may have been saved even if its file was refused; show what is there now.
          this.saving.set(false);
          this.loadRecords(pet.petId);
        },
      });
  }

  protected attach(record: MedicalRecord, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.run(this.records.uploadAttachment(record.recordId, file), 'File attached');
  }

  protected download(record: MedicalRecord): void {
    this.records.downloadAttachment(record.recordId).subscribe({ error: () => undefined });
  }

  /** Owners delete what they wrote; a vet's record is corrected, not deleted. */
  protected canDelete(record: MedicalRecord): boolean {
    return (
      this.auth.hasRole(RoleNames.Admin) ||
      (record.canEdit && !record.vetId && this.auth.hasRole(RoleNames.PetOwner))
    );
  }

  protected deleteMessage(record: MedicalRecord | null): string {
    return record
      ? `Delete this ${record.recordType.toLowerCase()} record${record.attachment ? ' and its attachment' : ''}?`
      : '';
  }

  protected confirmDelete(): void {
    const record = this.pendingDelete();
    this.pendingDelete.set(null);
    if (record) this.run(this.records.delete(record.recordId), 'Record deleted');
  }

  private loadRecords(petId: number): void {
    this.records.getByPet(petId).subscribe({
      next: (records) => {
        this.medicalHistory.set(records);
        this.recordsError.set('');
      },
      error: (e: HttpErrorResponse) =>
        this.recordsError.set(
          e.status === 404
            ? "You can see this pet's records once you've had an appointment with it."
            : 'The medical records could not be loaded.',
        ),
    });
  }

  private resetDraft(): void {
    this.recordForm.reset();
    this.draftFile.set(null);
    const input = this.newFileInput()?.nativeElement;
    if (input) input.value = '';
  }

  private run(action: Observable<unknown>, done: string): void {
    const pet = this.pet();
    if (!pet) return;
    this.saving.set(true);
    action.subscribe({
      complete: () => {
        this.saving.set(false);
        this.notify.success(done);
        this.loadRecords(pet.petId);
      },
      error: () => this.saving.set(false),
    });
  }
}

/** yyyy-MM-dd in the browser's time zone, as a date input uses. */
function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
