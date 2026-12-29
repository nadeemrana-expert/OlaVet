import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { PagedResult, PetOwner } from '../../../core/models';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';

interface OwnerPage {
  owners: PetOwner[];
  /** Null for search results, which aren't paged. */
  page: PagedResult<PetOwner> | null;
}

@Component({
  selector: 'app-pet-owner-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    RouterLink,
    PaginationComponent,
    SearchBoxComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    IconComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>{{ isAdmin() ? 'Pet Owners' : 'My Clients' }}</h1>
        <p class="subtitle">
          {{ isAdmin() ? 'All registered pet owners' : 'Owners of the pets you treat' }}
        </p>
      </div>
      @if (canCreate()) {
        <a routerLink="new" class="btn btn-primary"><app-icon name="plus" /> Add owner</a>
      }
    </div>
    <div class="toolbar">
      <app-search-box placeholder="Search by name or email…" (searchChange)="onSearch($event)" />
    </div>
    @if (loading()) {
      <app-loading-spinner message="Loading owners…" />
    } @else if (owners().length === 0) {
      <app-empty-state icon="users" title="No owners found" />
    } @else {
      <div class="table-card stack">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              @if (isAdmin()) {
                <th class="num">Balance</th>
              }
              <th><span class="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            @for (o of owners(); track o.petOwnerId) {
              <tr>
                <td>
                  <a [routerLink]="[o.petOwnerId]">{{ o.ownerName }}</a>
                </td>
                <td data-label="Email">{{ o.email }}</td>
                <td data-label="Phone">{{ o.contactNumber }}</td>
                @if (isAdmin()) {
                  <td class="num" data-label="Balance">{{ o.wallet | money }}</td>
                }
                <td>
                  <a [routerLink]="[o.petOwnerId]" class="btn-sm"
                    >Open<span class="sr-only"> {{ o.ownerName }}</span></a
                  >
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (result(); as page) {
        <app-pagination
          [currentPage]="page.page"
          [totalPages]="page.totalPages"
          [totalCount]="page.totalCount"
          (pageChange)="currentPage.set($event)"
        />
      }
    }
  `,
})
export class PetOwnerListComponent {
  private readonly ownerService = inject(PetOwnerService);
  private readonly auth = inject(AuthService);

  protected readonly pageSize = 10;
  protected readonly searchTerm = signal('');
  protected readonly currentPage = signal(1);

  protected readonly loading = signal(true);
  protected readonly owners = signal<PetOwner[]>([]);
  protected readonly result = signal<PagedResult<PetOwner> | null>(null);
  /** Vets get their clients, without the wallet balance (the API leaves it out). */
  protected readonly isAdmin = computed(() => this.auth.hasRole(RoleNames.Admin));
  protected readonly canCreate = computed(() =>
    this.auth.hasPermission(Permissions.PetOwnersCreate),
  );

  constructor() {
    // switchMap drops the request still in flight, so a slow answer to an old query can't overwrite a newer one.
    toObservable(computed(() => ({ term: this.searchTerm(), page: this.currentPage() })))
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(({ term, page }) => this.fetch(term, page)),
        takeUntilDestroyed(),
      )
      .subscribe(({ owners, page }) => {
        this.owners.set(owners);
        this.result.set(page);
        this.loading.set(false);
      });
  }

  protected onSearch(term: string): void {
    this.searchTerm.set(term.trim());
    this.currentPage.set(1);
  }

  private fetch(term: string, page: number) {
    // An empty search goes back to the paged list (it used to search for "").
    const request = term
      ? this.ownerService.search(term).pipe(map((owners): OwnerPage => ({ owners, page: null })))
      : this.ownerService
          .getAll(page, this.pageSize)
          .pipe(map((result): OwnerPage => ({ owners: result.items, page: result })));
    return request.pipe(catchError(() => of<OwnerPage>({ owners: [], page: null })));
  }
}
