import { ChangeDetectionStrategy, Component, inject, linkedSignal, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { SaveLabTestRequest } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { CatalogueService } from '../../../core/services/catalogue.service';
import { NotificationService } from '../../../core/services/notification.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';

/** Adds a lab test to the catalogue, or changes, retires and restores one (admins only). */
@Component({
  selector: 'app-lab-test-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
    IconComponent,
    LoadStateComponent,
  ],
  templateUrl: './lab-test-form.component.html',
  styleUrl: '../catalogue-form.scss',
})
export class LabTestFormComponent {
  private readonly catalogue = inject(CatalogueService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  private readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly saving = signal(false);
  protected readonly asking = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    labTestName: ['', [Validators.required, Validators.maxLength(150)]],
    labTestType: ['', Validators.maxLength(100)],
    testFee: [
      null as number | null,
      [Validators.required, Validators.min(0.01), Validators.max(1_000_000)],
    ],
    turnaroundTimeHours: [null as number | null, [Validators.min(1), Validators.max(1440)]],
    labTestDescription: ['', Validators.maxLength(500)],
  });
  protected readonly f = this.form.controls;

  /** The one to change; undefined when adding. */
  protected readonly test =
    this.id === null
      ? undefined
      : load(() =>
          this.catalogue.getLabTest(Number(this.id)).pipe(
            tap((test) =>
              this.form.patchValue({
                ...test,
                labTestType: test.labTestType ?? '',
                labTestDescription: test.labTestDescription ?? '',
              }),
            ),
          ),
        );
  protected readonly retired = linkedSignal(() => this.test?.value()?.isActive === false);

  constructor() {
    pageTitle(() => this.test?.value()?.labTestName);
  }

  protected save(): void {
    const { testFee, ...v } = this.form.getRawValue();
    if (this.form.invalid || testFee === null || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const request = {
      ...v,
      testFee,
      labTestName: v.labTestName.trim(),
      labTestType: v.labTestType.trim() || null,
      labTestDescription: v.labTestDescription.trim() || null,
      isActive: !this.retired(),
    };
    this.send(request, (name) => {
      this.notify.success(`${name} ${this.test ? 'saved' : 'added'}`);
      void this.router.navigate(['/catalogue/lab-tests'], { queryParamsHandling: 'preserve' });
    });
  }

  /** At once, and without what was changed in the form but not saved: that stays there. */
  protected setRetired(retired: boolean): void {
    this.asking.set(false);
    const test = this.test?.value();
    if (!test) return;
    this.send({ ...test, isActive: !retired }, (name) => {
      this.retired.set(retired);
      this.notify.success(`${name} ${retired ? 'retired' : 'restored'}`);
    });
  }

  private send(request: SaveLabTestRequest, done: (name: string) => void): void {
    this.saving.set(true);
    this.catalogue.saveLabTest(this.id === null ? null : Number(this.id), request).subscribe({
      next: (saved) => {
        this.saving.set(false);
        done(saved.labTestName);
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}
