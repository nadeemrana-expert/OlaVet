import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { pageTitle } from '../../../core/page-title.strategy';
import { AuthService } from '../../../core/services/auth.service';
import { PetService } from '../../../core/services/pet.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { PetRowsComponent } from '../../../shared/components/pet-rows/pet-rows.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { load } from '../../../shared/load';
import { petAge } from '../../../shared/pet';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { urlFilters } from '../../../shared/url-filters';
import { SPECIES } from '../species';

/** An owner with more pets than this gets a search for them. */
const A_HANDFUL = 8;

/** An owner's pets, a vet's patients, or every pet there is for an admin. */
@Component({
  selector: 'app-pet-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    PaginationComponent,
    PetAvatarComponent,
    PetRowsComponent,
    SearchBoxComponent,
    WhenPipe,
  ],
  templateUrl: './pet-list.component.html',
  styleUrl: './pet-list.component.scss',
})
export class PetListComponent {
  private readonly petService = inject(PetService);
  private readonly auth = inject(AuthService);
  private readonly searchBox = viewChild(SearchBoxComponent);

  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isVet = this.auth.hasRole(RoleNames.Vet);
  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly canAdd = this.auth.hasPermission(Permissions.PetsCreate);
  protected readonly title = this.isVet ? 'Patients' : 'Pets';
  protected readonly allSpecies = SPECIES;
  protected readonly age = petAge;

  protected readonly filters = urlFilters({ search: '', species: '', page: 1 });
  protected readonly filtered = computed(
    () => !!this.filters.value().search || !!this.filters.value().species,
  );
  protected readonly pets = load(this.filters.value, ({ page, ...filter }) =>
    this.petService.getAll(page, 20, filter),
  );
  /** Once it is there it stays, also while the last letter in it is deleted. */
  protected readonly searchable = linkedSignal<boolean, boolean>({
    source: () =>
      !this.isOwner || this.filtered() || (this.pets.value()?.totalCount ?? 0) > A_HANDFUL,
    computation: (needed, before) => needed || !!before?.value,
  });

  constructor() {
    pageTitle(() => this.title);
  }

  protected clearFilters(): void {
    this.searchBox()?.clear();
    this.filters.set({ search: '', species: '' });
  }
}
