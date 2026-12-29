import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PetService } from '../../../core/services/pet.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AuthService } from '../../../core/services/auth.service';
import { RoleNames } from '../../../core/constants/permissions';
import { Pet, UpdatePetRequest } from '../../../core/models';
import { SPECIES } from '../species';
import { IconComponent } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-pet-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, IconComponent],
  templateUrl: './pet-form.component.html',
})
export class PetFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly petService = inject(PetService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthService);

  protected readonly species = SPECIES;
  /** yyyy-MM-dd in the browser's time zone, for the date input's max. */
  protected readonly today = localDate(new Date());
  protected readonly petId = signal<number | null>(null);
  protected readonly saving = signal(false);
  /** The signed-in owner's own id: owners add pets only for themselves, so they aren't asked for it. */
  protected readonly ownOwnerId = computed(() =>
    this.auth.hasRole(RoleNames.Admin) ? null : (this.auth.currentUser()?.petOwnerId ?? null),
  );

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    species: ['', Validators.required],
    breed: ['', Validators.maxLength(100)],
    // Age is derived by the API from the date of birth, so only the date is edited.
    dateOfBirth: [''],
    petWeight: this.fb.control<number | null>(null, Validators.min(0)),
    color: [''],
    gender: ['', Validators.required],
    petOwnerId: this.fb.control<number | null>(null, [Validators.required, Validators.min(1)]),
  });

  ngOnInit(): void {
    const ownerId = this.ownOwnerId();
    if (ownerId !== null) {
      this.form.controls.petOwnerId.setValue(ownerId);
    }
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.petId.set(Number(id));
    // A pet can't move to another owner, so the owner isn't editable.
    this.form.controls.petOwnerId.disable();
    this.petService.getById(Number(id)).subscribe((pet) => this.fill(pet));
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const details: UpdatePetRequest = {
      name: v.name.trim(),
      species: v.species,
      breed: v.breed.trim() || undefined,
      dateOfBirth: v.dateOfBirth || undefined,
      petWeight: v.petWeight ?? undefined,
      color: v.color.trim() || undefined,
      gender: v.gender,
    };
    const id = this.petId();
    const op =
      id === null
        ? this.petService.create({ ...details, petOwnerId: v.petOwnerId ?? 0 })
        : this.petService.update(id, details);

    this.saving.set(true);
    op.subscribe({
      next: () => {
        this.notify.success(id === null ? 'Pet created!' : 'Pet updated!');
        this.router.navigate(['/pets']);
      },
      error: () => this.saving.set(false),
    });
  }

  private fill(pet: Pet): void {
    this.form.setValue({
      name: pet.name,
      species: pet.species,
      breed: pet.breed ?? '',
      dateOfBirth: pet.dateOfBirth ?? '',
      petWeight: pet.petWeight ?? null,
      color: pet.color ?? '',
      gender: pet.gender ?? '',
      petOwnerId: pet.petOwnerId,
    });
  }
}

function localDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
