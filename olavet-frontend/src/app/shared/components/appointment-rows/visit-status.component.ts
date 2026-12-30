import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RoleNames } from '../../../core/constants/permissions';
import { AuthService } from '../../../core/services/auth.service';
import { AppointmentItem, isOver } from '../../appointment-item';
import { daysUntil } from '../../clinic-time';
import { Clock } from '../../clock';
import { StatusComponent } from '../status/status.component';

/**
 * Where an appointment stands, when that says something. Most visits are confirmed until they take place and
 * completed after it, so a list leaves both out: staff see what still needs them, everyone what isn't settled or
 * didn't go ahead.
 */
@Component({
  selector: 'app-visit-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StatusComponent],
  template: `
    @if (status(); as status) {
      <app-status [value]="status" />
    }
  `,
})
export class VisitStatusComponent {
  private readonly clock = inject(Clock);
  private readonly isOwner = inject(AuthService).hasRole(RoleNames.PetOwner);

  readonly item = input.required<AppointmentItem>();

  protected readonly status = computed((): string | null => {
    const now = this.clock.now();
    const { status, at } = this.item();
    const over = isOver(this.item(), now);
    if (status === 'Pending') {
      if (over) return 'NeverAnswered';
      return this.isOwner ? 'Unconfirmed' : status;
    }
    if (status === 'Confirmed') return over && !this.isOwner ? 'NotClosed' : null;
    // Among today's visits, done is worth telling from still to do.
    if (status === 'Completed') return daysUntil(at, now) === 0 ? status : null;
    return status;
  });
}
