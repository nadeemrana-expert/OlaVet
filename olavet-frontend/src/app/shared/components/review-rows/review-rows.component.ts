import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Review } from '../../../core/models';
import { WhenPipe } from '../../pipes/when.pipe';
import { StarsComponent } from '../stars/stars.component';

const PAGES: Record<string, string> = { Vet: '/vets', Lab: '/labs', Store: '/stores' };

/** Reviews in full: the stars and the day, what was said, and by whom. */
@Component({
  selector: 'app-review-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, StarsComponent, WhenPipe],
  template: `
    <ul>
      @for (review of reviews(); track review.reviewType + '-' + review.reviewId) {
        <li>
          <div class="head">
            <app-stars [rating]="review.rating" />
            <small>{{ review.reviewDateTime | when: 'day' }}</small>
          </div>
          @if (review.comments) {
            <p>{{ review.comments }}</p>
          }
          <small>
            @if (!byReader()) {
              {{ review.ownerName }}
            }
            @if (about() && review.entityName) {
              {{ byReader() ? 'About' : 'about' }}
              <a [routerLink]="[page(review), review.entityId]">{{ review.entityName }}</a>
            }
          </small>
        </li>
      }
    </ul>
  `,
  styles: [
    `
      li {
        padding: 0.85rem 0;
        border-bottom: 1px solid var(--line);

        &:first-child {
          padding-top: 0.2rem;
        }
        &:last-child {
          padding-bottom: 0;
          border-bottom: 0;
        }
      }
      .head {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 1rem;
      }
      p {
        max-width: 72ch;
        margin: 0.1rem 0;
      }
      a {
        color: inherit;
      }
    `,
  ],
})
export class ReviewRowsComponent {
  readonly reviews = input.required<Review[]>();
  /** Names the vet, lab or pharmacy it is about, for lists that mix them. */
  readonly about = input(false, { transform: booleanAttribute });
  /** The reader wrote them, so their name would repeat on every one. */
  readonly byReader = input(false, { transform: booleanAttribute });

  protected page(review: Review): string {
    return PAGES[review.reviewType ?? ''] ?? '/reviews';
  }
}
