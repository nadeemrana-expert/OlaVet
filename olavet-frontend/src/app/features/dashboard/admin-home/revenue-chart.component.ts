import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RevenueDay } from '../../../core/models';
import { formatDate } from '../../../shared/clinic-time';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** The round number at the top of the scale, and the steps up to it: at most four, each 1, 2 or 5 × 10ⁿ. */
export function scaleFor(largest: number): number[] {
  const rough = Math.max(largest, 1) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((n) => n * unit).find((s) => s >= rough) ?? rough;
  const steps = Math.ceil(Math.max(largest, 1) / step);
  return Array.from({ length: steps + 1 }, (_, i) => i * step);
}

/**
 * What came in each day, as bars: one series, so no legend. Pointing at a day splits it up; the table below says the
 * same to anyone who can't point. Plain elements rather than a chart library, which would weigh more than this page.
 */
@Component({
  selector: 'app-revenue-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, MoneyPipe, WhenPipe],
  template: `
    <div class="chart" aria-hidden="true" (pointerleave)="pointed.set(null)">
      @for (tick of scale(); track tick) {
        <span class="tick" [style.bottom.%]="(tick / top()) * 100">{{ short(tick) }}</span>
      }
      <div class="days">
        @for (day of days(); track day.date; let i = $index) {
          <div
            class="day"
            [class.on]="pointed() === i"
            (pointerenter)="pointed.set(i)"
            (click)="pointed.set(i)"
          >
            <span class="bar" [style.height.%]="(day.totalRevenue / top()) * 100"></span>
            @if ((days().length - 1 - i) % 7 === 0) {
              <span class="date">{{ dayAndMonth(day.date) }}</span>
            }
          </div>
        }
      </div>
      @if (chosen(); as day) {
        <dl class="split" [style.left.%]="splitAt()">
          <div class="total">
            <dt>{{ day.date | when: 'weekday' }}</dt>
            <dd>{{ day.totalRevenue | money }}</dd>
          </div>
          <div>
            <dt>Vet visits</dt>
            <dd>{{ day.vetRevenue | money }}</dd>
          </div>
          <div>
            <dt>Lab tests</dt>
            <dd>{{ day.labRevenue | money }}</dd>
          </div>
          <div>
            <dt>Pharmacy</dt>
            <dd>{{ day.storeRevenue | money }}</dd>
          </div>
        </dl>
      }
    </div>
    <details>
      <summary>Show as a table</summary>
      <div class="table">
        <table>
          <caption class="sr-only">
            Revenue per day, in rupees
          </caption>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col" class="num">Vets</th>
              <th scope="col" class="num">Labs</th>
              <th scope="col" class="num">Pharmacy</th>
              <th scope="col" class="num">Total</th>
            </tr>
          </thead>
          <tbody>
            @for (day of latestFirst(); track day.date) {
              <tr>
                <th scope="row">{{ dayAndMonth(day.date) }}</th>
                <td class="num">{{ day.vetRevenue | number }}</td>
                <td class="num">{{ day.labRevenue | number }}</td>
                <td class="num">{{ day.storeRevenue | number }}</td>
                <td class="num">{{ day.totalRevenue | number }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </details>
  `,
  styleUrl: './revenue-chart.component.scss',
})
export class RevenueChartComponent {
  /** One entry per clinic day, oldest first. */
  readonly days = input.required<RevenueDay[]>();

  protected readonly scale = computed(() =>
    scaleFor(Math.max(0, ...this.days().map((d) => d.totalRevenue))),
  );
  protected readonly top = computed(() => this.scale().at(-1) ?? 1);
  protected readonly latestFirst = computed(() => [...this.days()].reverse());

  protected readonly pointed = signal<number | null>(null);
  protected readonly chosen = computed(() => this.days()[this.pointed() ?? -1]);
  /** Over its day, but not over the edge. */
  protected readonly splitAt = computed(() => {
    const middle = (((this.pointed() ?? 0) + 0.5) / this.days().length) * 100;
    return Math.min(Math.max(middle, 14), 86);
  });

  protected short(amount: number): string {
    return amount >= 1000 ? `${(amount / 1000).toLocaleString('en')}K` : String(amount);
  }
  protected dayAndMonth(day: string): string {
    return formatDate(day).replace(/ \d{4}$/, '');
  }
}
