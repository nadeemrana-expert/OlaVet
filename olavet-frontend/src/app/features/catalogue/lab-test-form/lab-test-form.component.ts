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
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** Adds a lab test to the catalogue, or edits, retires and restores one (admins only). */
@Component({
  selector: 'app-lab-test-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent, IconComponent],
  templateUrl: './lab-test-form.component.html',
})
export class LabTestFormComponent {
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

  protected readonly form = this.fb.group({
    labTestName: ['', [Validators.required, Validators.maxLength(150)]],
    labTestType: ['', Validators.maxLength(100)],
    labTestDescription: ['', Validators.maxLength(500)],
    testFee: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(1_000_000),
    ]),
    turnaroundTimeHours: new FormControl<number | null>(null, [
      Validators.min(1),
      Validators.max(1440),
    ]),
    isActive: [true],
  });
  protected readonly f = this.form.controls;

  constructor() {
    if (this.id === null) return;
    this.catalogue
      .getLabTest(this.id)
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (item) => {
          this.form.patchValue({
            ...item,
            labTestType: item.labTestType ?? '',
            labTestDescription: item.labTestDescription ?? '',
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
    if (this.form.invalid || v.testFee === null || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.catalogue
      .saveLabTest(this.id, {
        labTestName: v.labTestName.trim(),
        labTestType: v.labTestType.trim() || null,
        labTestDescription: v.labTestDescription.trim() || null,
        testFee: v.testFee,
        turnaroundTimeHours: v.turnaroundTimeHours,
        isActive: v.isActive,
      })
      .subscribe({
        next: (saved) => {
          this.notify.success(`${saved.labTestName} saved`);
          this.router.navigate(['/catalogue/lab-tests']);
        },
        // The error interceptor has said why, e.g. that it's already in the catalogue.
        error: () => this.saving.set(false),
      });
  }
}
