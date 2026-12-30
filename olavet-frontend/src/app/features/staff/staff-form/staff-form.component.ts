import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { StaffRole, Vet } from '../../../core/models';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StaffService } from '../../../core/services/staff.service';
import { StoreService } from '../../../core/services/store.service';
import { VetService } from '../../../core/services/vet.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';
import { PASSWORD_PARTS, passwordRules } from '../../../shared/password-rules';
import { STAFF_ROLES, staffName } from '../staff-roles';

/** The vet, lab or pharmacy an account is for. */
interface Place {
  id: number;
  name: string;
  /** Who already has an account there. */
  people?: string;
  vet?: Vet;
}

const NAME = [
  Validators.required,
  Validators.maxLength(100),
  Validators.pattern(/^[\p{L}\p{M}\s'.-]+$/u),
];

/** Makes an account for a vet, a lab or a pharmacy that OlaVet knows already (admins only). */
@Component({
  selector: 'app-staff-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent, LoadStateComponent],
  templateUrl: './staff-form.component.html',
  styleUrl: './staff-form.component.scss',
})
export class StaffFormComponent {
  private readonly staff = inject(StaffService);
  private readonly vets = inject(VetService);
  private readonly labs = inject(LabService);
  private readonly stores = inject(StoreService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  protected readonly roles = STAFF_ROLES;
  protected readonly saving = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    role: ['' as StaffRole | '', Validators.required],
    entityId: [null as number | null, Validators.required],
    firstName: ['', NAME],
    lastName: ['', NAME],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(256)]],
    phoneNumber: ['', Validators.pattern(/^\+?[\d\s()-]{7,20}$/)],
    password: ['', passwordRules],
  });
  protected readonly f = this.form.controls;

  protected readonly places = load(() =>
    forkJoin({
      staff: this.staff.getAll(),
      vets: this.vets.getAll({ pageSize: 100 }),
      labs: this.labs.getAll(1, 100),
      stores: this.stores.getAll(1, 100),
    }).pipe(
      map(({ staff, vets, labs, stores }): Record<StaffRole, Place[]> => {
        const people = (role: StaffRole, id: number) =>
          staff
            .filter((account) => account.role === role && account.entityId === id)
            .map(staffName)
            .join(', ');
        return {
          // A vet has one account, open or closed. At a lab or a pharmacy each person can have their own.
          Vet: vets.items
            .filter((vet) => !people('Vet', vet.vetId))
            .map((vet) => ({ id: vet.vetId, name: vet.vetName, vet })),
          LabTechnician: labs.items.map((lab) => ({
            id: lab.labId,
            name: lab.labName,
            people: people('LabTechnician', lab.labId),
          })),
          StoreManager: stores.items.map((store) => ({
            id: store.storeId,
            name: store.storeName,
            people: people('StoreManager', store.storeId),
          })),
        };
      }),
    ),
  );
  private readonly role = toSignal(this.f.role.valueChanges, { initialValue: '' });
  protected readonly which = computed(
    () => this.roles.find((role) => role.value === this.role())?.which,
  );
  protected readonly choices = computed(() => {
    const role = this.role();
    return role ? (this.places.value()?.[role] ?? []) : [];
  });

  private readonly password = toSignal(this.f.password.valueChanges, { initialValue: '' });
  protected readonly passwordParts = computed(() =>
    PASSWORD_PARTS.map(({ text, isIn }) => ({ text, met: isIn(this.password()) })),
  );

  /** The vet an admin has just added, from the address. */
  private readonly vetId = Number(inject(ActivatedRoute).snapshot.queryParamMap.get('vetId'));

  constructor() {
    const { role, entityId, firstName, lastName, email } = this.f;
    // What was answered for another role doesn't fit this one.
    role.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      for (const control of [entityId, firstName, lastName, email]) control.reset();
      const choices = this.choices();
      if (choices.length === 1) entityId.setValue(choices[0].id);
    });
    // Of a vet we know the rest: "Dr. Ayesha Khan".
    entityId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      const vet = this.choices().find((place) => place.id === id)?.vet;
      if (!vet) return;
      const [first, ...rest] = vet.vetName.replace(/^Dr\.?\s+/i, '').split(' ');
      firstName.setValue(first);
      lastName.setValue(rest.join(' '));
      email.setValue(vet.email ?? '');
    });
    effect(() => {
      if (!this.places.value()?.Vet.some((vet) => vet.id === this.vetId)) return;
      untracked(() => {
        role.setValue('Vet');
        entityId.setValue(this.vetId);
      });
    });
  }

  protected add(): void {
    const { role, entityId, ...v } = this.form.getRawValue();
    if (this.form.invalid || !role || entityId === null || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }
    const firstName = v.firstName.trim();
    this.saving.set(true);
    this.staff
      .create({
        role,
        entityId,
        firstName,
        lastName: v.lastName.trim(),
        email: v.email.trim(),
        phoneNumber: v.phoneNumber.trim() || undefined,
        password: v.password,
      })
      .subscribe({
        next: () => {
          this.notify.success(
            'Account added',
            `Give ${firstName} the email and the password. They can change it once signed in.`,
          );
          void this.router.navigate(['/staff']);
        },
        error: () => this.saving.set(false), // the error interceptor has said why
      });
  }
}
