import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { PetService } from '../../../core/services/pet.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { PagedResult, Pet } from '../../../core/models';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SPECIES } from '../species';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { IconComponent, speciesIcon } from '../../../shared/components/icon/icon.component';

@Component({
  selector: 'app-pet-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    PaginationComponent,
    SearchBoxComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    ConfirmDialogComponent,
    AvatarComponent,
    IconComponent,
  ],
  templateUrl: './pet-list.component.html',
  styleUrl: './pet-list.component.scss',
})
export class PetListComponent {
  private readonly petService = inject(PetService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);

  protected readonly species = SPECIES;
  protected readonly pageSize = 10;
  protected readonly currentPage = signal(1);
  protected readonly speciesFilter = signal('');
  protected readonly searchTerm = signal('');
  /** Bumped to load the same page again (after a delete). */
  private readonly reloads = signal(0);

  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<Pet> | null>(null);
  protected readonly pets = computed(() => this.result()?.items ?? []);
  protected readonly filtered = computed(() => !!this.searchTerm() || !!this.speciesFilter());
  protected readonly pendingDelete = signal<Pet | null>(null);

  protected readonly canCreate = computed(() => this.auth.hasPermission(Permissions.PetsCreate));
  protected readonly canBook = computed(() => this.auth.hasRole(RoleNames.PetOwner));
  protected readonly icon = speciesIcon;
  protected readonly canUpdate = computed(() => this.auth.hasPermission(Permissions.PetsUpdate));
  protected readonly canDelete = computed(() => this.auth.hasPermission(Permissions.PetsDelete));

  /** The API returns the pets each role is connected to; the page says which those are. */
  protected readonly heading = computed(() => {
    if (this.auth.hasRole(RoleNames.Vet)) {
      return {
        title: 'My Patients',
        subtitle: 'Pets you have seen or are booked to see',
        empty: 'A pet appears here once it has an appointment with you.',
      };
    }
    if (this.auth.hasRole(RoleNames.PetOwner)) {
      return {
        title: 'My Pets',
        subtitle: 'Your pets, their details and medical history',
        empty: 'Add your first pet to book appointments for it.',
      };
    }
    return { title: 'Pets', subtitle: 'All registered pets', empty: 'No pets are registered yet.' };
  });

  constructor() {
    // switchMap drops the request still in flight, so a slow answer to an old filter or page can't
    // overwrite a newer one.
    toObservable(
      computed(() => ({
        search: this.searchTerm(),
        species: this.speciesFilter(),
        page: this.currentPage(),
        reload: this.reloads(),
      })),
    )
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(({ search, species, page }) =>
          // The error interceptor has already shown a toast; show the empty state rather than spin forever.
          this.petService
            .getAll(page, this.pageSize, { search, species })
            .pipe(catchError(() => of<PagedResult<Pet> | null>(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.result.set(result);
        this.loading.set(false);
      });
  }

  /** "Female, 4 years, 10.9 kg": what is known, in that order. */
  protected about(pet: Pet): string {
    const age = pet.age ?? null;
    return [
      pet.gender,
      age === null ? null : age === 0 ? 'under a year' : `${age} ${age === 1 ? 'year' : 'years'}`,
      pet.petWeight ? `${pet.petWeight} kg` : null,
    ]
      .filter(Boolean)
      .join(', ');
  }

  protected onSearch(term: string): void {
    this.searchTerm.set(term.trim());
    this.currentPage.set(1);
  }

  protected onSpeciesFilter(event: Event): void {
    this.speciesFilter.set((event.target as HTMLSelectElement).value);
    this.currentPage.set(1);
  }

  protected confirmDelete(): void {
    const pet = this.pendingDelete();
    this.pendingDelete.set(null);
    if (!pet) return;
    this.petService.delete(pet.petId).subscribe({
      next: () => {
        this.notify.success(`${pet.name} removed`);
        this.reloads.update((n) => n + 1);
      },
      error: () => undefined, // the error interceptor has shown a toast
    });
  }
}
