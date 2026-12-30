import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  booleanAttribute,
  contentChild,
  inject,
  input,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { RoleNames } from '../../../core/constants/permissions';
import { MedicineOrderSummary } from '../../../core/models';
import { daysUntil } from '../../clinic-time';
import { Clock } from '../../clock';
import { orderLines, orderSummary } from '../../medicine';
import { MoneyPipe } from '../../pipes/money.pipe';
import { WhenPipe } from '../../pipes/when.pipe';
import { unbroken } from '../../text';
import { IconComponent } from '../icon/icon.component';
import { StatusComponent } from '../status/status.component';

/** An order that is still open after this many days has waited too long. */
const PATIENCE = 2;

/**
 * Medicine orders as rows that open them: since when, what, for whom and where it goes, and how far it is.
 *
 * Project `<ng-template #end let-order>` to put something else where the status goes, such as a Dispatch button.
 */
@Component({
  selector: 'app-order-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, RouterLink, IconComponent, MoneyPipe, StatusComponent, WhenPipe],
  template: `
    <ul class="rows linked">
      @for (order of orders(); track order.medicineOrderId) {
        <li>
          <p class="row-title">
            <a [routerLink]="['/orders', order.medicineOrderId]">
              @for (line of what(order); track $index) {
                <span>{{ line }}</span>
              }
            </a>
          </p>
          <p class="line">
            <span class="who">{{ who(order) }}</span>
            @if (place(order); as place) {
              <span class="place">{{ place }}</span>
            }
          </p>
          <span class="price">{{ order.totalAmount | money }}</span>
          <p class="at">
            <strong [class.late]="isLate(order)">{{ order.orderDateTime | when: 'day' }}</strong>
            <span>{{ order.orderDateTime | when: 'time' }}</span>
          </p>
          <div class="end">
            @if (end(); as template) {
              <ng-container
                [ngTemplateOutlet]="template"
                [ngTemplateOutletContext]="{ $implicit: order }"
              />
            } @else {
              <app-status [value]="order.status" of="order" />
            }
          </div>
          <app-icon class="go" name="right" />
        </li>
      }
    </ul>
  `,
  styleUrl: './order-rows.component.scss',
})
export class OrderRowsComponent {
  private readonly auth = inject(AuthService);
  private readonly clock = inject(Clock);

  readonly orders = input.required<MedicineOrderSummary[]>();
  /** Every medicine on a line of its own, for whoever packs them. */
  readonly inFull = input(false, { transform: booleanAttribute });
  protected readonly end = contentChild<TemplateRef<{ $implicit: MedicineOrderSummary }>>('end');

  protected what({ items }: MedicineOrderSummary): string[] {
    return this.inFull() ? orderLines(items) : [orderSummary(items)];
  }

  /** The number to call it by, and the other side: the pharmacy to its customer, the customer to everyone else. */
  protected who(order: MedicineOrderSummary): string {
    const name = this.auth.hasRole(RoleNames.PetOwner)
      ? order.store?.storeName
      : order.owner?.ownerName;
    return [`#${order.medicineOrderId}`, name].filter(Boolean).join(', ');
  }

  /** Where it goes, for the pharmacy that sends it; which pharmacy that is, for an admin. */
  protected place(order: MedicineOrderSummary): string | undefined {
    if (this.auth.hasRole(RoleNames.StoreManager)) return unbroken(order.deliveryAddress ?? '');
    return this.auth.hasRole(RoleNames.Admin) ? order.store?.storeName : undefined;
  }

  protected isLate({ status, orderDateTime }: MedicineOrderSummary): boolean {
    const open = status !== 'Delivered' && status !== 'Cancelled';
    return open && daysUntil(orderDateTime, this.clock.now()) < -PATIENCE;
  }
}
