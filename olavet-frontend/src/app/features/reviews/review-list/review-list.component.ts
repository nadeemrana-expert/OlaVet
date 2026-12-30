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
import { StarsComponent } from '../../../shared/components/stars/stars.component';

@Component({
  selector: 'app-review-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadingSpinnerComponent, EmptyStateComponent, TimeAgoPipe, StarsComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>{{ heading().title }}</h1>
        <p class="subtitle">{{ heading().subtitle }}</p>
      </div>
    </div>
    @if (loading()) {
      <app-loading-spinner message="Loading reviews…" />
    } @else if (reviews().length === 0) {
      <app-empty-state icon="star" title="No reviews yet" [message]="heading().empty" />
    } @else {
      <ul>
        @for (r of reviews(); track r.reviewType + '-' + r.reviewId) {
          <li>
            <div class="top">
              <app-stars [rating]="r.rating" />
              <small>{{ r.reviewDateTime | timeAgo }}</small>
            </div>
            <p>{{ r.comments || 'No comment.' }}</p>
            <!-- Your own name (as the author or as the one reviewed) needs no repeating. -->
            <small>
              @if (!isOwner()) {
                {{ r.ownerName || 'Anonymous' }}
              }
              @if (isAdmin()) {
                about
              }
              @if (isOwner() || isAdmin()) {
                {{ r.entityName || 'N/A' }}
                ({{
                  r.reviewType === 'Store' ? 'pharmacy' : r.reviewType === 'Lab' ? 'lab' : 'vet'
                }})
              }
            </small>
          </li>
        }
      </ul>
    }
  `,
  styles: [
    `
      li {
        max-width: 72ch;
        padding: 1.1rem 0;
        border-bottom: 1px solid var(--line);

        &:first-child {
          padding-top: 0;
        }
      }
      .top {
        display: flex;
        align-items: baseline;
        gap: 1rem;
      }
      li p {
        margin: 0.2rem 0 0.3rem;
        font-size: var(--text-l);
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
