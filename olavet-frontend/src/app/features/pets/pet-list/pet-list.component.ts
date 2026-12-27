import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { PetService } from '../../../core/services/pet.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { Permissions } from '../../../core/constants/permissions';
import { PagedResult, Pet } from '../../../core/models';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { SPECIES } from '../species';

interface PetPage {
  pets: Pet[];
  /** Null for a species filter, which isn't paged. */
  page: PagedResult<Pet> | null;
}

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
  /** Narrows the loaded pets by name or breed; the API has no pet search. */
  protected readonly searchTerm = signal('');
  /** Bumped to load the same page again (after a delete). */
  private readonly reloads = signal(0);

  protected readonly loading = signal(true);
  protected readonly pets = signal<Pet[]>([]);
  protected readonly result = signal<PagedResult<Pet> | null>(null);
  protected readonly pendingDelete = signal<Pet | null>(null);

  protected readonly canCreate = computed(() => this.auth.hasPermission(Permissions.PetsCreate));
  protected readonly canUpdate = computed(() => this.auth.hasPermission(Permissions.PetsUpdate));
  protected readonly canDelete = computed(() => this.auth.hasPermission(Permissions.PetsDelete));

  protected readonly visiblePets = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    return term
      ? this.pets().filter(
          (p) => p.name.toLowerCase().includes(term) || p.breed?.toLowerCase().includes(term),
        )
      : this.pets();
  });

  constructor() {
    // switchMap drops the request still in flight, so a slow answer to an old filter or page can't
    // overwrite a newer one.
    toObservable(
      computed(() => ({
        species: this.speciesFilter(),
        page: this.currentPage(),
        reload: this.reloads(),
      })),
    )
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(({ species, page }) => this.fetch(species, page)),
        takeUntilDestroyed(),
      )
      .subscribe(({ pets, page }) => {
        this.pets.set(pets);
        this.result.set(page);
        this.loading.set(false);
      });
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

  private fetch(species: string, page: number) {
    const request = species
      ? this.petService.getBySpecies(species).pipe(map((pets): PetPage => ({ pets, page: null })))
      : this.petService
          .getAll(page, this.pageSize)
          .pipe(map((result): PetPage => ({ pets: result.items, page: result })));
    // The error interceptor has already shown a toast; show the empty state rather than spin forever.
    return request.pipe(catchError(() => of<PetPage>({ pets: [], page: null })));
  }
}
