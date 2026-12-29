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
  ],
  template: `
    @if (loading()) {
      <app-loading-spinner />
    } @else if (lab(); as lab) {
      @if (!isOwnLab()) {
        <a routerLink="/labs" class="back-link">← Back</a>
      }
      <div class="detail-card">
        <h1>🔬 {{ lab.labName }}</h1>
        <div class="info-row">
          <span>{{ lab.specialization }}</span>
          <span>📍 {{ lab.labAddress }}</span>
          <span>📞 {{ lab.contactNumber }}</span>
        </div>
        @if (canBook()) {
          <a
            class="book-link"
            routerLink="/appointments/new"
            [queryParams]="{ kind: 'lab', labId: lab.labId }"
            >Book tests here →</a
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
            <p class="no-data">No tests are offered at the moment.</p>
          }
        }
      }
      @if (tab() === 'appointments') {
        @for (a of lab.appointments; track a.labAppointmentId) {
          <div class="item-card">
            <span>{{ a.appointmentDateTime | date: 'MMM d, y, h:mm a' }}</span>
            <span>{{ a.petName }} — {{ a.ownerName }}</span>
            <span [class]="a.status | statusBadge">{{ a.status }}</span>
          </div>
        } @empty {
          <p class="no-data">
            {{ isOwnLab() ? 'No appointments yet.' : 'You have no appointments at this lab.' }}
          </p>
        }
      }
      @if (tab() === 'reviews') {
        @for (r of reviews(); track r.reviewId) {
          <div class="item-card">
            <span class="stars">⭐ {{ r.rating }}</span>
            <p>{{ r.comments }}</p>
            <span class="meta">{{ r.reviewDateTime | timeAgo }}</span>
          </div>
        } @empty {
          <p class="no-data">No reviews.</p>
        }
      }
    }
  `,
  styles: [
    `
      .detail-card {
        background: #fff;
        border-radius: 12px;
        padding: 1.5rem 2rem;
        margin-bottom: 1.5rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        h1 {
          margin: 0 0 0.5rem;
        }
      }
      .book-link {
        display: inline-block;
        margin-top: 0.75rem;
        color: #667eea;
        font-weight: 600;
        text-decoration: none;
      }
      .info-row {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem;
        font-size: 0.85rem;
        color: #888;
      }
      .tabs {
        display: flex;
        border-bottom: 2px solid #eee;
        margin-bottom: 1.25rem;
        button {
          padding: 0.75rem 1.5rem;
          background: none;
          border: none;
          border-bottom: 2px solid transparent;
          margin-bottom: -2px;
          cursor: pointer;
          color: #999;
          font-weight: 500;
          &.active {
            color: #667eea;
            border-bottom-color: #667eea;
          }
        }
      }
      .item-card {
        background: #fff;
        border-radius: 10px;
        padding: 1rem 1.25rem;
        margin-bottom: 0.75rem;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.04);
        display: flex;
        gap: 1rem;
        align-items: center;
        flex-wrap: wrap;
      }
      .test-name {
        flex: 1;
      }
      .test-name .meta {
        margin-left: 0.5rem;
      }
      .stars {
        color: #ecc94b;
      }
      .meta {
        font-size: 0.8rem;
        color: #999;
      }
      .no-data {
        color: #aaa;
        text-align: center;
        padding: 2rem;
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
