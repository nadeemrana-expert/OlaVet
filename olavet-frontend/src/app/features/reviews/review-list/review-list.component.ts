import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DashboardService } from '../../../core/services/dashboard.service';
import { AuthService } from '../../../core/services/auth.service';
import { RoleNames } from '../../../core/constants/permissions';
import { Review } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { TimeAgoPipe } from '../../../shared/pipes/time-ago.pipe';

@Component({
  selector: 'app-review-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadingSpinnerComponent, EmptyStateComponent, TimeAgoPipe],
  template: `
    <div class="page-header">
      <div>
        <h1>{{ heading().title }}</h1>
        <p class="subtitle">{{ heading().subtitle }}</p>
      </div>
    </div>
    @if (loading()) {
      <app-loading-spinner />
    } @else if (reviews().length === 0) {
      <app-empty-state icon="⭐" title="No reviews yet" [message]="heading().empty" />
    } @else {
      <div class="reviews-list">
        @for (r of reviews(); track r.reviewType + '-' + r.reviewId) {
          <div class="review-card">
            <div class="review-header">
              <div class="stars" [attr.aria-label]="r.rating + ' out of 5 stars'" role="img">
                @for (s of starSlots; track s) {
                  <span [class.filled]="s <= r.rating" aria-hidden="true">★</span>
                }
              </div>
              <span class="date">{{ r.reviewDateTime | timeAgo }}</span>
            </div>
            <p class="comment">{{ r.comments }}</p>
            <div class="review-meta">
              <!-- Your own name (as the author or as the one reviewed) needs no repeating. -->
              @if (!isOwner()) {
                <span>By: {{ r.ownerName || 'Anonymous' }}</span>
              }
              @if (isOwner() || isAdmin()) {
                <span>
                  For: {{ r.entityName || 'N/A' }} ({{
                    r.reviewType === 'Store' ? 'Pharmacy' : r.reviewType
                  }})
                </span>
              }
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [
    `
      .reviews-list {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      .review-card {
        background: #fff;
        border-radius: 12px;
        padding: 1.25rem 1.5rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
      }
      .review-header {
        display: flex;
        justify-content: space-between;
        margin-bottom: 0.5rem;
      }
      .stars {
        color: #ddd;
        font-size: 1.1rem;
        .filled {
          color: #ecc94b;
        }
      }
      .date {
        font-size: 0.8rem;
        color: #999;
      }
      .comment {
        margin: 0 0 0.5rem;
        font-size: 0.95rem;
        color: #555;
      }
      .review-meta {
        display: flex;
        gap: 1.5rem;
        font-size: 0.8rem;
        color: #999;
      }
    `,
  ],
})
export class ReviewListComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly auth = inject(AuthService);

  protected readonly isAdmin = computed(() => this.auth.hasRole(RoleNames.Admin));
  protected readonly isOwner = computed(() => this.auth.hasRole(RoleNames.PetOwner));

  /** The API returns the reviews that concern the user: about their practice, or written by them. */
  protected readonly heading = computed(() => {
    if (this.isAdmin()) {
      return {
        title: 'Reviews',
        subtitle: 'The latest reviews of vets, labs and pharmacies',
        empty: '',
      };
    }
    if (this.isOwner()) {
      return {
        title: 'My Reviews',
        subtitle: 'Reviews you have written',
        empty: 'You can review a visit, lab test or order from its page once it is completed.',
      };
    }
    const about = this.auth.hasRole(RoleNames.Vet)
      ? { title: 'My Reviews', who: 'you' }
      : this.auth.hasRole(RoleNames.LabTechnician)
        ? { title: 'Lab Reviews', who: 'your lab' }
        : { title: 'Pharmacy Reviews', who: 'your pharmacy' };
    return {
      title: about.title,
      subtitle: `What pet owners say about ${about.who}`,
      empty: 'Owners can leave one after a completed visit, test or order.',
    };
  });

  protected readonly reviews = signal<Review[]>([]);
  protected readonly loading = signal(true);
  protected readonly starSlots = [1, 2, 3, 4, 5];

  ngOnInit(): void {
    this.dashboardService.getRecentReviews(50).subscribe({
      next: (r) => {
        this.reviews.set(r);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
