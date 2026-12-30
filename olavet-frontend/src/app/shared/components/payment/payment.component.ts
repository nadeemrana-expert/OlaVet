import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PaymentInfo } from '../../../core/models';
import { MoneyPipe } from '../../pipes/money.pipe';
import { WhenPipe } from '../../pipes/when.pipe';

/**
 * What a visit or an order cost, when it was paid, and whether that went back: for a panel beside it. A word put into
 * it ("Total") stands before the amount, for when the parts are listed above.
 */
@Component({
  selector: 'app-payment',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, WhenPipe],
  template: `
    <p class="amount">
      <ng-content />
      <strong>{{ payment()?.amount ?? price() | money }}</strong>
    </p>
    @if (payment(); as paid) {
      <dl class="facts">
        <div>
          <dt>Paid from the wallet</dt>
          <dd>{{ paid.paidAt | when: 'day' }}</dd>
        </div>
        @if (paid.refundedAt) {
          <div>
            <dt>Back in the wallet</dt>
            <dd>{{ paid.refundedAt | when: 'day' }}</dd>
          </div>
        }
      </dl>
    } @else {
      <p class="none">Not paid through the wallet</p>
    }
  `,
  styles: [
    `
      .amount {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
      }
      strong {
        font-size: var(--text-xl);
        font-weight: 650;
        line-height: 1.2;
      }
      .facts {
        margin-top: 0.7rem;
        gap: 0.7rem;
      }
      .none {
        color: var(--ink-soft);
      }
    `,
  ],
})
export class PaymentComponent {
  /** Absent when it dates from before the wallet existed. */
  readonly payment = input.required<PaymentInfo | null | undefined>();
  /** What it costs, for when there was no payment. */
  readonly price = input.required<number>();
}
