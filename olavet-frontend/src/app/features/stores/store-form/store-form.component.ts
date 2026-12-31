import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { Store } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { StoreService } from '../../../core/services/store.service';
import { NotificationService } from '../../../core/services/notification.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';

/** Adds a pharmacy, or changes one's details (admins only). A new one opens, for its people and its stock. */
@Component({
  selector: 'app-store-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, LoadStateComponent],
  templateUrl: './store-form.component.html',
})
export class StoreFormComponent {
  private readonly stores = inject(StoreService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly page = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly param = inject(ActivatedRoute).snapshot.paramMap.get('id');
  private readonly id = this.param === null ? null : Number(this.param);
  protected readonly back = this.id === null ? ['/stores'] : ['/stores', this.id];
  protected readonly saving = signal(false);
  /** SaveStoreValidator's limits. */
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      storeName: ['', [Validators.required, Validators.maxLength(150)]],
      storeAddress: ['', [Validators.required, Validators.maxLength(300)]],
      contactNumber: [
        '',
        [Validators.required, Validators.pattern(/^\s*\+?[\d\-\s]+$/), Validators.maxLength(20)],
      ],
      openingTime: ['09:00', Validators.required],
      closingTime: ['21:00', Validators.required],
    },
    {
      validators: ({ value }) =>
        value.openingTime && value.openingTime === value.closingTime ? { sameTime: true } : null,
    },
  );
  protected readonly f = this.form.controls;

  /** The one to change; undefined when adding. */
  protected readonly store =
    this.id === null
      ? undefined
      : load(() => this.stores.getById(Number(this.id)).pipe(tap((store) => this.fill(store))));

  constructor() {
    pageTitle(() => {
      const name = this.store?.value()?.storeName;
      return name && `Edit ${name}`;
    });
  }

  /** What the API has nothing for is null there, and empty here. */
  private fill(store: Store): void {
    const known = Object.entries(store).filter(([, value]) => value !== null);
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
    const request = {
      storeName: v.storeName.trim(),
      storeAddress: v.storeAddress.trim(),
      contactNumber: v.contactNumber.trim(),
      openingTime: v.openingTime,
      closingTime: v.closingTime,
    };
    this.saving.set(true);
    this.stores.save(this.id, request).subscribe({
      next: ({ storeId, storeName }) => {
        this.notify.success(this.id === null ? 'Pharmacy added' : 'Details saved', storeName);
        void this.router.navigate(['/stores', storeId]);
      },
      error: ({ status }: HttpErrorResponse) => {
        this.saving.set(false);
        if (status === 409) this.f.contactNumber.setErrors({ taken: true });
      },
    });
  }
}
