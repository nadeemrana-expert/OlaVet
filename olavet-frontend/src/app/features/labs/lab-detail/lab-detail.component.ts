import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LabService } from '../../../core/services/lab.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { LabDetails, LabTestOption, Review } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { StatusBadgePipe } from '../../../shared/pipes/status-badge.pipe';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { LabTestsEditorComponent } from '../lab-tests-editor/lab-tests-editor.component';
import { TimeAgoPipe } from '../../../shared/pipes/time-ago.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

@Component({
  selector: 'app-lab-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    LoadingSpinnerComponent,
    StatusBadgePipe,
    TimeAgoPipe,
    LabTestsEditorComponent,
    MoneyPipe,
    IconComponent,
    StarsComponent,
  ],
  template: `
    @if (loading()) {
      <app-loading-spinner />
    } @else if (lab(); as lab) {
      @if (!isOwnLab()) {
        <a routerLink="/labs" class="back-link"><app-icon name="back" [size]="16" /> Back</a>
      }
      <div class="page-header">
        <div>
          <h1>{{ lab.labName }}</h1>
          <p class="subtitle place">
            <span>{{ lab.specialization }}</span>
            <span><app-icon name="pin" [size]="15" /> {{ lab.labAddress }}</span>
            <span><app-icon name="phone" [size]="15" /> {{ lab.contactNumber }}</span>
            <app-stars [rating]="lab.averageRating" [count]="lab.reviewCount" />
          </p>
        </div>
        @if (canBook()) {
          <a
            class="btn btn-primary"
            routerLink="/appointments/new"
            [queryParams]="{ kind: 'lab', labId: lab.labId }"
            >Book tests here</a
          >
        }
      </div>
      <div class="tabs">
        <button type="button" [class.active]="tab() === 'tests'" (click)="tab.set('tests')">
          {{ canManage() ? 'Tests and Fees' : 'Tests' }}
        </button>
        <button
          type="button"
          [class.active]="tab() === 'appointments'"
          (click)="tab.set('appointments')"
        >
          {{ isOwnLab() ? 'Recent Appointments' : 'Appointments' }}
        </button>
        <button type="button" [class.active]="tab() === 'reviews'" (click)="tab.set('reviews')">
          Reviews
        </button>
      </div>
      @if (tab() === 'tests') {
        @if (canManage()) {
          <app-lab-tests-editor [labId]="lab.labId" [discount]="lab.discount" />
        } @else {
          @for (t of tests(); track t.labTestId) {
            <div class="item-card">
              <span class="test-name">
                <strong>{{ t.labTestName }}</strong>
                <span class="meta">{{ t.labTestType }}</span>
              </span>
              @if (t.turnaroundTimeHours) {
                <span class="meta">Result in about {{ t.turnaroundTimeHours }} h</span>
              }
              <strong>{{ t.price | money }}</strong>
            </div>
          } @empty {
            <p class="empty-line">No tests are offered at the moment.</p>
          }
        }
      }
      @if (tab() === 'appointments') {
        @for (a of lab.appointments; track a.labAppointmentId) {
          <div class="item-card">
            <span>{{ a.appointmentDateTime | date: 'EEE d MMM y, h:mm a' }}</span>
            <span>{{ a.petName }} — {{ a.ownerName }}</span>
            <span [class]="a.status | statusBadge">{{ a.status }}</span>
          </div>
        } @empty {
          <p class="empty-line">
            {{ isOwnLab() ? 'No appointments yet.' : 'You have no appointments at this lab.' }}
          </p>
        }
      }
      @if (tab() === 'reviews') {
        @for (r of reviews(); track r.reviewId) {
          <div class="item-card">
            <app-stars [rating]="r.rating" />
            <p>{{ r.comments }}</p>
            <span class="meta">{{ r.reviewDateTime | timeAgo }}</span>
          </div>
        } @empty {
          <p class="empty-line">No reviews.</p>
        }
      }
    }
  `,
  styles: [
    `
      .place {
        display: flex;
        flex-wrap: wrap;
        gap: 0.1rem 1.25rem;

        > span {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
        }
      }
      .item-card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.25rem 1.5rem;
        padding: 0.85rem 0;
        border-bottom: 1px solid var(--line);

        > :first-child {
          min-width: 200px;
        }
        > p {
          flex: 1 1 260px;
        }
      }
      .test-name {
        flex: 1;
      }
      .meta {
        color: var(--ink-soft);
        font-size: var(--text-m);
      }
      .test-name .meta {
        margin-left: 0.5rem;
      }
    `,
  ],
})
export class LabDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly labService = inject(LabService);
  private readonly auth = inject(AuthService);

  protected readonly canBook = computed(() =>
    this.auth.hasPermission(Permissions.AppointmentsCreate),
  );
  /** The technician's own lab: their menu opens it directly, so there is no list to go back to. */
  protected readonly isOwnLab = computed(() => {
    const ownLabId = this.auth.currentUser()?.labId;
    return ownLabId != null && ownLabId === this.lab()?.labId;
  });
  protected readonly lab = signal<LabDetails | null>(null);
  protected readonly reviews = signal<Review[]>([]);
  /** The tests on offer with their prices, for those who don't edit them. */
  protected readonly tests = signal<LabTestOption[]>([]);
  /** Its technicians, and admins; the API checks the same. */
  protected readonly canManage = computed(
    () =>
      this.auth.hasPermission(Permissions.LabsUpdate) &&
      (this.auth.hasRole(RoleNames.Admin) || this.isOwnLab()),
  );
  protected readonly loading = signal(true);
  protected readonly tab = signal<'tests' | 'appointments' | 'reviews'>('tests');

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.labService.getWithAppointments(id).subscribe({
      next: (l) => {
        this.lab.set(l);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    this.labService.getTests(id).subscribe({
      next: (tests) => this.tests.set(tests),
      error: () => undefined, // the interceptor has shown a toast
    });
    this.labService.getReviews(id).subscribe((r) => this.reviews.set(r));
  }
}
