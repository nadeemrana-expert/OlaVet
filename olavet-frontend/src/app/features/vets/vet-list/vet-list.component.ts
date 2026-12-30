import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { pageTitle } from '../../../core/page-title.strategy';
import { AuthService } from '../../../core/services/auth.service';
import { VetService } from '../../../core/services/vet.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';
import { load } from '../../../shared/load';
import { isLong } from '../../../shared/paged';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { addressLines } from '../../../shared/text';
import { urlFilters } from '../../../shared/url-filters';
import { vetFacts } from '../vet-facts';

/** The orders the API knows. */
const ORDERS = [
  { value: 'name', label: 'By name' },
  { value: 'rating', label: 'Best rated' },
  { value: 'fee', label: 'Lowest fee' },
  { value: 'experience', label: 'Most experienced' },
] as const;

/** For owners a directory to choose a vet from, for admins a table to look one up in. */
@Component({
  selector: 'app-vet-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    MoneyPipe,
    PaginationComponent,
    SearchBoxComponent,
    StarsComponent,
    WhenPipe,
  ],
  templateUrl: './vet-list.component.html',
  styleUrl: './vet-list.component.scss',
})
export class VetListComponent {
  private readonly vets = inject(VetService);
  private readonly auth = inject(AuthService);

  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly canAdd = this.auth.hasPermission(Permissions.VetsCreate);
  protected readonly orders = ORDERS;
  protected readonly facts = vetFacts;
  protected readonly address = addressLines;

  protected readonly filters = urlFilters({
    specialization: '',
    sort: 'name',
    search: '',
    page: 1,
  });
  protected readonly filtered = computed(
    () => !!this.filters.value().specialization || !!this.filters.value().search,
  );
  protected readonly list = load(
    () => ({
      ...this.filters.value(),
      // The API refuses an order it doesn't know, which an old link might ask for.
      sort: ORDERS.find((order) => order.value === this.filters.value().sort)?.value,
    }),
    (query) => this.vets.getAll({ ...query, pageSize: 20 }),
  );
  protected readonly specializations = load(() => this.vets.getSpecializations());
  protected readonly isLong = isLong(this.list, this.filtered);

  constructor() {
    pageTitle(() => (this.isAdmin ? 'Vets' : 'Find a vet'));
  }
}
