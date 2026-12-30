import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { tap } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { Pet, UpdatePetRequest } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { PetService } from '../../../core/services/pet.service';
import { clinicDay } from '../../../shared/clinic-time';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { Finders, ownerOption } from '../../../shared/components/picker/finders';
import { PickerComponent, PickerOption } from '../../../shared/components/picker/picker.component';
import { load } from '../../../shared/load';
import { petFacts } from '../../../shared/pet';
import { SPECIES } from '../species';

const UNKNOWN = 'Not known';

/** Adds a pet or changes one. It is drawn beside the form in the species and the colours that are typed. */
@Component({
  selector: 'app-pet-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    IconComponent,
    LoadStateComponent,
    PetAvatarComponent,
    PickerComponent,
  ],
  templateUrl: './pet-form.component.html',
  styleUrl: './pet-form.component.scss',
})
export class PetFormComponent {
  private readonly petService = inject(PetService);
  private readonly ownerService = inject(PetOwnerService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly route = inject(ActivatedRoute).snapshot;

  private readonly id = Number(this.route.paramMap.get('id'));
  private readonly ownerId = Number(this.route.queryParamMap.get('ownerId'));
  /** Owners add pets for themselves, an admin for someone. A pet never moves to another owner. */
  protected readonly asksOwner = !this.id && this.auth.hasRole(RoleNames.Admin);
  protected readonly find = inject(Finders);
  protected readonly today = clinicDay();
  protected readonly sexes = ['Male', 'Female', UNKNOWN];
  protected readonly saving = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    owner: [null as PickerOption | null, this.asksOwner ? Validators.required : []],
    name: ['', [Validators.required, Validators.pattern(/\S/)]],
    species: ['', Validators.required],
    breed: [''],
    color: [''],
    gender: ['', Validators.required],
    dateOfBirth: [
      '',
      ({ value }: AbstractControl<string>) => (value > this.today ? { future: true } : null),
    ],
    petWeight: [null as number | null, [Validators.min(0.01), Validators.max(500)]],
  });
  protected readonly f = this.form.controls;

  /** The one to change, or nothing when adding. */
  protected readonly pet = this.id
    ? load(() => this.petService.getById(this.id).pipe(tap((pet) => this.fill(pet))))
    : undefined;
  /** The one it is added for, when their page led here. */
  private readonly owner =
    this.asksOwner && this.ownerId
      ? load(() =>
          this.ownerService
            .getById(this.ownerId)
            .pipe(tap((owner) => this.f.owner.setValue(ownerOption(owner)))),
        )
      : undefined;

  protected readonly back = computed((): { to: (string | number)[]; name: string } => {
    if (this.id) return { to: ['/pets', this.id], name: this.pet?.value()?.name ?? 'Pet' };
    if (!this.owner) return { to: ['/pets'], name: 'Pets' };
    return { to: ['/pet-owners', this.ownerId], name: this.owner.value()?.ownerName ?? 'Owner' };
  });

  protected readonly draft = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly facts = computed(() => {
    const { species = '', breed, gender, dateOfBirth, petWeight } = this.draft();
    return petFacts({
      species,
      breed,
      gender: gender === UNKNOWN ? undefined : gender,
      dateOfBirth: this.f.dateOfBirth.valid ? dateOfBirth : undefined,
      petWeight: petWeight ?? undefined,
    });
  });
  /** Also the one a pet already has, should it be another. */
  protected readonly species = computed(() => {
    const { species } = this.pet?.value() ?? {};
    return [...new Set([...SPECIES, ...(species ? [species] : [])])];
  });
  protected readonly breedLabel = computed(() => {
    if (this.draft().species === 'Other') return 'What animal is it?';
    return this.draft().species === 'Bird' ? 'Kind of bird' : 'Breed';
  });

  constructor() {
    pageTitle(() => this.pet?.value() && `Edit ${this.pet.value()?.name}`);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host
        .querySelector<HTMLElement>('input.ng-invalid, app-picker.ng-invalid input')
        ?.focus();
      return;
    }
    const { owner, ...v } = this.form.getRawValue();
    const details: UpdatePetRequest = {
      name: v.name.trim(),
      species: v.species,
      breed: v.breed.trim() || undefined,
      color: v.color.trim() || undefined,
      gender: v.gender === UNKNOWN ? undefined : v.gender,
      dateOfBirth: v.dateOfBirth || undefined,
      petWeight: v.petWeight ?? undefined,
    };
    const petOwnerId = owner?.id ?? this.auth.currentUser()?.petOwnerId ?? 0;

    this.saving.set(true);
    (this.id
      ? this.petService.update(this.id, details)
      : this.petService.create({ ...details, petOwnerId })
    ).subscribe({
      next: ({ petId, name }) => {
        this.notify.success(this.id ? 'Details saved' : 'Pet added', name);
        // In place of the form, which nobody wants to come Back to.
        void this.router.navigate(['/pets', petId], { replaceUrl: true });
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }

  private fill(pet: Pet): void {
    this.form.patchValue({
      ...pet,
      breed: pet.breed ?? '',
      color: pet.color ?? '',
      gender: pet.gender || UNKNOWN,
      dateOfBirth: pet.dateOfBirth ?? '',
      petWeight: pet.petWeight ?? null,
    });
  }
}
