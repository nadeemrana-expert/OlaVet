import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { MedicineOrder, OrderStatus } from '../../../core/models';
import { formatDay } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { statusLabel } from '../../../shared/components/status/status.component';

const STEPS: OrderStatus[] = ['Pending', 'Confirmed', 'Dispatched', 'Delivered'];

/** How far an order is: one line in four parts, with the day where the API knows it. */
@Component({
  selector: 'app-order-progress',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol>
      @for (step of steps(); track step.label) {
        <li [class.reached]="step.reached" [attr.aria-current]="step.current ? 'step' : null">
          {{ step.label }}
          @if (step.reached) {
            <span class="sr-only">(reached)</span>
          }
          <small>{{ step.day }}</small>
        </li>
      }
    </ol>
  `,
  styles: [
    `
      ol {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.3rem;
      }
      li {
        padding-top: 0.55rem;
        border-top: 3px solid var(--line);
        color: var(--ink-soft);
        font-size: var(--text-m);
        line-height: 1.35;
      }
      .reached {
        border-color: var(--petrol);
      }
      [aria-current] {
        color: var(--ink);
        font-weight: 650;
      }
      small {
        display: block;
        font-weight: 400;
      }
    `,
  ],
})
export class OrderProgressComponent {
  private readonly now = inject(Clock).now;
  readonly order = input.required<MedicineOrder>();

  protected readonly steps = computed(() => {
    const { status, orderDateTime, deliveredDate } = this.order();
    const at = STEPS.indexOf(status);
    const days: Partial<Record<OrderStatus, string>> = {
      Pending: orderDateTime,
      Delivered: deliveredDate,
    };
    return STEPS.map((step, i) => ({
      label: step === 'Pending' ? 'Ordered' : statusLabel(step, 'order'),
      day: days[step] ? formatDay(days[step], this.now()) : '',
      reached: i <= at,
      current: i === at,
    }));
  });
}
