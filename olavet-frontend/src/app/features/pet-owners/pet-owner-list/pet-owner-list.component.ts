import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions } from '../../../core/constants/permissions';
import { PagedResult, PetOwner } from '../../../core/models';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';

interface OwnerPage {
  owners: PetOwner[];
  /** Null for search results, which aren't paged. */
  page: PagedResult<PetOwner> | null;
}

@Component({
  selector: 'app-pet-owner-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CurrencyPipe,
    RouterLink,
    PaginationComponent,
    SearchBoxComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>Pet Owners</h1>
        <p class="subtitle">Manage registered pet owners</p>
      </div>
      @if (canCreate()) {
        <a routerLink="new" class="btn btn-primary">+ Add Owner</a>
      }
    </div>
    <div class="toolbar">
      <app-search-box placeholder="Search owners…" (searchChange)="onSearch($event)" />
    </div>
    @if (loading()) {
      <app-loading-spinner message="Loading owners…" />
    } @else if (owners().length === 0) {
      <app-empty-state icon="👤" title="No owners found" />
    } @else {
      <div class="table-card">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Phone</th>
              @if (canOpen()) {
                <th>Balance</th>
                <th><span class="sr-only">Actions</span></th>
              }
            </tr>
          </thead>
          <tbody>
            @for (o of owners(); track o.petOwnerId) {
              <tr>
                <td>
                  @if (canOpen()) {
                    <a [routerLink]="[o.petOwnerId]">{{ o.ownerName }}</a>
                  } @else {
                    {{ o.ownerName }}
                  }
                </td>
                <td>{{ o.email }}</td>
                <td>{{ o.contactNumber }}</td>
                @if (canOpen()) {
                  <td>{{ o.wallet | currency }}</td>
                  <td><a [routerLink]="[o.petOwnerId]" class="btn-sm">View</a></td>
                }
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
  styles: [
    `
      .page-header {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        margin-bottom: 1.5rem;
        h1 {
          margin: 0;
          font-size: 1.6rem;
        }
        .subtitle {
          color: #888;
          font-size: 0.9rem;
        }
      }
      .toolbar {
        margin-bottom: 1.25rem;
      }
      .btn {
        padding: 0.55rem 1.25rem;
        border: none;
        border-radius: 8px;
        font-weight: 600;
        font-size: 0.9rem;
        cursor: pointer;
        text-decoration: none;
        &-primary {
          background: #667eea;
          color: #fff;
        }
      }
      .table-card {
        background: #fff;
        border-radius: 12px;
        overflow: hidden;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
      }
      table {
        width: 100%;
        border-collapse: collapse;
      }
      th {
        text-align: left;
        padding: 0.75rem 1rem;
        font-size: 0.85rem;
        color: #888;
        background: #fafbfc;
        border-bottom: 1px solid #eee;
      }
      td {
        padding: 0.75rem 1rem;
        font-size: 0.9rem;
        color: #333;
        border-bottom: 1px solid #f7f7f7;
        a {
          color: #667eea;
          text-decoration: none;
          font-weight: 500;
        }
      }
      tr:hover td {
        background: #fafbfe;
      }
      .btn-sm {
        padding: 0.3rem 0.8rem;
        background: #f0f4ff;
        color: #667eea;
        border-radius: 6px;
        font-size: 0.8rem;
        text-decoration: none;
      }
    `,
  ],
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
  // Vets may look owners up (name and contact) but not open them: the API keeps an owner's details, pets
  // and wallet to admins (petowners.read).
  protected readonly canOpen = computed(() => this.auth.hasPermission(Permissions.PetOwnersRead));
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
