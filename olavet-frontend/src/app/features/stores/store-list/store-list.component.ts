import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { AuthService } from '../../../core/services/auth.service';
import { StoreService } from '../../../core/services/store.service';
import { formatOpening } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import {
  Place,
  PlaceRowsComponent,
} from '../../../shared/components/place-rows/place-rows.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';
import { StatusComponent } from '../../../shared/components/status/status.component';
import { load } from '../../../shared/load';
import { isLong, onOnePage } from '../../../shared/paged';
import { ClockPipe } from '../../../shared/pipes/clock.pipe';
import { address } from '../../../shared/text';
import { urlFilters } from '../../../shared/url-filters';

/** For owners the pharmacies to order from, for admins a table to look one up in. */
@Component({
  selector: 'app-store-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ClockPipe,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    PaginationComponent,
    PlaceRowsComponent,
    SearchBoxComponent,
    StarsComponent,
    StatusComponent,
  ],
  template: `
    <div class="page-header">
      <h1>Pharmacies</h1>
      @if (isAdmin) {
        <a routerLink="new" class="btn btn-primary"><app-icon name="plus" /> Add a pharmacy</a>
      }
    </div>

    @if (isLong()) {
      <div class="toolbar">
        <app-search-box
          placeholder="Name or area"
          [value]="filters.value().search"
          (searchChange)="filters.set({ search: $event.trim() })"
        />
      </div>
    }

    @if (list.value(); as page) {
      @if (!page.items.length && !filters.value().search) {
        <app-empty-state
          icon="pill"
          title="No pharmacies yet"
          message="They appear here once the clinic has added one."
        />
      } @else if (!page.items.length) {
        <app-empty-state
          icon="search"
          title="Nothing matches"
          message="No pharmacy fits this search."
        >
          <button type="button" class="btn btn-outline" (click)="filters.set({ search: '' })">
            Clear the search
          </button>
        </app-empty-state>
      } @else if (isAdmin) {
        <div class="table linked stack" [class.stale]="list.loading()">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Address</th>
                <th>Hours</th>
                <th>Rating</th>
                <th><span class="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              @for (store of page.items; track store.storeId) {
                <tr>
                  <td class="row-title">
                    <a [routerLink]="[store.storeId]">{{ store.storeName }}</a>
                    @if (!store.isActive) {
                      <app-status value="Closed" />
                    }
                    <small>{{ store.contactNumber }}</small>
                  </td>
                  <td data-label="Address">{{ address(store.storeAddress) }}</td>
                  <td data-label="Hours">
                    @if (store.openingTime && store.closingTime) {
                      {{ store.openingTime | clock }} to {{ store.closingTime | clock }}
                    }
                  </td>
                  <td data-label="Rating">
                    <app-stars [rating]="store.averageRating" [count]="store.reviewCount" />
                  </td>
                  <td><app-icon class="go" name="right" /></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <app-place-rows [class.stale]="list.loading()" [places]="places()" />
      }
      <app-pagination [page]="page" (pageChange)="filters.set({ page: $event })" />
    } @else {
      <app-load-state [of]="list" what="Pharmacies" />
    }
  `,
  styles: `
    /* On a phone the cell itself keeps them apart. */
    @media (min-width: 641px) {
      app-status {
        margin-left: 0.9rem;
      }
    }
  `,
})
export class StoreListComponent {
  private readonly stores = inject(StoreService);
  private readonly now = inject(Clock).now;

  protected readonly isAdmin = inject(AuthService).hasRole(RoleNames.Admin);
  protected readonly address = address;

  protected readonly filters = urlFilters({ search: '', page: 1 });
  protected readonly list = load(
    () => this.filters.value(),
    ({ search, page }) =>
      search ? this.stores.search(search).pipe(map(onOnePage)) : this.stores.getAll(page, 20),
  );
  protected readonly isLong = isLong(this.list, () => !!this.filters.value().search);

  protected readonly places = computed(
    () =>
      this.list.value()?.items.map((store): Place => ({
        ...store,
        id: store.storeId,
        name: store.storeName,
        about: formatOpening(store, this.now()),
        address: store.storeAddress,
      })) ?? [],
  );
}
