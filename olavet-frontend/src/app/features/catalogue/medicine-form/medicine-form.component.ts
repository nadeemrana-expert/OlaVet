import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CatalogueService } from '../../../core/services/catalogue.service';
import { NotificationService } from '../../../core/services/notification.service';
import { MedicineType } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** Adds a medicine to the catalogue, or edits, retires and restores one (admins only). */
@Component({
  selector: 'app-medicine-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent, IconComponent],
  templateUrl: './medicine-form.component.html',
})
export class MedicineFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly catalogue = inject(CatalogueService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  private readonly param = inject(ActivatedRoute).snapshot.paramMap.get('id');
  /** Null when adding. */
  protected readonly id = this.param === null ? null : Number(this.param);
  protected readonly loading = signal(this.id !== null);
  protected readonly notFound = signal(false);
  protected readonly saving = signal(false);
  protected readonly types = signal<MedicineType[]>([]);

  protected readonly form = this.fb.group({
    medicineName: ['', [Validators.required, Validators.maxLength(150)]],
    mg: new FormControl<number | null>(null, [Validators.min(1), Validators.max(100_000)]),
    price: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(1_000_000),
    ]),
    medicineTypeId: new FormControl<number | null>(null),
    manufacturer: ['', Validators.maxLength(100)],
    description: ['', Validators.maxLength(500)],
    requiresPrescription: [true],
    isActive: [true],
  });
  protected readonly f = this.form.controls;

  constructor() {
    this.catalogue
      .getMedicineTypes()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (types) => this.types.set(types),
        error: () => undefined, // the type is optional, and a toast has shown
      });
    if (this.id === null) return;
    this.catalogue
      .getMedicine(this.id)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (item) => {
          this.form.patchValue({
            ...item,
            manufacturer: item.manufacturer ?? '',
            description: item.description ?? '',
          });
          this.loading.set(false);
        },
        error: () => {
          this.notFound.set(true);
          this.loading.set(false);
        },
      });
  }

  protected submit(): void {
    const v = this.form.getRawValue();
    if (this.form.invalid || v.price === null || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.catalogue
      .saveMedicine(this.id, {
        medicineName: v.medicineName.trim(),
        mg: v.mg,
        price: v.price,
        medicineTypeId: v.medicineTypeId,
        manufacturer: v.manufacturer.trim() || null,
        description: v.description.trim() || null,
        requiresPrescription: v.requiresPrescription,
        isActive: v.isActive,
      })
      .subscribe({
        next: (saved) => {
          this.notify.success(`${saved.medicineName} saved`);
          this.router.navigate(['/catalogue/medicines']);
        },
        // The error interceptor has said why, e.g. that it's already in the catalogue.
        error: () => this.saving.set(false),
      });
  }
}
