import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { CreateVetRequest, Vet } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { NotificationService } from '../../../core/services/notification.service';
import { VetService } from '../../../core/services/vet.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';

/** Adds a vet, or changes one's details (admins only). A new one gets their weekly hours next. */
@Component({
  selector: 'app-vet-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, LoadStateComponent],
  templateUrl: './vet-form.component.html',
  styles: `
    h2 {
      margin: 1rem 0 0.9rem;
    }
    /* As wide as the fields above and below that stand side by side. */
    .half {
      max-width: calc(50% - 0.625rem);

      @media (max-width: 640px) {
        max-width: none;
      }
    }
  `,
})
export class VetFormComponent {
  private readonly vets = inject(VetService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly page = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly back = this.id ? ['/vets', this.id] : ['/vets'];
  protected readonly saving = signal(false);
  /** CreateVetValidator's limits, and what the database holds of an address and a phone number. */
  protected readonly form = inject(NonNullableFormBuilder).group({
    vetName: ['', [Validators.required, Validators.maxLength(100)]],
    specialization: ['', [Validators.required, Validators.maxLength(100)]],
    yearsOfExperience: [
      null as number | null,
      [Validators.max(60), Validators.pattern(/^\d+$/)], // whole years
    ],
    licenseNumber: ['', Validators.maxLength(50)],
    clinicLocation: ['', [Validators.required, Validators.maxLength(300)]],
    fee: [
      null as number | null,
      [Validators.required, Validators.min(0.01), Validators.max(100_000)],
    ],
    contactNumber: [
      '',
      [Validators.required, Validators.pattern(/^\+?[\d\-\s]+$/), Validators.maxLength(20)],
    ],
    email: ['', Validators.email],
  });
  protected readonly f = this.form.controls;

  protected readonly specializations = load(() => this.vets.getSpecializations());
  /** The one to change; undefined when adding. */
  protected readonly vet =
    this.id === null
      ? undefined
      : load(() => this.vets.getById(Number(this.id)).pipe(tap((vet) => this.fill(vet))));

  constructor() {
    pageTitle(() => {
      const name = this.vet?.value()?.vetName;
      return name && `Edit ${name}`;
    });
  }

  /** What the API has nothing for is null there, and empty here. */
  private fill(vet: Vet): void {
    const known = Object.entries(vet).filter(([, value]) => value !== null);
    this.form.patchValue(Object.fromEntries(known));
  }

  protected save(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // On a phone it may be far above the button.
      this.page.querySelector<HTMLElement>('input.ng-invalid')?.focus();
      return;
    }
    const v = this.form.getRawValue();
    const details: CreateVetRequest = {
      vetName: v.vetName.trim(),
      specialization: v.specialization.trim(),
      yearsOfExperience: v.yearsOfExperience ?? undefined,
      licenseNumber: v.licenseNumber.trim() || undefined,
      clinicLocation: v.clinicLocation.trim(),
      fee: v.fee ?? 0,
      contactNumber: v.contactNumber.trim(),
      email: v.email.trim() || undefined,
    };
    const existing = this.vet?.value();
    this.saving.set(true);
    (existing ? this.vets.update(existing.vetId, details) : this.vets.create(details)).subscribe({
      next: ({ vetId, vetName }) => {
        this.notify.success(existing ? 'Details saved' : 'Vet added', vetName);
        void this.router.navigate(existing ? ['/vets', vetId] : ['/vets', vetId, 'hours']);
      },
      error: ({ error }: HttpErrorResponse) => {
        this.saving.set(false);
        // The API doesn't say what is taken. It checks the licence by itself, so this is the phone number.
        if ((error as { title?: string } | null)?.title === 'Duplicate') {
          this.f.contactNumber.setErrors({ taken: true });
        }
      },
    });
  }
}
