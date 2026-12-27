import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AppointmentService } from '../../../core/services/appointment.service';
import {
  AppointmentStatus,
  LabAppointment,
  PaymentInfo,
  VetAppointment,
} from '../../../core/models/appointment.model';
import { Review } from '../../../core/models/review.model';
import { ACCEPTED_FILE_TYPES } from '../../../core/models/medical-record.model';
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
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LoadingSpinnerComponent, StatusBadgePipe],
  template: `
    @if (loading) {
      <app-loading-spinner message="Loading appointment…" />
    } @else if (vet) {
      <a routerLink="/appointments" class="back-link">← Back</a>
      <div class="detail-card">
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
            <span class="label">Notes</span><span class="value notes">{{ vet.notes || '—' }}</span>
          </div>
          <div class="info-item">
            <span class="label">Payment</span
            ><span class="value">{{ paymentText(vet.payment) }}</span>
          </div>
        </div>
        <ng-container *ngTemplateOutlet="actionsPanel; context: { status: vet.status }" />
        <ng-container
          *ngTemplateOutlet="reviewPanel; context: { status: vet.status, review: vet.review }"
        />
      </div>
    } @else if (lab) {
      <a routerLink="/appointments" class="back-link">← Back</a>
      <div class="detail-card">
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
            <span class="label">Notes</span><span class="value notes">{{ lab.notes || '—' }}</span>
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
                  @if (canRecordResults(lab.status)) {
                    <div class="result-entry">
                      <input
                        [(ngModel)]="results[test.labAppointmentTestId]"
                        maxlength="2000"
                        [placeholder]="test.testResult || 'Enter the result'"
                        [attr.aria-label]="'Result for ' + test.testName"
                      />
                      <button
                        type="button"
                        class="btn btn-primary"
                        [disabled]="saving || !results[test.labAppointmentTestId]?.trim()"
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
                  @if (canRecordResults(lab.status)) {
                    <label class="file-link">
                      {{ test.resultFile ? 'Replace report' : 'Upload report (PDF or image)' }}
                      <input
                        type="file"
                        hidden
                        [accept]="acceptedTypes"
                        [disabled]="saving"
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
        <ng-container *ngTemplateOutlet="actionsPanel; context: { status: lab.status }" />
        <ng-container
          *ngTemplateOutlet="reviewPanel; context: { status: lab.status, review: lab.review }"
        />
      </div>
    } @else {
      <a routerLink="/appointments" class="back-link">← Back</a>
      <p>Appointment not found.</p>
    }

    <ng-template #actionsPanel let-status="status">
      @if (actionsFor(status); as actions) {
        @if (actions.length) {
          <div class="actions">
            <label for="note">Note (optional, e.g. why it's rejected or cancelled)</label>
            <textarea id="note" rows="2" maxlength="500" [(ngModel)]="note"></textarea>
            <div class="buttons">
              @for (action of actions; track action.status) {
                <button
                  type="button"
                  [class]="'btn ' + action.style"
                  [disabled]="saving"
                  (click)="change(action.status)"
                >
                  {{ action.label }}
                </button>
              }
            </div>
            <p class="hint">Rejecting or cancelling refunds the payment to the owner's wallet.</p>
          </div>
        }
      }
    </ng-template>

    <ng-template #reviewPanel let-status="status" let-review="review">
      @if (status === 'Completed' && (review || isOwner)) {
        <div class="review">
          <h2 class="tests-title">Review</h2>
          @if (isOwner && (editingReview || !review)) {
            <div class="stars" role="radiogroup" aria-label="Rating">
              @for (star of [1, 2, 3, 4, 5]; track star) {
                <button
                  type="button"
                  role="radio"
                  [attr.aria-checked]="rating === star"
                  [class.on]="star <= rating"
                  (click)="rating = star"
                >
                  ★
                </button>
              }
            </div>
            <textarea
              rows="2"
              maxlength="1000"
              placeholder="How did it go? (optional)"
              [(ngModel)]="reviewComments"
            ></textarea>
            <div class="buttons">
              <button
                type="button"
                class="btn btn-primary"
                [disabled]="saving || !rating"
                (click)="saveReview(!!review)"
              >
                {{ review ? 'Save changes' : 'Post review' }}
              </button>
              @if (review) {
                <button type="button" class="btn btn-muted" (click)="editingReview = false">
                  Cancel
                </button>
              }
            </div>
          } @else if (review) {
            <p class="stars-read">
              {{ '★'.repeat(review.rating) }}{{ '☆'.repeat(5 - review.rating) }}
            </p>
            @if (review.comments) {
              <p>{{ review.comments }}</p>
            }
            @if (isOwner) {
              <div class="buttons">
                <button type="button" class="btn btn-muted" (click)="editReview(review)">
                  Edit
                </button>
                <button
                  type="button"
                  class="btn btn-danger"
                  [disabled]="saving"
                  (click)="deleteReview()"
                >
                  Delete
                </button>
              </div>
            }
          }
        </div>
      }
    </ng-template>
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
      :host ::ng-deep {
        .badge {
          padding: 3px 10px;
          border-radius: 12px;
          font-size: 0.75rem;
          font-weight: 600;
        }
        .badge-success {
          background: #c6f6d5;
          color: #276749;
        }
        .badge-warning {
          background: #fefcbf;
          color: #975a16;
        }
        .badge-danger {
          background: #fed7d7;
          color: #9b2c2c;
        }
        .badge-info {
          background: #bee3f8;
          color: #2a4365;
        }
        .badge-default {
          background: #edf2f7;
          color: #4a5568;
        }
      }
    `,
  ],
})
export class AppointmentDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private appointmentService = inject(AppointmentService);
  private auth = inject(AuthService);
  private notify = inject(NotificationService);
  vet: VetAppointment | null = null;
  lab: LabAppointment | null = null;
  loading = true;
  saving = false;
  note = '';
  results: Record<number, string> = {};
  readonly acceptedTypes = ACCEPTED_FILE_TYPES;
  rating = 0;
  reviewComments = '';
  editingReview = false;

  get isOwner(): boolean {
    return this.auth.hasRole('PetOwner');
  }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    const done = { error: () => (this.loading = false) };
    if (this.route.snapshot.data['kind'] === 'lab') {
      this.appointmentService.getLabAppointment(id).subscribe({
        ...done,
        next: (a) => {
          this.lab = a;
          this.loading = false;
        },
      });
    } else {
      this.appointmentService.getVetAppointment(id).subscribe({
        ...done,
        next: (a) => {
          this.vet = a;
          this.loading = false;
        },
      });
    }
  }

  /**
   * The buttons this user is offered. A hint only: the API decides (e.g. an owner can't cancel once the
   * appointment has started, and only the appointment's own vet or lab can confirm it).
   */
  actionsFor(status: AppointmentStatus): StatusAction[] {
    const provider =
      this.auth.hasRole('Admin') || this.auth.hasRole(this.lab ? 'LabTechnician' : 'Vet');
    const owner = this.auth.hasRole('PetOwner');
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
  }

  change(status: AppointmentStatus): void {
    this.saving = true;
    const request = { status, notes: this.note.trim() || undefined };
    const finished = { error: () => (this.saving = false) }; // the error interceptor shows the API's message
    if (this.lab) {
      this.appointmentService
        .changeLabAppointmentStatus(this.lab.labAppointmentId, request)
        .subscribe({
          ...finished,
          next: (a) => this.changed((this.lab = a).status),
        });
    } else if (this.vet) {
      this.appointmentService
        .changeVetAppointmentStatus(this.vet.vetAppointmentId, request)
        .subscribe({
          ...finished,
          next: (a) => this.changed((this.vet = a).status),
        });
    }
  }

  /** The lab's technicians (and admins) enter results once the lab has accepted the booking. */
  canRecordResults(status: AppointmentStatus): boolean {
    return (
      (this.auth.hasRole('LabTechnician') || this.auth.hasRole('Admin')) &&
      (status === 'Confirmed' || status === 'Completed')
    );
  }

  recordResult(testId: number): void {
    if (!this.lab) return;
    this.saving = true;
    this.appointmentService
      .recordLabResult(this.lab.labAppointmentId, testId, {
        testResult: this.results[testId].trim(),
      })
      .subscribe({
        next: (a) => {
          this.lab = a;
          delete this.results[testId];
          this.saving = false;
          this.notify.success('Result saved');
        },
        error: () => (this.saving = false),
      });
  }

  uploadResultFile(testId: number, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!this.lab || !file) return;
    this.saving = true;
    this.appointmentService.uploadLabResultFile(this.lab.labAppointmentId, testId, file).subscribe({
      next: (a) => {
        this.lab = a;
        this.saving = false;
        this.notify.success('Report uploaded');
      },
      error: () => (this.saving = false),
    });
  }

  downloadResultFile(testId: number): void {
    if (this.lab)
      this.appointmentService.downloadLabResultFile(this.lab.labAppointmentId, testId).subscribe();
  }

  editReview(review: Review): void {
    this.rating = review.rating;
    this.reviewComments = review.comments ?? '';
    this.editingReview = true;
  }

  saveReview(exists: boolean): void {
    const target = this.reviewTarget();
    if (!target) return;
    this.saving = true;
    const request = { rating: this.rating, comments: this.reviewComments.trim() || undefined };
    this.appointmentService.saveReview(target.kind, target.id, request, exists).subscribe({
      next: (review) => {
        this.setReview(review);
        this.editingReview = false;
        this.saving = false;
        this.notify.success(exists ? 'Review updated' : 'Thanks for your review!');
      },
      error: () => (this.saving = false),
    });
  }

  deleteReview(): void {
    const target = this.reviewTarget();
    if (!target) return;
    this.saving = true;
    this.appointmentService.deleteReview(target.kind, target.id).subscribe({
      next: () => {
        this.setReview(null);
        this.rating = 0;
        this.reviewComments = '';
        this.saving = false;
        this.notify.success('Review deleted');
      },
      error: () => (this.saving = false),
    });
  }

  private reviewTarget(): { kind: 'vet' | 'lab'; id: number } | null {
    if (this.lab) return { kind: 'lab', id: this.lab.labAppointmentId };
    if (this.vet) return { kind: 'vet', id: this.vet.vetAppointmentId };
    return null;
  }

  private setReview(review: Review | null): void {
    if (this.lab) this.lab = { ...this.lab, review };
    if (this.vet) this.vet = { ...this.vet, review };
  }

  paymentText(payment: PaymentInfo | null | undefined): string {
    if (!payment) return 'Not paid through the wallet';
    const amount = new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR' }).format(
      payment.amount,
    );
    return payment.refundedAt ? `${amount} (refunded)` : `${amount} from the wallet`;
  }

  private changed(status: string): void {
    this.saving = false;
    this.note = '';
    this.notify.success(`Appointment ${status.toLowerCase()}`);
  }
}
