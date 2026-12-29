import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { StoreService } from '../../../core/services/store.service';
import { AuthService } from '../../../core/services/auth.service';
import { RoleNames } from '../../../core/constants/permissions';
import { Store } from '../../../core/models';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

@Component({
  selector: 'app-store-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    SearchBoxComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    AvatarComponent,
    IconComponent,
    StarsComponent,
  ],
  template: `
    <div class="page-header">
      <div>
        <h1>Pharmacies</h1>
        <p class="subtitle">
          {{ isOwner() ? 'Browse medicines and place an order' : 'All pharmacies and their stock' }}
        </p>
      </div>
    </div>
    <div class="toolbar">
      <app-search-box placeholder="Search pharmacies…" (searchChange)="searchTerm.set($event)" />
    </div>
    @if (loading()) {
      <app-loading-spinner message="Loading pharmacies…" />
    } @else if (stores().length === 0) {
      <app-empty-state icon="pill" title="No pharmacies found" />
    } @else {
      <ul class="rows">
        @for (s of stores(); track s.storeId) {
          <li>
            <app-avatar icon="pill" [size]="50" />
            <div>
              <p class="row-title">
                <a [routerLink]="[s.storeId]">{{ s.storeName }}</a>
              </p>
              <p class="row-meta">
                @if (s.openingTime && s.closingTime) {
                  <span
                    ><app-icon name="clock" [size]="15" /> {{ s.openingTime }} to
                    {{ s.closingTime }}</span
                  >
                }
                <app-stars [rating]="s.averageRating" [count]="s.reviewCount" />
              </p>
              <p class="row-meta">
                <span><app-icon name="pin" [size]="15" /> {{ s.storeAddress }}</span>
                <span><app-icon name="phone" [size]="15" /> {{ s.contactNumber }}</span>
              </p>
            </div>
            <div class="row-end">
              @if (isOwner()) {
                <a
                  class="btn-sm"
                  [routerLink]="[s.storeId, 'order']"
                  [attr.aria-label]="'Order from ' + s.storeName"
                  >Order</a
                >
              } @else {
                <a
                  class="btn-sm"
                  [routerLink]="[s.storeId]"
                  [attr.aria-label]="'Open ' + s.storeName"
                  >Open</a
                >
              }
            </div>
          </li>
        }
      </ul>
    }
  `,
})
export class StoreListComponent {
  private readonly storeService = inject(StoreService);
  private readonly auth = inject(AuthService);

  protected readonly isOwner = computed(() => this.auth.hasRole(RoleNames.PetOwner));

  protected readonly searchTerm = signal('');
  protected readonly stores = signal<Store[]>([]);
  protected readonly loading = signal(true);

  constructor() {
    // An empty search goes back to the full list; switchMap drops a stale request still in flight.
    toObservable(this.searchTerm)
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap((term) =>
          (term
            ? this.storeService.search(term)
            : this.storeService.getAll(1, 50).pipe(map((page) => page.items))
          ).pipe(catchError(() => of<Store[]>([]))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((stores) => {
        this.stores.set(stores);
        this.loading.set(false);
      });
  }
}
