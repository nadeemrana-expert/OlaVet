import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { InventoryItem, OrderStatus } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { StoreService } from '../../../core/services/store.service';
import { Clock } from '../../../shared/clock';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { OrderRowsComponent } from '../../../shared/components/order-rows/order-rows.component';
import { OrderStepComponent } from '../../../shared/components/order-rows/order-step.component';
import { ReviewRowsComponent } from '../../../shared/components/review-rows/review-rows.component';
import { load } from '../../../shared/load';
import { LOW_STOCK, medicineLabel } from '../../../shared/medicine';
import { plural } from '../../../shared/pipes/plural.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** The open orders by what has to be done with them, in the order they pass through. */
const GROUPS: { title: string; status: OrderStatus }[] = [
  { title: 'To confirm', status: 'Pending' },
  { title: 'To pack', status: 'Confirmed' },
  { title: 'On the way', status: 'Dispatched' },
];

/** A pharmacy's day: its open orders, the longest waiting first, each with its next step; and what runs low. */
@Component({
  selector: 'app-store-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    LoadStateComponent,
    OrderRowsComponent,
    OrderStepComponent,
    ReviewRowsComponent,
    WhenPipe,
  ],
  templateUrl: './store-home.component.html',
  styleUrl: './store-home.component.scss',
})
export class StoreHomeComponent {
  private readonly stores = inject(StoreService);
  private readonly dashboard = inject(DashboardService);
  protected readonly storeId = inject(AuthService).currentUser()?.storeId;
  protected readonly now = inject(Clock).now;

  protected readonly orders = load(() => this.stores.getOrders({ open: true, pageSize: 30 }));
  protected readonly groups = computed(() =>
    GROUPS.map(({ title, status }) => ({
      title,
      status,
      orders: this.orders.value()?.items.filter((order) => order.status === status) ?? [],
    })).filter((group) => group.orders.length),
  );
  protected readonly low = load(() =>
    this.storeId
      ? this.stores.getWithInventory(this.storeId).pipe(map((store) => lowIn(store.inventory)))
      : of([]),
  );
  protected readonly comments = load(() => this.dashboard.getLatestComments());

  protected readonly summary = computed(() => {
    const open = this.orders.value()?.totalCount;
    if (open === undefined) return '';
    return open ? `, ${plural(open, 'order')} to deliver` : ', every order delivered';
  });
}

/** What to restock, the most urgent first. */
const lowIn = (inventory: InventoryItem[]) =>
  inventory
    .filter((item) => item.quantity < LOW_STOCK)
    .sort((a, b) => a.quantity - b.quantity)
    .map(({ medicineId, quantity, ...item }) => ({
      medicineId,
      quantity,
      name: medicineLabel(item),
    }));
