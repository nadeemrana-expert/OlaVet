import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RoleNames } from '../../../core/constants/permissions';
import { OrderStatus } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { StoreService } from '../../../core/services/store.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { OrderRowsComponent } from '../../../shared/components/order-rows/order-rows.component';
import { OrderStepComponent } from '../../../shared/components/order-rows/order-step.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { statusLabel } from '../../../shared/components/status/status.component';
import { load } from '../../../shared/load';
import { urlFilters } from '../../../shared/url-filters';

/** Medicine orders: those still to arrive, the longest waiting first, and those that did or were cancelled. */
@Component({
  selector: 'app-order-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    EmptyStateComponent,
    LoadStateComponent,
    OrderRowsComponent,
    OrderStepComponent,
    PaginationComponent,
    SearchBoxComponent,
  ],
  templateUrl: './order-list.component.html',
  styles: [
    `
      /* On a line of its own, where its placeholder fits. */
      @media (max-width: 640px) {
        .toolbar app-search-box {
          flex-basis: 100%;
        }
      }
    `,
  ],
})
export class OrderListComponent {
  private readonly stores = inject(StoreService);
  private readonly auth = inject(AuthService);
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);

  protected readonly filters = urlFilters({ when: 'open', status: '', search: '', page: 1 });
  protected readonly open = computed(() => this.filters.value().when !== 'history');
  protected readonly filtered = computed(
    () => !!this.filters.value().status || !!this.filters.value().search,
  );
  /** For staff. An owner's list is short enough to read. */
  protected readonly statuses = computed(() => {
    const statuses: OrderStatus[] = this.open()
      ? ['Pending', 'Confirmed', 'Dispatched']
      : ['Delivered', 'Cancelled'];
    return statuses.map((value) => ({ value, label: statusLabel(value, 'order') }));
  });

  protected readonly list = load(
    () => this.filters.value(),
    ({ when, status, search, page }) =>
      this.stores.getOrders({
        open: when !== 'history',
        status: (status || undefined) as OrderStatus,
        search,
        page,
        pageSize: 20,
      }),
  );
}
