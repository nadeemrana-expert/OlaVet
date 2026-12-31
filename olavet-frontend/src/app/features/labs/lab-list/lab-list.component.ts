import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { AuthService } from '../../../core/services/auth.service';
import { LabService } from '../../../core/services/lab.service';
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
import { address } from '../../../shared/text';
import { urlFilters } from '../../../shared/url-filters';

/** For owners the labs to choose from, for admins a table to look one up in. */
@Component({
  selector: 'app-lab-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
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
      <h1>Labs</h1>
      @if (isAdmin) {
        <a routerLink="new" class="btn btn-primary"><app-icon name="plus" /> Add a lab</a>
      }
    </div>

    @if (isLong()) {
      <div class="toolbar">
        <app-search-box
          placeholder="Name, area or specialization"
          [value]="filters.value().search"
          (searchChange)="filters.set({ search: $event.trim() })"
        />
      </div>
    }

    @if (list.value(); as page) {
      @if (!page.items.length && !filters.value().search) {
        <app-empty-state
          icon="lab"
          title="No labs yet"
          message="They appear here once the clinic has added one."
        />
      } @else if (!page.items.length) {
        <app-empty-state icon="search" title="Nothing matches" message="No lab fits this search.">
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
                <th>Specialization</th>
                <th>Address</th>
                <th>Rating</th>
                <th class="num">Discount</th>
                <th><span class="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              @for (lab of page.items; track lab.labId) {
                <tr>
                  <td class="row-title">
                    <a [routerLink]="[lab.labId]">{{ lab.labName }}</a>
                    @if (!lab.isActive) {
                      <app-status value="Closed" />
                    }
                    <small>{{ lab.contactNumber }}</small>
                  </td>
                  <td data-label="Specialization">{{ lab.specialization }}</td>
                  <td data-label="Address">{{ address(lab.labAddress) }}</td>
                  <td data-label="Rating">
                    <app-stars [rating]="lab.averageRating" [count]="lab.reviewCount" />
                  </td>
                  <td data-label="Discount" class="num">
                    {{ lab.discount ? lab.discount + '%' : 'None' }}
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
      <app-load-state [of]="list" what="Labs" />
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
export class LabListComponent {
  private readonly labs = inject(LabService);

  protected readonly isAdmin = inject(AuthService).hasRole(RoleNames.Admin);
  protected readonly address = address;

  protected readonly filters = urlFilters({ search: '', page: 1 });
  protected readonly list = load(
    () => this.filters.value(),
    ({ search, page }) =>
      search ? this.labs.search(search).pipe(map(onOnePage)) : this.labs.getAll(page, 20),
  );
  protected readonly isLong = isLong(this.list, () => !!this.filters.value().search);

  protected readonly places = computed(
    () =>
      this.list.value()?.items.map((lab): Place => ({
        ...lab,
        id: lab.labId,
        name: lab.labName,
        about: lab.specialization,
        address: lab.labAddress,
        note: lab.discount ? `${lab.discount}% off` : '',
      })) ?? [],
  );
}
