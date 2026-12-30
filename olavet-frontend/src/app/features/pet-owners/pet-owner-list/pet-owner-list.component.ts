import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, map } from 'rxjs';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { PagedResult, PetOwner } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { load } from '../../../shared/load';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { urlFilters } from '../../../shared/url-filters';
import { ownersTitle } from '../owners-title';

interface Found {
  items: PetOwner[];
  /** A search is answered without pages, by this many at most: `searchLimit`. */
  page?: PagedResult<PetOwner>;
}

/** To look an owner up: any of them for an admin, their own clients for a vet. */
@Component({
  selector: 'app-pet-owner-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    PaginationComponent,
    SearchBoxComponent,
    MoneyPipe,
    WhenPipe,
  ],
  templateUrl: './pet-owner-list.component.html',
  styleUrl: './pet-owner-list.component.scss',
})
export class PetOwnerListComponent {
  private readonly owners = inject(PetOwnerService);
  private readonly auth = inject(AuthService);

  protected readonly title = ownersTitle();
  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly canAdd = this.auth.hasPermission(Permissions.PetOwnersCreate);

  protected readonly searchLimit = 50;
  protected readonly filters = urlFilters({ search: '', page: 1 });
  protected readonly list = load(
    () => this.filters.value(),
    ({ search, page }): Observable<Found> =>
      search
        ? this.owners.search(search).pipe(map((items) => ({ items })))
        : this.owners.getAll(page, 20).pipe(map((page) => ({ items: page.items, page }))),
  );
}
