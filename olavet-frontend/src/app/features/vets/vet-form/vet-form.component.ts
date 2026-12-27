import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CreateVetRequest, Vet } from '../../../core/models';
import { VetService } from '../../../core/services/vet.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-vet-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="form-page">
      <a routerLink="/vets" class="back-link">← Back</a>
      <h1>{{ isEdit() ? 'Edit Veterinarian' : 'Add Veterinarian' }}</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" class="form-card">
        <div class="form-row">
          <div class="form-group">
            <label for="vetName">Vet Name *</label><input id="vetName" formControlName="vetName" />
          </div>
          <div class="form-group">
            <label for="specialization">Specialization *</label
            ><input id="specialization" formControlName="specialization" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="email">Email *</label
            ><input id="email" formControlName="email" type="email" />
          </div>
          <div class="form-group">
            <label for="contactNumber">Phone *</label
            ><input id="contactNumber" formControlName="contactNumber" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="fee">Fee *</label
            ><input id="fee" formControlName="fee" type="number" min="0" step="0.01" />
          </div>
          <div class="form-group">
            <label for="yearsOfExperience">Experience (years)</label
            ><input
              id="yearsOfExperience"
              formControlName="yearsOfExperience"
              type="number"
              min="0"
            />
          </div>
        </div>
        <div class="form-group">
          <label for="clinicLocation">Clinic location</label
          ><input id="clinicLocation" formControlName="clinicLocation" />
        </div>
        <div class="form-actions">
          <a routerLink="/vets" class="btn btn-cancel">Cancel</a>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            @if (saving()) {
              <span class="spinner"></span>
            }
            {{ isEdit() ? 'Update' : 'Create' }}
          </button>
        </div>
      </form>
    </div>
  `,
  styles: [
    `
      .form-page {
        max-width: 640px;
        margin: 0 auto;
      }
      .back-link {
        display: inline-block;
        margin-bottom: 0.75rem;
        color: #667eea;
        text-decoration: none;
        &:hover {
          text-decoration: underline;
        }
      }
      h1 {
        margin: 0 0 1.5rem;
        font-size: 1.5rem;
      }
      .form-card {
        background: #fff;
        border-radius: 12px;
        padding: 2rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
      }
      .form-group {
        margin-bottom: 1.25rem;
        display: flex;
        flex-direction: column;
        label {
          font-weight: 500;
          margin-bottom: 0.35rem;
          font-size: 0.9rem;
          color: #333;
        }
        input {
          padding: 0.6rem 0.9rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          font-size: 0.9rem;
          &:focus {
            outline: none;
            border-color: #667eea;
            box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
          }
        }
      }
      .form-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 1rem;
      }
      .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
        margin-top: 1rem;
      }
      .btn {
        padding: 0.55rem 1.25rem;
        border: none;
        border-radius: 8px;
        font-weight: 600;
        font-size: 0.9rem;
        cursor: pointer;
        text-decoration: none;
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        &-primary {
          background: #667eea;
          color: #fff;
          &:hover {
            background: #5a6fd6;
          }
          &:disabled {
            opacity: 0.6;
          }
        }
        &-cancel {
          background: #edf2f7;
          color: #555;
          &:hover {
            background: #e2e8f0;
          }
        }
      }
      .spinner {
        width: 16px;
        height: 16px;
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top-color: #fff;
        border-radius: 50%;
        animation: spin 0.6s linear infinite;
      }
      @keyframes spin {
        to {
          transform: rotate(360deg);
        }
      }
    `,
  ],
})
export class VetFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly vetService = inject(VetService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  protected readonly form = this.fb.group({
    vetName: ['', [Validators.required, Validators.maxLength(200)]],
    specialization: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    contactNumber: ['', Validators.required],
    fee: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    yearsOfExperience: this.fb.control<number | null>(null),
    clinicLocation: [''],
  });
  protected readonly isEdit = signal(false);
  protected readonly saving = signal(false);
  private vetId: number | null = null;
  private loaded: Vet | null = null;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.isEdit.set(true);
      this.vetId = Number(id);
      this.vetService.getById(this.vetId).subscribe((v) => {
        this.loaded = v;
        this.form.patchValue(v);
      });
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const body: CreateVetRequest = {
      vetName: v.vetName,
      specialization: v.specialization,
      email: v.email,
      contactNumber: v.contactNumber,
      fee: v.fee ?? 0,
      yearsOfExperience: v.yearsOfExperience ?? undefined,
      clinicLocation: v.clinicLocation,
      // PUT replaces the profile, so send back the license number this form doesn't show.
      licenseNumber: this.loaded?.licenseNumber,
    };
    const op =
      this.isEdit() && this.vetId !== null
        ? this.vetService.update(this.vetId, body)
        : this.vetService.create(body);
    op.subscribe({
      next: () => {
        this.notify.success(this.isEdit() ? 'Vet updated!' : 'Vet created!');
        this.router.navigate(['/vets']);
      },
      error: () => this.saving.set(false),
    });
  }
}
