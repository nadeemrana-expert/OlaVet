import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { VetService } from '../../../core/services/vet.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { PagedResult, Vet } from '../../../core/models';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

interface VetPage {
  vets: Vet[];
  /** Null for search results, which aren't paged. */
  page: PagedResult<Vet> | null;
}

@Component({
  selector: 'app-vet-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    RouterLink,
    PaginationComponent,
    SearchBoxComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    AvatarComponent,
    IconComponent,
    StarsComponent,
  ],
  templateUrl: './vet-list.component.html',
})
export class VetListComponent {
  private readonly vetService = inject(VetService);
  private readonly auth = inject(AuthService);

  protected readonly pageSize = 10;
  protected readonly searchTerm = signal('');
  protected readonly currentPage = signal(1);

  protected readonly loading = signal(true);
  protected readonly vets = signal<Vet[]>([]);
  protected readonly result = signal<PagedResult<Vet> | null>(null);
  protected readonly canManage = computed(() => this.auth.hasPermission(Permissions.VetsCreate));
  protected readonly canBook = computed(() => this.auth.hasRole(RoleNames.PetOwner));

  constructor() {
    // Reloads whenever the search or the page changes. switchMap drops the request still in flight, so a
    // slow answer to an old query can't overwrite a newer one.
    toObservable(computed(() => ({ term: this.searchTerm(), page: this.currentPage() })))
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(({ term, page }) => this.fetch(term, page)),
        takeUntilDestroyed(),
      )
      .subscribe(({ vets, page }) => {
        this.vets.set(vets);
        this.result.set(page);
        this.loading.set(false);
      });
  }

  protected onSearch(term: string): void {
    this.searchTerm.set(term);
    this.currentPage.set(1);
  }

  private fetch(term: string, page: number) {
    const request = term
      ? this.vetService.search(term).pipe(map((vets): VetPage => ({ vets, page: null })))
      : this.vetService
          .getAll({ page, pageSize: this.pageSize })
          .pipe(map((result): VetPage => ({ vets: result.items, page: result })));
    // The error interceptor has already shown a toast; show the empty state rather than spin forever.
    return request.pipe(catchError(() => of<VetPage>({ vets: [], page: null })));
  }
}
