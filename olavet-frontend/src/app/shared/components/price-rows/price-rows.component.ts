import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MoneyPipe } from '../../pipes/money.pipe';

/** A vet's service or a lab's test: what it is and what it costs. */
export interface PriceLine {
  name: string;
  about?: string | null;
  price?: number | null;
  /** The usual price, where this one is lower. */
  listPrice?: number | null;
  /** What else decides: "Results in about 24 hours". */
  note?: string;
}

/** A price list. */
@Component({
  selector: 'app-price-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe],
  template: `
    <ul class="rows">
      @for (line of lines(); track line.name) {
        <li>
          <p class="row-title">{{ line.name }}</p>
          <p class="price">
            @if (line.price && line.listPrice && line.listPrice > line.price) {
              <s><span class="sr-only">Instead of </span>{{ line.listPrice | money }}</s>
            }
            {{ line.price | money }}
          </p>
          @if (line.about) {
            <p class="about">{{ line.about }}</p>
          }
          @if (line.note) {
            <p class="note">{{ line.note }}</p>
          }
        </li>
      }
    </ul>
  `,
  styleUrl: './price-rows.component.scss',
})
export class PriceRowsComponent {
  readonly lines = input.required<PriceLine[]>();
}
