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
import { ActivatedRoute, ParamMap, Router, RouterLink } from '@angular/router';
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

  /** From the address: the vet just added, or the lab or pharmacy whose page this was opened from. */
  private readonly asked = askedFor(inject(ActivatedRoute).snapshot.queryParamMap);
  /** Where this was opened from: back there, too. */
  protected readonly back =
    this.asked?.role === 'LabTechnician'
      ? ['/labs', this.asked.id]
      : this.asked?.role === 'StoreManager'
        ? ['/stores', this.asked.id]
        : ['/staff'];
  /** From a lab's or a pharmacy's page the link said "a person", so the page does too. */
  protected readonly what = this.back[0] === '/staff' ? 'account' : 'person';
  protected readonly backTo = computed(() => {
    const { role, id } = this.asked ?? {};
    if (!role || role === 'Vet') return 'Staff accounts';
    return this.places.value()?.[role].find((place) => place.id === id)?.name ?? 'Back';
  });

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
      const asked = this.asked;
      if (!asked || !this.places.value()?.[asked.role].some(({ id }) => id === asked.id)) return;
      untracked(() => {
        role.setValue(asked.role);
        entityId.setValue(asked.id);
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
            this.what === 'person' ? 'Person added' : 'Account added',
            `Give ${firstName} the email and the password. They can change it once signed in.`,
          );
          void this.router.navigate(this.back);
        },
        error: () => this.saving.set(false), // the error interceptor has said why
      });
  }
}

/** `?vetId=3`, or `?role=LabTechnician&at=7`. */
function askedFor(query: ParamMap): { role: StaffRole; id: number } | null {
  const role = query.has('vetId')
    ? 'Vet'
    : STAFF_ROLES.find(({ value }) => value === query.get('role'))?.value;
  const id = Number(query.get('vetId') ?? query.get('at'));
  return role && id ? { role, id } : null;
}
