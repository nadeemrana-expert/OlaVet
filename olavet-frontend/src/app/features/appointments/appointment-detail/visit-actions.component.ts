import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { Observable } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { AppointmentStatus, LabAppointment, VetAppointment } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { appointmentItem } from '../../../shared/appointment-item';
import { daysUntil, formatWhen } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { formatMoney } from '../../../shared/pipes/money.pipe';

interface Action {
  to: AppointmentStatus;
  label: string;
  look: string;
}

interface Question {
  title: string;
  message: string;
  yes: string;
  no?: string;
  /** Who reads the answer to "Why?"; without readers it isn't asked. */
  readers?: string;
}

const CANCEL: Action = { to: 'Cancelled', label: 'Cancel the visit', look: 'btn btn-outline' };

/**
 * What the reader can do about a visit: answer the request, close it once it has begun, call it off. As in the API:
 * the vet for their visits, the lab for its own, an admin for both, and the owner until it starts.
 */
@Component({
  selector: 'app-visit-actions',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmDialogComponent],
  template: `
    @if (actions().length) {
      <div class="actions">
        @if (missing()) {
          <p class="hint">Still missing: {{ missing() }}</p>
        }
        @for (action of actions(); track action.to) {
          <button
            type="button"
            [class]="action.look"
            [disabled]="saving() || (action.to === 'Completed' && !!missing())"
            (click)="choose(action.to)"
          >
            {{ action.label }}
          </button>
        }
      </div>
    }
    <app-confirm-dialog
      [isOpen]="!!asking()"
      [title]="question().title"
      [message]="question().message"
      [confirmText]="question().yes"
      [cancelText]="question().no ?? 'Keep it'"
      (confirmed)="take(asking()!)"
      (cancelled)="asking.set(null)"
    >
      @if (question().readers; as readers) {
        <div class="form-group">
          <label for="why">Why? <small>(optional)</small></label>
          <textarea
            #field
            id="why"
            rows="3"
            maxlength="500"
            aria-describedby="why-readers"
            [value]="why()"
            (input)="why.set(field.value)"
          ></textarea>
          <p id="why-readers" class="hint">{{ readers }} will read this.</p>
        </div>
      }
    </app-confirm-dialog>
  `,
  styles: [
    `
      /* In the page's header, or at the end of a lab's results. */
      :host {
        display: contents;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: flex-end;
        gap: 0.6rem;
      }
      .actions > .hint {
        flex: 1 1 16rem;
      }
      .link-button {
        min-height: 40px;
        margin-right: 0.6rem;
      }
      .form-group {
        margin: 1.1rem 0 0;
      }
      /* The two that answer the question share the width, the rare one stands under them. */
      @media (max-width: 640px) {
        .btn {
          flex: 1;
        }
        .actions > .hint,
        .link-button {
          flex: 1 0 100%;
        }
        .link-button {
          order: 1;
          justify-content: center;
          margin: 0;
        }
      }
    `,
  ],
})
export class VisitActionsComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly notify = inject(NotificationService);
  private readonly now = inject(Clock).now;
  private readonly auth = inject(AuthService);
  private readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  private readonly isAdmin = this.auth.hasRole(RoleNames.Admin);

  readonly visit = input.required<VetAppointment | LabAppointment>();
  /** The visit as the API has it now. */
  readonly changed = output<VetAppointment | LabAppointment>();

  protected readonly saving = signal(false);
  protected readonly asking = signal<AppointmentStatus | null>(null);
  protected readonly why = signal('');

  private readonly item = computed(() => appointmentItem(this.visit()));
  /** A lab visit is done when every test has a result: which ones it still waits for. */
  protected readonly missing = computed(() => {
    const visit = this.visit();
    if (!('tests' in visit) || !this.actions().some((action) => action.to === 'Completed'))
      return '';
    const waiting = visit.tests.filter((test) => !test.testResult && !test.resultFile);
    return waiting.map((test) => test.testName).join(', ');
  });
  protected readonly actions = computed((): Action[] => {
    const { kind, status, at } = this.item();
    const now = this.now();
    const begun = Date.parse(at) <= +now;
    const theirs = kind === 'vet' ? RoleNames.Vet : RoleNames.LabTechnician;
    if (!this.isAdmin && !this.auth.hasRole(theirs)) {
      return this.isOwner && !begun && ['Pending', 'Confirmed'].includes(status) ? [CANCEL] : [];
    }
    if (status === 'Pending') {
      // Once its day is over, neither answer is the usual one.
      const look = daysUntil(at, now) < 0 ? 'btn btn-outline' : 'btn btn-primary';
      return [
        { to: 'Rejected', label: 'Decline', look: 'btn btn-outline' },
        { to: 'Confirmed', label: 'Confirm', look },
      ];
    }
    if (status !== 'Confirmed') return [];
    if (!begun) return [CANCEL];
    // The vet or lab closes its own visits; an admin steps in once the day is over.
    const look = this.isAdmin && daysUntil(at, now) === 0 ? 'btn btn-outline' : 'btn btn-primary';
    return [
      { ...CANCEL, look: 'link-button' },
      { to: 'NoShow', label: 'No-show', look: 'btn btn-outline' },
      { to: 'Completed', label: 'Mark done', look },
    ];
  });

  /** What to ask before doing it. */
  protected readonly question = computed((): Question => {
    const { petName, ownerName, provider, at } = this.item();
    const other = this.isOwner ? provider : ownerName;
    const readers = this.isAdmin ? `${ownerName} and ${provider}` : other;
    const message = this.refund();
    switch (this.asking()) {
      case 'Rejected':
        return { title: 'Decline this request?', message, yes: 'Decline', readers };
      case 'Cancelled':
        return { title: 'Cancel this visit?', message, yes: 'Cancel the visit', readers };
      case 'NoShow':
        return {
          title: `${petName} didn't come?`,
          message:
            `The visit (${formatWhen(at)}) is closed as a no-show. That can't be changed later.` +
            (this.visit().payment
              ? ' The payment is kept: to give it back, cancel the visit instead.'
              : ''),
          yes: 'Close as no-show',
          no: 'Go back',
        };
      default:
        return { title: '', message: '', yes: '' };
    }
  });

  /** One press is enough for what is usual. The rest can't be taken back, so it asks first. */
  protected choose(status: AppointmentStatus): void {
    if (status === 'Confirmed' || status === 'Completed') this.take(status);
    else this.asking.set(status);
  }

  protected take(status: AppointmentStatus): void {
    const { kind, id, petName, at } = this.item();
    const notes = (this.question().readers && this.why().trim()) || undefined;
    const request: Observable<VetAppointment | LabAppointment> =
      kind === 'vet'
        ? this.appointments.changeVetAppointmentStatus(id, { status, notes })
        : this.appointments.changeLabAppointmentStatus(id, { status, notes });
    this.asking.set(null);
    this.saving.set(true);
    request.subscribe({
      next: (visit) => {
        this.why.set('');
        this.saving.set(false);
        this.notify.success(DONE[status] ?? 'Saved', `${petName}, ${formatWhen(at)}`);
        this.changed.emit(visit);
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }

  private refund(): string {
    const { payment } = this.visit();
    if (!payment) return 'It was not paid through the wallet, so nothing goes back there.';
    const amount = formatMoney(payment.amount);
    return this.isOwner
      ? `The ${amount} you paid goes back to your wallet.`
      : `${amount} goes back to the wallet of ${this.item().ownerName}.`;
  }
}

const DONE: Partial<Record<AppointmentStatus, string>> = {
  Confirmed: 'Visit confirmed',
  Rejected: 'Visit declined',
  Cancelled: 'Visit cancelled',
  Completed: 'Visit marked as done',
  NoShow: 'Visit closed as a no-show',
};
