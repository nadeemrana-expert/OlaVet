import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';

@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, DecimalPipe],
  template: `
    <div class="stat-card" [style.border-left-color]="color()">
      <div class="stat-icon" aria-hidden="true">{{ icon() }}</div>
      <div class="stat-content">
        <span class="stat-value">{{ money() ? (value() | money) : (value() | number) }}</span>
        <span class="stat-label">{{ label() }}</span>
      </div>
    </div>
  `,
  styles: [
    `
      .stat-card {
        display: flex;
        align-items: center;
        gap: 1rem;
        background: #fff;
        border-radius: 12px;
        padding: 1.25rem 1.5rem;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        border-left: 4px solid #667eea;
        height: 100%;
        transition: transform 0.2s;
        &:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        }
      }
      .stat-icon {
        font-size: 2rem;
      }
      .stat-content {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .stat-value {
        font-size: 1.6rem;
        line-height: 1.25;
        font-weight: 700;
        color: #333;
      }
      .stat-label {
        font-size: 0.85rem;
        color: #888;
        margin-top: 0.1rem;
      }
    `,
  ],
})
export class StatCardComponent {
  readonly icon = input('📊');
  readonly label = input('');
  readonly value = input(0);
  /** Shows the value as an amount of money. */
  readonly money = input(false);
  readonly color = input('#667eea');
}
