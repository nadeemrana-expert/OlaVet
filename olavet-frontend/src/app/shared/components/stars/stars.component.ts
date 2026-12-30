import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';

/** An average rating as a number with one star ("4.6 ★ 12 reviews"), or a single review as five stars. */
@Component({
  selector: 'app-stars',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe],
  template: `
    @if (count() === null) {
      <span class="five" role="img" [attr.aria-label]="rating() + ' out of 5 stars'">
        @for (s of [1, 2, 3, 4, 5]; track s) {
          <span [class.on]="s <= rating()">★</span>
        }
      </span>
    } @else if (count()) {
      <span class="average"
        ><span class="on" aria-hidden="true">★</span>&nbsp;<strong>{{
          rating() | number: '1.1-1'
        }}</strong>
        <span class="sr-only"> out of 5, </span>
        {{ count() }} {{ count() === 1 ? 'review' : 'reviews' }}</span
      >
    } @else {
      <span>No reviews yet</span>
    }
  `,
  styles: [
    `
      .five {
        color: var(--line-strong);
        letter-spacing: 0.08em;
      }
      .on {
        color: #946200;
      }
      strong {
        color: var(--ink);
      }
      .average {
        white-space: nowrap;

        strong {
          margin-right: 0.2em;
        }

        .on {
          margin-right: 0.2em;
        }
      }
    `,
  ],
})
export class StarsComponent {
  readonly rating = input.required<number>();
  /** How many reviews the average is of; leave out for a single review. */
  readonly count = input<number | null>(null);
}
