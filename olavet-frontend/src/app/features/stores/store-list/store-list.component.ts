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

@Component({
  selector: 'app-store-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SearchBoxComponent, LoadingSpinnerComponent, EmptyStateComponent],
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
      <app-empty-state icon="💊" title="No pharmacies found" />
    } @else {
      <div class="store-grid">
        @for (s of stores(); track s.storeId) {
          <div class="store-card">
            <div class="store-icon" aria-hidden="true">💊</div>
            <h3>
              <a [routerLink]="[s.storeId]">{{ s.storeName }}</a>
            </h3>
            <p class="location">📍 {{ s.storeAddress }}</p>
            <p class="contact">📞 {{ s.contactNumber }}</p>
            <a [routerLink]="[s.storeId]" class="view-btn">View medicines →</a>
          </div>
        }
      </div>
    }
  `,
  styles: [
    `
      .toolbar {
        margin-bottom: 1.25rem;
      }
      .store-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: 1.25rem;
      }
      .store-card {
        background: #fff;
        border-radius: 12px;
        padding: 1.5rem;
        text-align: center;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        transition: transform 0.15s;
        &:hover {
          transform: translateY(-3px);
        }
      }
      .store-icon {
        font-size: 2.5rem;
        margin-bottom: 0.5rem;
      }
      h3 a {
        color: #333;
        text-decoration: none;
        &:hover {
          color: #667eea;
        }
      }
      .location,
      .contact {
        margin: 0.25rem 0;
        font-size: 0.85rem;
        color: #888;
      }
      .view-btn {
        display: inline-block;
        margin-top: 0.75rem;
        color: #667eea;
        font-size: 0.85rem;
        text-decoration: none;
        &:hover {
          text-decoration: underline;
        }
      }
    `,
  ],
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
