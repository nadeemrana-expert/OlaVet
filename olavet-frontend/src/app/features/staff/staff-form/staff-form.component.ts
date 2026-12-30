import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StaffService } from '../../../core/services/staff.service';
import { StoreService } from '../../../core/services/store.service';
import { VetService } from '../../../core/services/vet.service';
import { StaffRole } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { PASSWORD_HINT, passwordRules } from '../../../shared/password-rules';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface Workplace {
  id: number;
  name: string;
}

const ROLES: { value: StaffRole; label: string; workplace: string }[] = [
  { value: 'Vet', label: 'Veterinarian', workplace: 'Vet profile' },
  { value: 'LabTechnician', label: 'Lab technician', workplace: 'Lab' },
  { value: 'StoreManager', label: 'Pharmacy manager', workplace: 'Pharmacy' },
];

/** Creates an account for an existing vet, lab or pharmacy (admins only). */
@Component({
  selector: 'app-staff-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent, IconComponent],
  templateUrl: './staff-form.component.html',
})
export class StaffFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly staff = inject(StaffService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  protected readonly roles = ROLES;
  protected readonly passwordHint = PASSWORD_HINT;
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  private readonly workplaces = signal<Record<StaffRole, Workplace[]>>({
    Vet: [],
    LabTechnician: [],
    StoreManager: [],
  });

  protected readonly form = this.fb.group({
    role: this.fb.control<StaffRole>('Vet'),
    entityId: new FormControl<number | null>(null, Validators.required),
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    phoneNumber: [''],
    password: ['', passwordRules],
  });
  protected readonly f = this.form.controls;
  private readonly role = toSignal(this.f.role.valueChanges, { initialValue: this.f.role.value });
  protected readonly workplaceLabel = computed(
    () => ROLES.find((r) => r.value === this.role())?.workplace ?? '',
  );
  protected readonly choices = computed(() => this.workplaces()[this.role()]);

  constructor() {
    forkJoin({
      staff: this.staff.getAll(),
      vets: inject(VetService).getAll({ pageSize: 100 }),
      labs: inject(LabService).getAll(1, 100),
      stores: inject(StoreService).getAll(1, 100),
    })
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: ({ staff, vets, labs, stores }) => {
          // A vet profile has one account at most (active or not); labs and pharmacies can have several.
          const taken = new Set(staff.filter((a) => a.role === 'Vet').map((a) => a.entityId));
          this.workplaces.set({
            Vet: vets.items
              .filter((v) => !taken.has(v.vetId))
              .map((v) => ({ id: v.vetId, name: v.vetName })),
            LabTechnician: labs.items.map((l) => ({ id: l.labId, name: l.labName })),
            StoreManager: stores.items.map((s) => ({ id: s.storeId, name: s.storeName })),
          });
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });

    // The old choice belongs to another role's list.
    this.f.role.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.f.entityId.reset());
  }

  protected submit(): void {
    const v = this.form.getRawValue();
    if (this.form.invalid || v.entityId === null || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    this.staff
      .create({
        role: v.role,
        entityId: v.entityId,
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        email: v.email.trim(),
        phoneNumber: v.phoneNumber.trim() || undefined,
        password: v.password,
      })
      .subscribe({
        next: () => {
          this.notify.success(
            'Account created',
            'Give them the email and password; they can change it after signing in.',
          );
          this.router.navigate(['/staff']);
        },
        error: () => this.saving.set(false),
      });
  }
}
