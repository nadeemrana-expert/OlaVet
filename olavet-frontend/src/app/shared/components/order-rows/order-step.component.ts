import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RoleNames } from '../../../core/constants/permissions';
import { MedicineOrderSummary, OrderStatus } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StoreService } from '../../../core/services/store.service';
import { StatusComponent } from '../status/status.component';

/** What a pharmacy does next with an order in each state. */
export const NEXT_STEP: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  Pending: { to: 'Confirmed', label: 'Confirm' },
  Confirmed: { to: 'Dispatched', label: 'Dispatch' },
  Dispatched: { to: 'Delivered', label: 'Mark delivered' },
};

/** For the end of a row: the next step of an open order for the pharmacy (or an admin), else its status. */
@Component({
  selector: 'app-order-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusComponent],
  template: `
    @if (step(); as step) {
      <button type="button" class="btn-sm" [disabled]="saving()" (click)="take(step.to)">
        {{ step.label }}<span class="sr-only"> order {{ order().medicineOrderId }}</span>
      </button>
    } @else {
      <app-status [value]="order().status" of="order" />
    }
  `,
})
export class OrderStepComponent {
  private readonly stores = inject(StoreService);
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthService);

  readonly order = input.required<MedicineOrderSummary>();
  readonly done = output<void>();

  protected readonly saving = signal(false);
  protected readonly step = computed(() =>
    this.auth.hasRole(RoleNames.StoreManager) || this.auth.hasRole(RoleNames.Admin)
      ? NEXT_STEP[this.order().status]
      : undefined,
  );

  protected take(status: OrderStatus): void {
    const id = this.order().medicineOrderId;
    this.saving.set(true);
    this.stores.changeOrderStatus(id, { status }).subscribe({
      next: () => {
        this.notify.success(`Order #${id} ${status.toLowerCase()}`);
        this.saving.set(false);
        this.done.emit();
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}
