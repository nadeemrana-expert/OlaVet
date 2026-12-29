import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { StoreService } from '../../../core/services/store.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { StoreWithInventory } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { StockEditorComponent } from '../stock-editor/stock-editor.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';

@Component({
  selector: 'app-store-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, RouterLink, LoadingSpinnerComponent, StockEditorComponent],
  template: `
    @if (loading()) {
      <app-loading-spinner />
    } @else if (store(); as store) {
      @if (!isOwnStore()) {
        <a routerLink="/stores" class="back-link">← Back</a>
      }
      <div class="store-header">
        <div>
          <h1>{{ store.storeName }}</h1>
          <p>📍 {{ store.storeAddress }} | 📞 {{ store.contactNumber }}</p>
        </div>
        @if (canOrder() && store.inventory.length) {
          <a [routerLink]="['/stores', store.storeId, 'order']" class="order-btn">
            Order from this pharmacy
          </a>
        }
      </div>
      <h2>{{ canManage() ? 'Stock and prices' : 'Medicines' }}</h2>
      @if (canManage()) {
        <app-stock-editor
          [storeId]="store.storeId"
          [inventory]="store.inventory"
          (stale)="load(store.storeId)"
        />
      } @else {
        <div class="inventory-grid">
          @for (item of store.inventory; track item.inventoryId) {
            <div class="med-card">
              <h4>{{ item.medicineName }}</h4>
              <p class="price">{{ item.price | money }}</p>
              <span class="stock" [class.low]="item.quantity < 10">{{
                item.quantity ? 'Stock: ' + item.quantity : 'Out of stock'
              }}</span>
            </div>
          } @empty {
            <p class="no-data">No medicines listed.</p>
          }
        </div>
      }
    }
  `,
  styles: [
    `
      .store-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 1rem;
        background: #fff;
        border-radius: 12px;
        padding: 1.5rem 2rem;
        margin-bottom: 1.5rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        h1 {
          margin: 0;
        }
        p {
          color: #888;
          margin: 0.25rem 0 0;
        }
      }
      h2 {
        font-size: 1.15rem;
        margin: 0 0 1rem;
      }
      .order-btn {
        padding: 0.55rem 1.25rem;
        border-radius: 8px;
        background: #667eea;
        color: #fff;
        font-weight: 600;
        text-decoration: none;
        white-space: nowrap;
      }
      .inventory-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
        gap: 1rem;
      }
      .med-card {
        background: #fff;
        border-radius: 10px;
        padding: 1.25rem;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
        h4 {
          margin: 0 0 0.5rem;
        }
      }
      .price {
        color: #667eea;
        font-weight: 700;
        font-size: 1.1rem;
        margin: 0 0 0.25rem;
      }
      .stock {
        font-size: 0.8rem;
        color: #48bb78;
        &.low {
          color: #e53e3e;
        }
      }
      .no-data {
        color: #aaa;
        text-align: center;
        padding: 2rem;
      }
    `,
  ],
})
export class StoreDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly storeService = inject(StoreService);
  private readonly auth = inject(AuthService);

  protected readonly store = signal<StoreWithInventory | null>(null);
  protected readonly loading = signal(true);
  /** Its manager, and admins; the API checks the same. */
  protected readonly canManage = computed(
    () =>
      this.auth.hasPermission(Permissions.StoresUpdate) &&
      (this.auth.hasRole(RoleNames.Admin) || this.isOwnStore()),
  );
  protected readonly canOrder = computed(
    () =>
      this.auth.hasRole(RoleNames.PetOwner) && this.auth.hasPermission(Permissions.OrdersCreate),
  );
  /** The manager's own pharmacy: their menu opens it directly, so there is no list to go back to. */
  protected readonly isOwnStore = computed(() => {
    const ownStoreId = this.auth.currentUser()?.storeId;
    return ownStoreId != null && ownStoreId === this.store()?.storeId;
  });

  ngOnInit(): void {
    this.load(Number(this.route.snapshot.paramMap.get('id')));
  }

  protected load(id: number): void {
    this.storeService.getWithInventory(id).subscribe({
      next: (s) => {
        this.store.set(s);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
