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
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

@Component({
  selector: 'app-store-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    RouterLink,
    LoadingSpinnerComponent,
    StockEditorComponent,
    IconComponent,
    StarsComponent,
  ],
  template: `
    @if (loading()) {
      <app-loading-spinner />
    } @else if (store(); as store) {
      @if (!isOwnStore()) {
        <a routerLink="/stores" class="back-link"><app-icon name="back" [size]="16" /> Back</a>
      }
      <div class="page-header">
        <div>
          <h1>{{ store.storeName }}</h1>
          <p class="subtitle place">
            <span><app-icon name="pin" [size]="15" /> {{ store.storeAddress }}</span>
            <span><app-icon name="phone" [size]="15" /> {{ store.contactNumber }}</span>
            @if (store.openingTime && store.closingTime) {
              <span
                ><app-icon name="clock" [size]="15" /> {{ store.openingTime }} to
                {{ store.closingTime }}</span
              >
            }
            <app-stars [rating]="store.averageRating" [count]="store.reviewCount" />
          </p>
        </div>
        @if (canOrder() && store.inventory.length) {
          <a [routerLink]="['/stores', store.storeId, 'order']" class="btn btn-primary">
            <app-icon name="bag" /> Order from this pharmacy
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
        <div class="table-card">
          <table>
            <thead>
              <tr>
                <th>Medicine</th>
                <th>Prescription</th>
                <th class="num">Price</th>
                <th>In stock</th>
              </tr>
            </thead>
            <tbody>
              @for (item of store.inventory; track item.inventoryId) {
                <tr class="med-card">
                  <td>
                    {{ item.medicineName }} <small>{{ item.mg ? item.mg + ' mg' : '' }}</small>
                  </td>
                  <td>{{ item.requiresPrescription ? 'Required' : 'Not needed' }}</td>
                  <td class="num">{{ item.price | money }}</td>
                  <td>
                    @if (item.quantity === 0) {
                      <span class="badge">Out of stock</span>
                    } @else if (item.quantity < 10) {
                      <span class="badge badge-warning">Only {{ item.quantity }} left</span>
                    } @else {
                      {{ item.quantity }}
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4">No medicines listed.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    }
  `,
  styles: [
    `
      .place {
        display: flex;
        flex-wrap: wrap;
        gap: 0.1rem 1.25rem;

        > span {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
      }
      h2 {
        margin-bottom: 0.9rem;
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
