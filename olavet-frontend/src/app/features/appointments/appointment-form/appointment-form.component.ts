import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AppointmentType, CreateVetAppointmentRequest } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { NotificationService } from '../../../core/services/notification.service';

// Phase 5b replaces the raw id and date-time inputs with pet, vet and slot pickers.
@Component({
  selector: 'app-appointment-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="form-page">
      <a routerLink="/appointments" class="back-link">← Back</a>
      <h1>New Vet Appointment</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" class="form-card">
        <div class="form-row">
          <div class="form-group">
            <label for="petId">Pet ID *</label>
            <input id="petId" formControlName="petId" type="number" />
          </div>
          <div class="form-group">
            <label for="vetId">Vet ID *</label>
            <input id="vetId" formControlName="vetId" type="number" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="petOwnerId">Owner ID *</label>
            <input id="petOwnerId" formControlName="petOwnerId" type="number" />
          </div>
          <div class="form-group">
            <label for="appointmentType">Type *</label>
            <select id="appointmentType" formControlName="appointmentType">
              <option value="Clinic">Clinic visit</option>
              <option value="Video">Video consultation</option>
            </select>
          </div>
          <div class="form-group">
            <label for="appointmentDateTime">Date & Time *</label>
            <input
              id="appointmentDateTime"
              formControlName="appointmentDateTime"
              type="datetime-local"
            />
          </div>
        </div>
        <div class="form-group">
          <label for="reason">Reason *</label>
          <textarea id="reason" formControlName="reason" rows="3"></textarea>
        </div>
        <div class="form-group">
          <label for="notes">Notes</label>
          <textarea id="notes" formControlName="notes" rows="2"></textarea>
        </div>
        <div class="form-actions">
          <a routerLink="/appointments" class="btn btn-cancel">Cancel</a>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) {
              <span class="spinner" aria-hidden="true"></span>
            }
            Create Appointment
          </button>
        </div>
      </form>
    </div>
  `,
  styleUrl: './appointment-form.component.scss',
})
export class AppointmentFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly appointmentService = inject(AppointmentService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  protected readonly saving = signal(false);
  protected readonly form = this.fb.group({
    petId: this.fb.control<number | null>(null, Validators.required),
    vetId: this.fb.control<number | null>(null, Validators.required),
    petOwnerId: this.fb.control<number | null>(null, Validators.required),
    appointmentDateTime: ['', Validators.required],
    reason: ['', Validators.required],
    notes: [''],
    appointmentType: this.fb.control<AppointmentType>('Clinic', Validators.required),
  });

  protected submit(): void {
    const value = this.form.getRawValue();
    if (
      this.form.invalid ||
      value.petId === null ||
      value.vetId === null ||
      value.petOwnerId === null
    ) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const request: CreateVetAppointmentRequest = {
      petId: value.petId,
      vetId: value.vetId,
      petOwnerId: value.petOwnerId,
      appointmentType: value.appointmentType,
      // <input type="datetime-local"> gives local time with no offset ("2026-01-05T10:00").
      // Convert it to an ISO instant so the API stores the moment the user actually meant.
      appointmentDateTime: new Date(value.appointmentDateTime).toISOString(),
      reason: value.reason,
      notes: value.notes || undefined,
    };
    this.appointmentService.createVetAppointment(request).subscribe({
      next: () => {
        this.notify.success('Appointment created!');
        this.router.navigate(['/appointments']);
      },
      error: () => this.saving.set(false),
    });
  }
}
