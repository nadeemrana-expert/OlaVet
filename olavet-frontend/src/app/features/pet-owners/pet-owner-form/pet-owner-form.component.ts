import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { UpdatePetOwnerRequest } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { NotificationService } from '../../../core/services/notification.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';

/** Adds an owner who doesn't register themselves, or changes one's details (admins only). */
@Component({
  selector: 'app-pet-owner-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, LoadStateComponent],
  templateUrl: './pet-owner-form.component.html',
})
export class PetOwnerFormComponent {
  private readonly owners = inject(PetOwnerService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly back = this.id ? ['/pet-owners', this.id] : ['/pet-owners'];
  protected readonly saving = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    ownerName: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
    contactNumber: [
      '',
      [Validators.required, Validators.pattern(/^\+?[\d\-\s]+$/), Validators.maxLength(20)],
    ],
    homeAddress: ['', Validators.maxLength(500)],
    /** Asked for only when adding; from then on the wallet is topped up. */
    openingBalance: [null as number | null, [Validators.min(0), Validators.max(1_000_000)]],
  });
  protected readonly f = this.form.controls;

  /** The one to edit; undefined when adding. */
  protected readonly owner =
    this.id === null
      ? undefined
      : load(() =>
          this.owners
            .getById(Number(this.id))
            .pipe(
              tap((owner) =>
                this.form.patchValue({ ...owner, homeAddress: owner.homeAddress ?? '' }),
              ),
            ),
        );

  constructor() {
    pageTitle(() => {
      const name = this.owner?.value()?.ownerName;
      return name && `Edit ${name}`;
    });
  }

  protected save(): void {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const loaded = this.owner?.value();
    const details: UpdatePetOwnerRequest = {
      ownerName: v.ownerName.trim(),
      email: v.email.trim(),
      contactNumber: v.contactNumber.trim(),
      homeAddress: v.homeAddress.trim() || undefined,
      // PUT replaces everything: what this form doesn't ask for goes back as it came.
      dateOfBirth: loaded?.dateOfBirth,
      gender: loaded?.gender,
    };
    this.saving.set(true);
    (loaded
      ? this.owners.update(loaded.petOwnerId, details)
      : this.owners.create({ ...details, initialWalletBalance: v.openingBalance ?? 0 })
    ).subscribe({
      next: ({ petOwnerId, ownerName }) => {
        this.notify.success(loaded ? 'Details saved' : 'Owner added', ownerName);
        void this.router.navigate(['/pet-owners', petOwnerId]);
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}
