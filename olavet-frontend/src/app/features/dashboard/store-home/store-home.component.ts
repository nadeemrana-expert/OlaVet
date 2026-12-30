import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { InventoryItem, OrderStatus } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { StoreService } from '../../../core/services/store.service';
import { Clock } from '../../../shared/clock';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { OrderRowsComponent } from '../../../shared/components/order-rows/order-rows.component';
import { OrderStepComponent } from '../../../shared/components/order-rows/order-step.component';
import { load } from '../../../shared/load';
import { LOW_STOCK, isLate, medicineLabel } from '../../../shared/medicine';
import { plural } from '../../../shared/pipes/plural.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** The open orders by what has to be done with them, in the order they pass through. */
const GROUPS: { title: string; status: OrderStatus }[] = [
  { title: 'To confirm', status: 'Pending' },
  { title: 'To pack', status: 'Confirmed' },
  { title: 'On its way', status: 'Dispatched' },
];

/** A pharmacy's day: its open orders, the longest waiting first, each with its next step; and what runs low. */
@Component({
  selector: 'app-store-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, LoadStateComponent, OrderRowsComponent, OrderStepComponent, WhenPipe],
  templateUrl: './store-home.component.html',
  styleUrl: './store-home.component.scss',
})
export class StoreHomeComponent {
  private readonly stores = inject(StoreService);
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

  protected readonly facts = computed((): string[] => {
    const open = this.orders.value();
    if (!open) return [];
    if (!open.totalCount) return ['Every order delivered'];
    const late = open.items.filter((order) => isLate(order, this.now())).length;
    return [`${plural(open.totalCount, 'order')} to deliver`, ...(late ? [`${late} late`] : [])];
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
