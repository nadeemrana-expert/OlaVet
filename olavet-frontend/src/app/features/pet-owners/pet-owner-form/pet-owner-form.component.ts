import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PetOwner, UpdatePetOwnerRequest } from '../../../core/models';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-pet-owner-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="form-page">
      <a routerLink="/pet-owners" class="back-link">← Back</a>
      <h1>{{ ownerId() !== null ? 'Edit Owner' : 'Add Owner' }}</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" class="form-card">
        <div class="form-group">
          <label for="ownerName">Name *</label>
          <input id="ownerName" formControlName="ownerName" />
          @if (form.controls.ownerName.touched && form.controls.ownerName.invalid) {
            <span class="error">Name is required</span>
          }
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="email">Email *</label>
            <input id="email" formControlName="email" type="email" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="error">Enter a valid email address</span>
            }
          </div>
          <div class="form-group">
            <label for="contactNumber">Phone *</label>
            <input id="contactNumber" formControlName="contactNumber" type="tel" />
            @if (form.controls.contactNumber.touched && form.controls.contactNumber.invalid) {
              <span class="error">Phone is required</span>
            }
          </div>
        </div>
        <div class="form-group">
          <label for="homeAddress">Address</label>
          <input id="homeAddress" formControlName="homeAddress" />
        </div>
        <div class="form-actions">
          <a routerLink="/pet-owners" class="btn btn-cancel">Cancel</a>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">
            {{ ownerId() !== null ? 'Update' : 'Create' }}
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
        }
        input {
          padding: 0.6rem 0.9rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          font-size: 0.9rem;
          &:focus {
            outline: none;
            border-color: #667eea;
          }
        }
        .error {
          color: #e53e3e;
          font-size: 0.8rem;
          margin-top: 0.25rem;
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
        cursor: pointer;
        text-decoration: none;
        &-primary {
          background: #667eea;
          color: #fff;
          &:disabled {
            opacity: 0.6;
          }
        }
        &-cancel {
          background: #edf2f7;
          color: #555;
        }
      }
    `,
  ],
})
export class PetOwnerFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly ownerService = inject(PetOwnerService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  protected readonly ownerId = signal<number | null>(null);
  protected readonly saving = signal(false);
  /** The owner as loaded, for the fields this form doesn't show. */
  private loaded: PetOwner | null = null;

  protected readonly form = this.fb.group({
    ownerName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email]],
    contactNumber: ['', Validators.required],
    homeAddress: [''],
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.ownerId.set(Number(id));
    this.ownerService.getById(Number(id)).subscribe((owner) => {
      this.loaded = owner;
      this.form.setValue({
        ownerName: owner.ownerName,
        email: owner.email,
        contactNumber: owner.contactNumber,
        homeAddress: owner.homeAddress ?? '',
      });
    });
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    // PUT replaces the whole record, so fields this form doesn't show (date of birth, gender) are sent back
    // unchanged from the loaded owner instead of being cleared.
    const details: UpdatePetOwnerRequest = {
      ownerName: v.ownerName.trim(),
      email: v.email.trim(),
      contactNumber: v.contactNumber.trim(),
      homeAddress: v.homeAddress.trim() || undefined,
      dateOfBirth: this.loaded?.dateOfBirth,
      gender: this.loaded?.gender,
    };
    const id = this.ownerId();
    const op =
      id === null
        ? this.ownerService.create({ ...details, initialWalletBalance: 0 })
        : this.ownerService.update(id, details);

    this.saving.set(true);
    op.subscribe({
      next: () => {
        this.notify.success(id === null ? 'Owner created!' : 'Owner updated!');
        this.router.navigate(['/pet-owners']);
      },
      error: () => this.saving.set(false),
    });
  }
}
