import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, concatMap, filter, map, of, switchMap, take } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { Review } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { LabService } from '../../../core/services/lab.service';
import { StoreService } from '../../../core/services/store.service';
import { VetService } from '../../../core/services/vet.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { ReviewRowsComponent } from '../../../shared/components/review-rows/review-rows.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';
import { load } from '../../../shared/load';

/** As many as the API gives; it has no further pages of them. */
const MOST = 50;

type Rated = { averageRating?: number; reviewCount?: number } | null;

/** What an owner wrote, or what owners wrote about this vet, lab or pharmacy; an admin reads them all. */
@Component({
  selector: 'app-review-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EmptyStateComponent, LoadStateComponent, ReviewRowsComponent, StarsComponent],
  template: `
    <div class="page-header">
      <div>
        <h1>{{ isOwner ? 'Your reviews' : 'Reviews' }}</h1>
        @if (rated.value(); as rated) {
          @if (rated.reviewCount) {
            <p class="subtitle">
              <app-stars [rating]="rated.averageRating ?? 0" [count]="rated.reviewCount" />
            </p>
          }
        }
      </div>
    </div>
    @if (reviews.value(); as list) {
      @if (list.length) {
        <app-review-rows [reviews]="list" [about]="isOwner || isAdmin" [byReader]="isOwner">
          @if (isOwner) {
            <ng-template #end let-review>
              <button
                type="button"
                class="link-button"
                [disabled]="opening()"
                (click)="open(review)"
              >
                Change<span class="sr-only"> your review of {{ review.entityName }}</span>
              </button>
            </ng-template>
          }
        </app-review-rows>
        @if (list.length === most) {
          <p class="hint">These are the latest {{ most }}.</p>
        }
      } @else {
        <app-empty-state
          icon="star"
          title="No reviews yet"
          [message]="
            isOwner
              ? 'Once a visit is done or an order has arrived, you can review it on its page.'
              : 'Owners can write one after a visit or an order.'
          "
        />
      }
    } @else {
      <app-load-state [of]="reviews" what="Reviews" />
    }
  `,
  styles: [
    `
      app-review-rows {
        display: block;
        max-width: 46rem;
      }
      .link-button {
        min-height: 40px; /* for a thumb, without moving the lines apart */
        margin-block: -8px;
      }
      .hint {
        margin-top: 1.25rem;
      }
    `,
  ],
})
export class ReviewListComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly dashboard = inject(DashboardService);
  private readonly labs = inject(LabService);
  private readonly stores = inject(StoreService);
  private readonly vets = inject(VetService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly most = MOST;

  protected readonly reviews = load(() => this.dashboard.getRecentReviews(MOST));
  protected readonly rated = load((): Observable<Rated> => {
    const { vetId, labId, storeId } = this.auth.currentUser() ?? {};
    if (vetId) return this.vets.getById(vetId);
    if (labId) return this.labs.getById(labId);
    return storeId ? this.stores.getById(storeId) : of(null);
  });

  protected readonly opening = signal(false);

  /** A review is changed on the page of its visit or order. The API doesn't say which one that is, so look for it. */
  protected open(review: Review): void {
    this.opening.set(true);
    const isIt = (found: { review?: Review | null }) => found.review?.reviewId === review.reviewId;
    let past = '/appointments?when=history';
    let page: Observable<string>;
    if (review.reviewType === 'Store') {
      past = '/orders?when=history';
      page = this.stores.getOrders({ status: 'Delivered', pageSize: 100 }).pipe(
        switchMap(({ items }) => items.filter((o) => o.store?.storeId === review.entityId)),
        concatMap((order) => this.stores.getOrderById(order.medicineOrderId)),
        filter((found) => isIt(found)),
        map((order) => `/orders/${order.medicineOrderId}`),
      );
    } else if (review.reviewType === 'Lab') {
      page = this.appointments.getLabAppointments({ status: 'Completed', pageSize: 100 }).pipe(
        switchMap(({ items }) => items.filter((visit) => visit.labId === review.entityId)),
        concatMap((visit) => this.appointments.getLabAppointment(visit.labAppointmentId)),
        filter((found) => isIt(found)),
        map((visit) => `/appointments/lab/${visit.labAppointmentId}`),
      );
    } else {
      page = this.appointments
        .getVetAppointments({ status: 'Completed', vetId: review.entityId, pageSize: 100 })
        .pipe(
          switchMap(({ items }) => items),
          concatMap((visit) => this.appointments.getVetAppointment(visit.vetAppointmentId)),
          filter((found) => isIt(found)),
          map((visit) => `/appointments/${visit.vetAppointmentId}`),
        );
    }
    let address = past;
    page.pipe(take(1)).subscribe({
      next: (found) => (address = found),
      complete: () => void this.router.navigateByUrl(address),
      error: () => this.opening.set(false), // the error interceptor has said why
    });
  }
}
