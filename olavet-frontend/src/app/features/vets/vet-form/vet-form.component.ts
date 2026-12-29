import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CreateVetRequest, Vet } from '../../../core/models';
import { VetService } from '../../../core/services/vet.service';
import { NotificationService } from '../../../core/services/notification.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-vet-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  template: `
    <div class="form-page">
      <a routerLink="/vets" class="back-link"><app-icon name="back" [size]="16" /> Back</a>
      <h1>{{ isEdit() ? 'Edit Veterinarian' : 'Add Veterinarian' }}</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" class="form-body">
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
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ isEdit() ? 'Update' : 'Create' }}
          </button>
          <a routerLink="/vets" class="btn btn-cancel">Cancel</a>
        </div>
      </form>
    </div>
  `,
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
