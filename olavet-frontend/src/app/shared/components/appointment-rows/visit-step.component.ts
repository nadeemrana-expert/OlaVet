import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { AppointmentStatus } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { AppointmentItem } from '../../appointment-item';
import { daysUntil, formatWhen } from '../../clinic-time';
import { Clock } from '../../clock';
import { ConfirmDialogComponent } from '../confirm-dialog/confirm-dialog.component';
import { VisitStatusComponent } from './visit-status.component';

/** A button that moves the visit to a status, or, without one, a link to its page. */
interface Step {
  label: string;
  to?: AppointmentStatus;
}

/**
 * For the end of a row: what the reader does next with this visit (confirm a request, close a visit that took
 * place, enter its results), or where it stands when that is up to someone else. Anything rarer is on its page.
 */
@Component({
  selector: 'app-visit-step',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ConfirmDialogComponent, VisitStatusComponent],
  template: `
    @for (step of steps(); track step.label) {
      @if (step.to; as status) {
        <button type="button" class="btn-sm" [disabled]="saving()" (click)="choose(status)">
          {{ step.label }}<span class="sr-only"> {{ item().petName }}, {{ when() }}</span>
        </button>
      } @else {
        <a class="btn-sm" [routerLink]="item().link"
          >{{ step.label }}<span class="sr-only"> for {{ item().petName }}, {{ when() }}</span></a
        >
      }
    } @empty {
      <app-visit-status [item]="item()" />
    }
    @if (cameOrNot()) {
      <app-confirm-dialog
        [isOpen]="asking()"
        [title]="noShow().title"
        [message]="noShow().message"
        confirmText="Close as no-show"
        (confirmed)="take('NoShow')"
        (cancelled)="asking.set(false)"
      />
    }
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        gap: 0.5rem;
      }
    `,
  ],
})
export class VisitStepComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly clock = inject(Clock);

  readonly item = input.required<AppointmentItem>();
  /** In a list that asks "Did they come?": both answers, not only the usual one. */
  readonly cameOrNot = input(false, { transform: booleanAttribute });
  readonly done = output<void>();

  protected readonly saving = signal(false);
  protected readonly asking = signal(false);
  protected readonly when = computed(() => formatWhen(this.item().at));
  protected readonly noShow = computed(() => ({
    title: `${this.item().petName} didn't come?`,
    message: `The visit (${this.when()}) is closed as a no-show. That can't be changed later.`,
  }));

  /** As in the API: the vet for their visits, the lab for its own, an admin for both. */
  protected readonly steps = computed((): Step[] => {
    const { kind, status, at, resultsMissing } = this.item();
    const theirs = kind === 'vet' ? RoleNames.Vet : RoleNames.LabTechnician;
    const isAdmin = this.auth.hasRole(RoleNames.Admin);
    if (!isAdmin && !this.auth.hasRole(theirs)) return [];

    const now = this.clock.now();
    if (status === 'Pending' && daysUntil(at, now) >= 0)
      return [{ label: 'Confirm', to: 'Confirmed' }];
    if (status !== 'Confirmed' || Date.parse(at) > +now) return [];
    if (isAdmin && daysUntil(at, now) === 0) return []; // the vet or lab has the rest of the day for it
    if (resultsMissing) return [{ label: 'Enter results' }];
    return this.cameOrNot()
      ? [
          { label: 'Came', to: 'Completed' },
          { label: 'No-show', to: 'NoShow' },
        ]
      : [{ label: 'Mark done', to: 'Completed' }];
  });

  /** One press is enough for what is usual; a no-show stays on the owner's record, so it asks first. */
  protected choose(status: AppointmentStatus): void {
    if (status === 'NoShow') this.asking.set(true);
    else this.take(status);
  }

  protected take(status: AppointmentStatus): void {
    const { kind, id, petName } = this.item();
    const request: Observable<unknown> =
      kind === 'vet'
        ? this.appointments.changeVetAppointmentStatus(id, { status })
        : this.appointments.changeLabAppointmentStatus(id, { status });
    this.asking.set(false);
    this.saving.set(true);
    request.subscribe({
      next: () => {
        this.notify.success(DONE[status] ?? 'Saved', `${petName}, ${this.when()}`);
        this.done.emit();
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}

const DONE: Partial<Record<AppointmentStatus, string>> = {
  Confirmed: 'Visit confirmed',
  Completed: 'Visit marked as done',
  NoShow: 'Visit closed as a no-show',
};
