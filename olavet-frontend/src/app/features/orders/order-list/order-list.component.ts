import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { StoreService } from '../../../core/services/store.service';
import { AuthService } from '../../../core/services/auth.service';
import { RoleNames } from '../../../core/constants/permissions';
import { MedicineOrderSummary, PagedResult } from '../../../core/models';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { StatusBadgePipe } from '../../../shared/pipes/status-badge.pipe';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** Medicine orders: the API scopes the list (owners see theirs, store managers their store's, admins all). */
@Component({
  selector: 'app-order-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    DatePipe,
    RouterLink,
    PaginationComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    StatusBadgePipe,
    IconComponent,
  ],
  templateUrl: './order-list.component.html',
})
export class OrderListComponent {
  private readonly storeService = inject(StoreService);
  private readonly auth = inject(AuthService);

  protected readonly pageSize = 10;
  protected readonly currentPage = signal(1);
  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<MedicineOrderSummary> | null>(null);

  // A column that would repeat the user's own name (or pharmacy) on every row is left out.
  protected readonly isOwner = computed(() => this.auth.hasRole(RoleNames.PetOwner));
  protected readonly isManager = computed(() => this.auth.hasRole(RoleNames.StoreManager));
  protected readonly subtitle = computed(() => {
    if (this.isOwner()) return 'Your medicine orders and their delivery';
    return this.isManager()
      ? 'Orders placed at your pharmacy: confirm, dispatch and deliver them'
      : 'Medicine orders at every pharmacy';
  });

  constructor() {
    // Reloads when the page changes; switchMap drops a response to an older page.
    toObservable(this.currentPage)
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap((page) =>
          this.storeService
            .getOrders({ page, pageSize: this.pageSize })
            .pipe(catchError(() => of<PagedResult<MedicineOrderSummary> | null>(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.result.set(result);
        this.loading.set(false);
      });
  }
}
