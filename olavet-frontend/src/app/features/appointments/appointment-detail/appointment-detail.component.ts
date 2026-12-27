import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
  LOCALE_ID,
} from '@angular/core';
import { CurrencyPipe, DatePipe, formatCurrency, getCurrencySymbol } from '@angular/common';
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

interface StatusAction {
  label: string;
  status: AppointmentStatus;
  style: string;
}

@Component({
  selector: 'app-appointment-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, DatePipe, RouterLink, LoadingSpinnerComponent, StatusBadgePipe],
  template: `
    @if (loading()) {
      <app-loading-spinner message="Loading appointment…" />
    } @else if (appointment(); as appt) {
      <a routerLink="/appointments" class="back-link">← Back</a>
      <div class="detail-card">
        @if (vet(); as vet) {
          <div class="detail-header">
            <h1>Vet appointment #{{ vet.vetAppointmentId }}</h1>
            <span [class]="vet.status | statusBadge">{{ vet.status }}</span>
          </div>
          <div class="info-grid">
            <div class="info-item">
              <span class="label">Date & Time</span
              ><span class="value">{{ vet.appointmentDateTime | date: 'full' }}</span>
            </div>
            <div class="info-item">
              <span class="label">Pet</span><span class="value">{{ vet.petName }}</span>
            </div>
            <div class="info-item">
              <span class="label">Owner</span><span class="value">{{ vet.ownerName }}</span>
            </div>
            <div class="info-item">
              <span class="label">Vet</span><span class="value">{{ vet.vetName }}</span>
            </div>
            <div class="info-item">
              <span class="label">Type</span><span class="value">{{ vet.appointmentType }}</span>
            </div>
            <div class="info-item">
              <span class="label">Fee</span><span class="value">{{ vet.fee | currency }}</span>
            </div>
            <div class="info-item">
              <span class="label">Reason</span><span class="value">{{ vet.reason || '—' }}</span>
            </div>
            <div class="info-item">
              <span class="label">Notes</span
              ><span class="value notes">{{ vet.notes || '—' }}</span>
            </div>
            <div class="info-item">
              <span class="label">Payment</span
              ><span class="value">{{ paymentText(vet.payment) }}</span>
            </div>
          </div>
        } @else if (lab(); as lab) {
          <div class="detail-header">
            <h1>Lab appointment #{{ lab.labAppointmentId }}</h1>
            <span [class]="lab.status | statusBadge">{{ lab.status }}</span>
          </div>
          <div class="info-grid">
            <div class="info-item">
              <span class="label">Date & Time</span
              ><span class="value">{{ lab.appointmentDateTime | date: 'full' }}</span>
            </div>
            <div class="info-item">
              <span class="label">Pet</span><span class="value">{{ lab.petName }}</span>
            </div>
            <div class="info-item">
              <span class="label">Owner</span><span class="value">{{ lab.ownerName }}</span>
            </div>
            <div class="info-item">
              <span class="label">Lab</span><span class="value">{{ lab.labName }}</span>
            </div>
            <div class="info-item">
              <span class="label">Total fee</span
              ><span class="value">{{ lab.totalFee | currency }}</span>
            </div>
            <div class="info-item">
              <span class="label">Notes</span
              ><span class="value notes">{{ lab.notes || '—' }}</span>
            </div>
            <div class="info-item">
              <span class="label">Payment</span
              ><span class="value">{{ paymentText(lab.payment) }}</span>
            </div>
          </div>
          <h2 class="tests-title">Tests</h2>
          <table class="tests">
            <thead>
              <tr>
                <th>Test</th>
                <th>Fee</th>
                <th>Result</th>
              </tr>
            </thead>
            <tbody>
              @for (test of lab.tests; track test.labAppointmentTestId) {
                <tr>
                  <td>{{ test.testName }}</td>
                  <td>{{ test.fee | currency }}</td>
                  <td>
                    @if (canRecordResults()) {
                      <div class="result-entry">
                        <input
                          #resultInput
                          [value]="results()[test.labAppointmentTestId] ?? ''"
                          (input)="setResult(test.labAppointmentTestId, resultInput.value)"
                          maxlength="2000"
                          [placeholder]="test.testResult || 'Enter the result'"
                          [attr.aria-label]="'Result for ' + test.testName"
                        />
                        <button
                          type="button"
                          class="btn btn-primary"
                          [disabled]="saving() || !results()[test.labAppointmentTestId]?.trim()"
                          (click)="recordResult(test.labAppointmentTestId)"
                        >
                          Save
                        </button>
                      </div>
                    } @else {
                      {{ test.testResult || 'Awaiting result' }}
                    }
                    @if (test.resultFile) {
                      <button
                        type="button"
                        class="file-link"
                        (click)="downloadResultFile(test.labAppointmentTestId)"
                      >
                        📎 {{ test.resultFile.fileName }}
                      </button>
                    }
                    @if (canRecordResults()) {
                      <label class="file-link">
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
                      <span class="result-date">{{ test.resultDate | date: 'medium' }}</span>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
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
              <p class="stars-read" [attr.aria-label]="review.rating + ' out of 5'">
                {{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5 - review.rating) }}
              </p>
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
      <a routerLink="/appointments" class="back-link">← Back</a>
      <p>Appointment not found.</p>
    }
  `,
  styles: [
    `
      .back-link {
        display: inline-block;
        margin-bottom: 1rem;
        color: #667eea;
        text-decoration: none;
        &:hover {
          text-decoration: underline;
        }
      }
      .detail-card {
        background: #fff;
        border-radius: 12px;
        padding: 2rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
      }
      .detail-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
        h1 {
          margin: 0;
          font-size: 1.4rem;
        }
      }
      .info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
        gap: 1rem;
      }
      .info-item {
        display: flex;
        flex-direction: column;
        padding: 0.5rem 0;
      }
      .label {
        font-size: 0.8rem;
        color: #888;
        margin-bottom: 0.2rem;
      }
      .value {
        font-size: 0.95rem;
        color: #333;
        font-weight: 500;
      }
      .notes {
        white-space: pre-line;
      }
      .actions {
        margin-top: 1.5rem;
        padding-top: 1.25rem;
        border-top: 1px solid #edf2f7;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        label {
          font-size: 0.8rem;
          color: #888;
        }
        textarea {
          padding: 0.5rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          font: inherit;
        }
      }
      .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
      }
      .btn {
        padding: 0.5rem 1rem;
        border: none;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
        color: #fff;
        &:disabled {
          opacity: 0.6;
          cursor: default;
        }
      }
      .btn-primary {
        background: #667eea;
      }
      .btn-success {
        background: #48bb78;
      }
      .btn-danger {
        background: #e53e3e;
      }
      .btn-muted {
        background: #a0aec0;
      }
      .hint {
        margin: 0;
        font-size: 0.8rem;
        color: #888;
      }
      .result-entry {
        display: flex;
        gap: 0.4rem;
        input {
          flex: 1;
          padding: 0.35rem 0.5rem;
          border: 1px solid #e2e8f0;
          border-radius: 6px;
        }
        .btn {
          padding: 0.35rem 0.8rem;
        }
      }
      .result-date {
        display: block;
        font-size: 0.75rem;
        color: #888;
        margin-top: 0.2rem;
      }
      .file-link {
        display: block;
        margin-top: 0.3rem;
        background: none;
        border: none;
        padding: 0;
        color: #667eea;
        cursor: pointer;
        font-size: 0.8rem;
      }
      .review {
        margin-top: 1rem;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        textarea {
          padding: 0.5rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          font: inherit;
        }
      }
      .stars button {
        background: none;
        border: none;
        font-size: 1.6rem;
        color: #cbd5e0;
        cursor: pointer;
        padding: 0 0.1rem;
        &.on {
          color: #ecc94b;
        }
      }
      .stars-read {
        margin: 0;
        color: #ecc94b;
        font-size: 1.2rem;
      }
      .tests-title {
        font-size: 1.1rem;
        margin: 1.5rem 0 0.5rem;
      }
      .tests {
        width: 100%;
        border-collapse: collapse;
        th,
        td {
          text-align: left;
          padding: 0.5rem;
          border-bottom: 1px solid #edf2f7;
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
  private readonly locale = inject(LOCALE_ID);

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
    const amount = formatCurrency(
      payment.amount,
      this.locale,
      getCurrencySymbol('PKR', 'wide', this.locale),
      'PKR',
    );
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
