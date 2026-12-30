import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Review } from '../../../core/models';
import { PluralPipe } from '../../pipes/plural.pipe';
import { ReviewRowsComponent } from '../review-rows/review-rows.component';

/** So many are read; the rest are for whoever asks. */
const SHOWN = 5;

/**
 * On the page of a vet, a lab or a pharmacy that has reviews: the latest with something in them, and all of them on
 * request. Stars alone are in the average already, which stands at the top of the page.
 */
@Component({
  selector: 'app-what-owners-say',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PluralPipe, ReviewRowsComponent],
  template: `
    <h2>What owners say</h2>
    @if (shown().length) {
      <app-review-rows [reviews]="shown()" />
    } @else {
      <p>Nobody has written anything yet, only given stars.</p>
    }
    @if (shown().length < reviews().length) {
      <button type="button" class="link-button" (click)="all.set(true)">
        Show all {{ reviews().length | plural: 'review' }}
      </button>
    }
  `,
  styles: [
    `
      h2 {
        margin-bottom: 0.6rem;
      }
      .link-button {
        min-height: 40px;
        margin-top: 0.4rem;
      }
    `,
  ],
})
export class WhatOwnersSayComponent {
  /** The latest first, as the API sends them. */
  readonly reviews = input.required<Review[]>();

  protected readonly all = signal(false);
  protected readonly shown = computed(() =>
    this.all()
      ? this.reviews()
      : this.reviews()
          .filter((review) => review.comments)
          .slice(0, SHOWN),
  );
}
