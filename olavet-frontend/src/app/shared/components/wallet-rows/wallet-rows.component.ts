import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { WalletTransaction } from '../../../core/models';
import { MoneyPipe } from '../../pipes/money.pipe';
import { WhenPipe } from '../../pipes/when.pipe';

/** A wallet's movements as on a bank statement: when, what for, how much, and what was left. */
@Component({
  selector: 'app-wallet-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, WhenPipe],
  template: `
    <div class="table">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>What for</th>
            <th class="num">Amount</th>
            <th class="num">Balance</th>
          </tr>
        </thead>
        <tbody>
          @for (line of lines(); track line.walletTransactionId) {
            <tr>
              <td class="at">{{ line.createdAt | when: 'day' }}</td>
              <td class="what">{{ whole(line.reference) || names[line.type] }}</td>
              <td class="num" [class.in]="line.amount > 0">
                {{ line.amount > 0 ? '+' : '' }}{{ line.amount | money }}
              </td>
              <td class="num left">
                <span class="label">Balance</span> {{ line.balanceAfter | money }}
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: [
    `
      .at,
      .left {
        color: var(--ink-soft);
        white-space: nowrap;
      }
      .at {
        width: 1%;
      }
      .in {
        color: var(--good);
        font-weight: 600;
      }
      .label {
        display: none;
      }
      /* What it was for and the amount, with the date and the balance under them. */
      @media (max-width: 640px) {
        thead {
          display: none;
        }
        table,
        tbody {
          display: block;
        }
        tr {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 0.1rem 1rem;
          padding: 0.8rem 0;
          border-bottom: 1px solid var(--line);
        }
        tr:last-child {
          border-bottom: 0;
        }
        td {
          padding: 0;
          border: 0;
        }
        .at {
          grid-row: 2;
          width: auto;
        }
        .at,
        .left {
          font-size: var(--text-m);
        }
        .label {
          display: inline;
        }
      }
    `,
  ],
})
export class WalletRowsComponent {
  readonly lines = input.required<WalletTransaction[]>();
  /** A date at the end of a line isn't cut in two: "31 Dec 2026". */
  protected readonly whole = (text?: string | null): string | undefined =>
    text?.replace(/(\d{1,2}) (\w{3}) (\d{4})/, '$1\u00a0$2\u00a0$3');
  protected readonly names: Record<WalletTransaction['type'], string> = {
    TopUp: 'Top-up',
    Payment: 'Payment',
    Refund: 'Refund',
  };
}
