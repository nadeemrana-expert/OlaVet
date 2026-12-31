import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { Lab } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';

/** Adds a lab, or changes one's details (admins only). A new one opens, for its people and its tests. */
@Component({
  selector: 'app-lab-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, LoadStateComponent],
  templateUrl: './lab-form.component.html',
})
export class LabFormComponent {
  private readonly labs = inject(LabService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly page = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly param = inject(ActivatedRoute).snapshot.paramMap.get('id');
  private readonly id = this.param === null ? null : Number(this.param);
  protected readonly back = this.id === null ? ['/labs'] : ['/labs', this.id];
  protected readonly saving = signal(false);
  /** SaveLabValidator's limits. */
  protected readonly form = inject(NonNullableFormBuilder).group({
    labName: ['', [Validators.required, Validators.maxLength(100)]],
    specialization: ['', [Validators.required, Validators.maxLength(200)]],
    labAddress: ['', [Validators.required, Validators.maxLength(300)]],
    contactNumber: [
      '',
      [Validators.required, Validators.pattern(/^\s*\+?[\d\-\s]+$/), Validators.maxLength(20)],
    ],
    discount: [
      0 as number | null,
      [
        Validators.required,
        Validators.min(0),
        Validators.max(90),
        Validators.pattern(/^\d+(\.\d{1,2})?$/),
      ],
    ],
  });
  protected readonly f = this.form.controls;

  /** The one to change; undefined when adding. */
  protected readonly lab =
    this.id === null
      ? undefined
      : load(() => this.labs.getById(Number(this.id)).pipe(tap((lab) => this.fill(lab))));

  constructor() {
    pageTitle(() => {
      const name = this.lab?.value()?.labName;
      return name && `Edit ${name}`;
    });
  }

  /** What the API has nothing for is null there, and empty here. */
  private fill(lab: Lab): void {
    const known = Object.entries(lab).filter(([, value]) => value !== null);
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
      labName: v.labName.trim(),
      specialization: v.specialization.trim(),
      labAddress: v.labAddress.trim(),
      contactNumber: v.contactNumber.trim(),
      discount: v.discount ?? 0,
    };
    this.saving.set(true);
    this.labs.save(this.id, request).subscribe({
      next: ({ labId, labName }) => {
        this.notify.success(this.id === null ? 'Lab added' : 'Details saved', labName);
        void this.router.navigate(['/labs', labId]);
      },
      error: ({ status }: HttpErrorResponse) => {
        this.saving.set(false);
        if (status === 409) this.f.contactNumber.setErrors({ taken: true });
      },
    });
  }
}
