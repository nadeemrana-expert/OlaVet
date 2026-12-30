import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { SaveMedicineRequest } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { CatalogueService } from '../../../core/services/catalogue.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';
import { medicineLabel } from '../../../shared/medicine';

/** Adds a medicine to the catalogue, or changes, retires and restores one (admins only). */
@Component({
  selector: 'app-medicine-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
    IconComponent,
    LoadStateComponent,
  ],
  templateUrl: './medicine-form.component.html',
  styleUrl: '../catalogue-form.scss',
})
export class MedicineFormComponent {
  private readonly catalogue = inject(CatalogueService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly saving = signal(false);
  protected readonly asking = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    medicineName: ['', [Validators.required, Validators.maxLength(150)]],
    mg: [null as number | null, [Validators.min(1), Validators.max(100_000)]],
    medicineTypeId: [null as number | null],
    manufacturer: ['', Validators.maxLength(100)],
    price: [
      null as number | null,
      [Validators.required, Validators.min(0.01), Validators.max(1_000_000)],
    ],
    requiresPrescription: [true],
    description: ['', Validators.maxLength(500)],
  });
  protected readonly f = this.form.controls;

  protected readonly types = load(() => this.catalogue.getMedicineTypes());
  /** The one to change; undefined when adding. */
  protected readonly medicine =
    this.id === null
      ? undefined
      : load(() =>
          this.catalogue.getMedicine(Number(this.id)).pipe(
            tap((medicine) =>
              this.form.patchValue({
                ...medicine,
                manufacturer: medicine.manufacturer ?? '',
                description: medicine.description ?? '',
              }),
            ),
          ),
        );
  protected readonly name = computed(() => {
    const medicine = this.medicine?.value();
    return medicine && medicineLabel(medicine);
  });
  protected readonly retired = linkedSignal(() => this.medicine?.value()?.isActive === false);

  constructor() {
    pageTitle(() => this.name());
  }

  protected save(): void {
    const { price, ...v } = this.form.getRawValue();
    if (this.form.invalid || price === null || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const request = {
      ...v,
      price,
      medicineName: v.medicineName.trim(),
      manufacturer: v.manufacturer.trim() || null,
      description: v.description.trim() || null,
      isActive: !this.retired(),
    };
    this.send(request, (name) => {
      this.notify.success(`${name} ${this.medicine ? 'saved' : 'added'}`);
      void this.router.navigate(['/catalogue/medicines'], { queryParamsHandling: 'preserve' });
    });
  }

  /** At once, and without what was changed in the form but not saved: that stays there. */
  protected setRetired(retired: boolean): void {
    this.asking.set(false);
    const medicine = this.medicine?.value();
    if (!medicine) return;
    this.send({ ...medicine, isActive: !retired }, (name) => {
      this.retired.set(retired);
      this.notify.success(`${name} ${retired ? 'retired' : 'restored'}`);
    });
  }

  private send(request: SaveMedicineRequest, done: (name: string) => void): void {
    this.saving.set(true);
    this.catalogue.saveMedicine(this.id === null ? null : Number(this.id), request).subscribe({
      next: (saved) => {
        this.saving.set(false);
        done(medicineLabel(saved));
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}
