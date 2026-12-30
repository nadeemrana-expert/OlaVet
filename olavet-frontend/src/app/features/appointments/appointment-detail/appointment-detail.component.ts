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
import { AppointmentService } from '../../../core/services/appointment.service';
import {
  ACCEPTED_FILE_TYPES,
  AppointmentStatus,
  LabAppointment,
  PaymentInfo,
  Review,
  SaveReviewRequest,
  UpdateAppointmentStatusRequest,
  VetAppointment,
} from '../../../core/models';
import { RoleNames } from '../../../core/constants/permissions';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { StatusBadgePipe } from '../../../shared/pipes/status-badge.pipe';
import { MoneyPipe, formatMoney } from '../../../shared/pipes/money.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

interface StatusAction {
  label: string;
  status: AppointmentStatus;
  style: string;
}

@Component({
  selector: 'app-appointment-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    DatePipe,
    RouterLink,
    LoadingSpinnerComponent,
    StatusBadgePipe,
    EmptyStateComponent,
    IconComponent,
    StarsComponent,
  ],
  template: `
    @if (loading()) {
      <app-loading-spinner message="Loading appointment…" />
    } @else if (appointment(); as appt) {
      <a routerLink="/appointments" class="back-link"><app-icon name="back" [size]="16" /> Back</a>
      <div>
        @if (vet(); as vet) {
          <div class="detail-header">
            <h1>Vet visit: {{ vet.petName }}</h1>
            <span [class]="vet.status | statusBadge">{{ vet.status }}</span>
          </div>
          <dl class="facts panel">
            <div>
              <dt>When</dt>
              <dd>{{ vet.appointmentDateTime | date: 'EEEE, MMMM d, y, h:mm a' }}</dd>
            </div>
            <div>
              <dt>Pet</dt>
              <dd>{{ vet.petName }}</dd>
            </div>
            <div>
              <dt>Owner</dt>
              <dd>{{ vet.ownerName }}</dd>
            </div>
            <div>
              <dt>Vet</dt>
              <dd>{{ vet.vetName }}</dd>
            </div>
            <div>
              <dt>Type</dt>
              <dd>{{ vet.appointmentType }}</dd>
            </div>
            <div>
              <dt>Fee</dt>
              <dd>{{ vet.fee | money }}</dd>
            </div>
            <div>
              <dt>Reason</dt>
              <dd>{{ vet.reason || 'None' }}</dd>
            </div>
            <div>
              <dt>Notes</dt>
              <dd>{{ vet.notes || 'None' }}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>{{ paymentText(vet.payment) }}</dd>
            </div>
          </dl>
        } @else if (lab(); as lab) {
          <div class="detail-header">
            <h1>Lab tests: {{ lab.petName }}</h1>
            <span [class]="lab.status | statusBadge">{{ lab.status }}</span>
          </div>
          <dl class="facts panel">
            <div>
              <dt>When</dt>
              <dd>{{ lab.appointmentDateTime | date: 'EEEE, MMMM d, y, h:mm a' }}</dd>
            </div>
            <div>
              <dt>Pet</dt>
              <dd>{{ lab.petName }}</dd>
            </div>
            <div>
              <dt>Owner</dt>
              <dd>{{ lab.ownerName }}</dd>
            </div>
            <div>
              <dt>Lab</dt>
              <dd>{{ lab.labName }}</dd>
            </div>
            <div>
              <dt>Total fee</dt>
              <dd>{{ lab.totalFee | money }}</dd>
            </div>
            <div>
              <dt>Notes</dt>
              <dd>{{ lab.notes || 'None' }}</dd>
            </div>
            <div>
              <dt>Payment</dt>
              <dd>{{ paymentText(lab.payment) }}</dd>
            </div>
          </dl>
          <h2 class="tests-title">Tests</h2>
          <div class="table">
            <table class="tests">
              <thead>
                <tr>
                  <th>Test</th>
                  <th class="num">Fee</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                @for (test of lab.tests; track test.labAppointmentTestId) {
                  <tr>
                    <td>{{ test.testName }}</td>
                    <td class="num">{{ test.fee | money }}</td>
                    <td>
                      @if (test.testResult || !canRecordResults()) {
                        <p class="result-text">{{ test.testResult || 'Awaiting result' }}</p>
                      }
                      @if (canRecordResults()) {
                        <div class="result-entry">
                          <input
                            #resultInput
                            [value]="results()[test.labAppointmentTestId] ?? ''"
                            (input)="setResult(test.labAppointmentTestId, resultInput.value)"
                            maxlength="2000"
                            [placeholder]="
                              test.testResult ? 'Correct the result' : 'Enter the result'
                            "
                            [attr.aria-label]="'Result for ' + test.testName"
                          />
                          <button
                            type="button"
                            class="btn-sm"
                            [disabled]="saving() || !results()[test.labAppointmentTestId]?.trim()"
                            (click)="recordResult(test.labAppointmentTestId)"
                          >
                            Save
                          </button>
                        </div>
                      }
                      @if (test.resultFile) {
                        <button
                          type="button"
                          class="link-button"
                          (click)="downloadResultFile(test.labAppointmentTestId)"
                        >
                          <app-icon name="clip" [size]="16" /> {{ test.resultFile.fileName }}
                        </button>
                      }
                      @if (canRecordResults()) {
                        <label class="link-button">
                          {{ test.resultFile ? 'Replace report' : 'Upload report (PDF or image)' }}
                          <input
                            type="file"
                            hidden
                            [accept]="acceptedTypes"
                            [disabled]="saving()"
                            (change)="uploadResultFile(test.labAppointmentTestId, $event)"
                          />
                        </label>
                      }
                      @if (test.resultDate) {
                        <span class="result-date">{{
                          test.resultDate | date: 'MMM d, y, h:mm a'
                        }}</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }

        @if (actions().length) {
          <div class="actions">
            <label for="note">Note (optional, e.g. why it's rejected or cancelled)</label>
            <textarea
              id="note"
              #noteBox
              rows="2"
              maxlength="500"
              [value]="note()"
              (input)="note.set(noteBox.value)"
            ></textarea>
            <div class="buttons">
              @for (action of actions(); track action.status) {
                <button
                  type="button"
                  [class]="'btn ' + action.style"
                  [disabled]="saving()"
                  (click)="change(action.status)"
                >
                  {{ action.label }}
                </button>
              }
            </div>
            <p class="hint">Rejecting or cancelling refunds the payment to the owner's wallet.</p>
          </div>
        }

        @if (appt.status === 'Completed' && (appt.review || isOwner())) {
          <div class="review">
            <h2 class="tests-title">Review</h2>
            @if (isOwner() && (editingReview() || !appt.review)) {
              <div class="stars" role="radiogroup" aria-label="Rating">
                @for (star of [1, 2, 3, 4, 5]; track star) {
                  <button
                    type="button"
                    role="radio"
                    [attr.aria-checked]="rating() === star"
                    [attr.aria-label]="star + (star === 1 ? ' star' : ' stars')"
                    [class.on]="star <= rating()"
                    (click)="rating.set(star)"
                  >
                    ★
                  </button>
                }
              </div>
              <textarea
                #commentsBox
                rows="2"
                maxlength="1000"
                placeholder="How did it go? (optional)"
                aria-label="Review comments"
                [value]="reviewComments()"
                (input)="reviewComments.set(commentsBox.value)"
              ></textarea>
              <div class="buttons">
                <button
                  type="button"
                  class="btn btn-primary"
                  [disabled]="saving() || !rating()"
                  (click)="saveReview(!!appt.review)"
                >
                  {{ appt.review ? 'Save changes' : 'Post review' }}
                </button>
                @if (appt.review) {
                  <button type="button" class="btn btn-muted" (click)="editingReview.set(false)">
                    Cancel
                  </button>
                }
              </div>
            } @else if (appt.review; as review) {
              <app-stars [rating]="review.rating" />
              @if (review.comments) {
                <p>{{ review.comments }}</p>
              }
              @if (isOwner()) {
                <div class="buttons">
                  <button type="button" class="btn btn-muted" (click)="editReview(review)">
                    Edit
                  </button>
                  <button
                    type="button"
                    class="btn btn-danger"
                    [disabled]="saving()"
                    (click)="deleteReview()"
                  >
                    Delete
                  </button>
                </div>
              }
            }
          </div>
        }
      </div>
    } @else {
      <a routerLink="/appointments" class="back-link"><app-icon name="back" [size]="16" /> Back</a>
      <app-empty-state icon="calendar" title="Appointment not found" />
    }
  `,
  styles: [
    `
      .detail-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.5rem 1rem;
        margin-bottom: 1.25rem;
      }
      .tests-title {
        margin: 2rem 0 0.8rem;
      }
      .tests td {
        vertical-align: top;
      }
      .result-text {
        white-space: pre-line;
      }
      .result-entry {
        display: flex;
        gap: 0.5rem;
        margin: 0.35rem 0;

        input {
          min-width: 180px;
          min-height: 38px;
        }
      }
      .result-date {
        display: block;
        color: var(--ink-soft);
        font-size: var(--text-m);
      }
      .actions,
      .review {
        display: grid;
        gap: 0.7rem;
        max-width: 640px;
        margin-top: 2rem;

        label {
          font-weight: 600;
        }
        .tests-title {
          margin: 0;
        }
      }
      .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 0.6rem;
      }
      .stars button {
        width: 44px;
        height: 44px;
        border: 0;
        background: none;
        color: var(--line-strong);
        font-size: var(--text-figure);
        line-height: 1;

        &.on {
          color: #b57800;
        }
      }
    `,
  ],
})
export class AppointmentDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly appointmentService = inject(AppointmentService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);

  protected readonly acceptedTypes = ACCEPTED_FILE_TYPES;
  protected readonly vet = signal<VetAppointment | null>(null);
  protected readonly lab = signal<LabAppointment | null>(null);
  /** Whichever of the two this page shows. */
  protected readonly appointment = computed(() => this.vet() ?? this.lab());
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly note = signal('');
  /** Results being typed, by lab appointment test id. */
  protected readonly results = signal<Partial<Record<number, string>>>({});
  protected readonly rating = signal(0);
  protected readonly reviewComments = signal('');
  protected readonly editingReview = signal(false);

  protected readonly isOwner = computed(() => this.auth.hasRole(RoleNames.PetOwner));

  /**
   * The buttons this user is offered. A hint only: the API decides (e.g. an owner can't cancel once the
   * appointment has started, and only the appointment's own vet or lab can confirm it).
   */
  protected readonly actions = computed((): StatusAction[] => {
    const status = this.appointment()?.status;
    const provider =
      this.auth.hasRole(RoleNames.Admin) ||
      this.auth.hasRole(this.lab() ? RoleNames.LabTechnician : RoleNames.Vet);
    const owner = this.isOwner();
    const cancel: StatusAction = {
      label: 'Cancel appointment',
      status: 'Cancelled',
      style: 'btn-danger',
    };
    if (status === 'Pending') {
      return provider
        ? [
            { label: 'Confirm', status: 'Confirmed', style: 'btn-primary' },
            { label: 'Reject', status: 'Rejected', style: 'btn-muted' },
            cancel,
          ]
        : owner
          ? [cancel]
          : [];
    }
    if (status === 'Confirmed') {
      return provider
        ? [
            { label: 'Mark completed', status: 'Completed', style: 'btn-success' },
            { label: 'No-show', status: 'NoShow', style: 'btn-muted' },
            cancel,
          ]
        : owner
          ? [cancel]
          : [];
    }
    return [];
  });

  /** The lab's technicians (and admins) enter results once the lab has accepted the booking. */
  protected readonly canRecordResults = computed(() => {
    const status = this.lab()?.status;
    return (
      (this.auth.hasRole(RoleNames.LabTechnician) || this.auth.hasRole(RoleNames.Admin)) &&
      (status === 'Confirmed' || status === 'Completed')
    );
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const failed = () => this.loading.set(false);
    if (this.route.snapshot.data['kind'] === 'lab') {
      this.appointmentService.getLabAppointment(id).subscribe({
        next: (a) => {
          this.lab.set(a);
          this.loading.set(false);
        },
        error: failed,
      });
    } else {
      this.appointmentService.getVetAppointment(id).subscribe({
        next: (a) => {
          this.vet.set(a);
          this.loading.set(false);
        },
        error: failed,
      });
    }
  }

  protected change(status: AppointmentStatus): void {
    const request: UpdateAppointmentStatusRequest = {
      status,
      notes: this.note().trim() || undefined,
    };
    const lab = this.lab();
    const vet = this.vet();
    this.saving.set(true);
    const failed = () => this.saving.set(false); // the error interceptor shows the API's message
    if (lab) {
      this.appointmentService.changeLabAppointmentStatus(lab.labAppointmentId, request).subscribe({
        next: (a) => {
          this.lab.set(a);
          this.changed(a.status);
        },
        error: failed,
      });
    } else if (vet) {
      this.appointmentService.changeVetAppointmentStatus(vet.vetAppointmentId, request).subscribe({
        next: (a) => {
          this.vet.set(a);
          this.changed(a.status);
        },
        error: failed,
      });
    }
  }

  protected setResult(testId: number, value: string): void {
    this.results.update((results) => ({ ...results, [testId]: value }));
  }

  protected recordResult(testId: number): void {
    const lab = this.lab();
    const testResult = this.results()[testId]?.trim();
    if (!lab || !testResult) return;
    this.saving.set(true);
    this.appointmentService
      .recordLabResult(lab.labAppointmentId, testId, { testResult })
      .subscribe({
        next: (a) => {
          this.lab.set(a);
          this.results.update(({ [testId]: _saved, ...rest }) => rest);
          this.saving.set(false);
          this.notify.success('Result saved');
        },
        error: () => this.saving.set(false),
      });
  }

  protected uploadResultFile(testId: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    const lab = this.lab();
    if (!lab || !file) return;
    this.saving.set(true);
    this.appointmentService.uploadLabResultFile(lab.labAppointmentId, testId, file).subscribe({
      next: (a) => {
        this.lab.set(a);
        this.saving.set(false);
        this.notify.success('Report uploaded');
      },
      error: () => this.saving.set(false),
    });
  }

  protected downloadResultFile(testId: number): void {
    const lab = this.lab();
    if (lab)
      this.appointmentService.downloadLabResultFile(lab.labAppointmentId, testId).subscribe();
  }

  protected editReview(review: Review): void {
    this.rating.set(review.rating);
    this.reviewComments.set(review.comments ?? '');
    this.editingReview.set(true);
  }

  protected saveReview(exists: boolean): void {
    const target = this.reviewTarget();
    if (!target) return;
    this.saving.set(true);
    const request: SaveReviewRequest = {
      rating: this.rating(),
      comments: this.reviewComments().trim() || undefined,
    };
    this.appointmentService.saveReview(target.kind, target.id, request, exists).subscribe({
      next: (review) => {
        this.setReview(review);
        this.editingReview.set(false);
        this.saving.set(false);
        this.notify.success(exists ? 'Review updated' : 'Thanks for your review!');
      },
      error: () => this.saving.set(false),
    });
  }

  protected deleteReview(): void {
    const target = this.reviewTarget();
    if (!target) return;
    this.saving.set(true);
    this.appointmentService.deleteReview(target.kind, target.id).subscribe({
      next: () => {
        this.setReview(null);
        this.rating.set(0);
        this.reviewComments.set('');
        this.saving.set(false);
        this.notify.success('Review deleted');
      },
      error: () => this.saving.set(false),
    });
  }

  protected paymentText(payment: PaymentInfo | null | undefined): string {
    if (!payment) return 'Not paid through the wallet';
    // Formatted as the currency pipe does everywhere else ("PKR3,200.00").
    const amount = formatMoney(payment.amount);
    return payment.refundedAt ? `${amount} (refunded)` : `${amount} from the wallet`;
  }

  private reviewTarget(): { kind: 'vet' | 'lab'; id: number } | null {
    const lab = this.lab();
    const vet = this.vet();
    if (lab) return { kind: 'lab', id: lab.labAppointmentId };
    if (vet) return { kind: 'vet', id: vet.vetAppointmentId };
    return null;
  }

  private setReview(review: Review | null): void {
    this.lab.update((lab) => (lab ? { ...lab, review } : lab));
    this.vet.update((vet) => (vet ? { ...vet, review } : vet));
  }

  private changed(status: string): void {
    this.saving.set(false);
    this.note.set('');
    this.notify.success(`Appointment ${status.toLowerCase()}`);
  }
}
