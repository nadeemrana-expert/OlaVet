import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RoleNames } from '../../../core/constants/permissions';
import { AuthService } from '../../../core/services/auth.service';
import { AppointmentItem, isOver } from '../../appointment-item';
import { daysUntil } from '../../clinic-time';
import { Clock } from '../../clock';
import { StatusComponent } from '../status/status.component';

/**
 * Where a visit stands, when that says something. Most visits are confirmed until they take place and completed
 * after it, so a list leaves both out: staff see what still needs them, everyone what isn't settled or didn't go
 * ahead.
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
  private readonly auth = inject(AuthService);

  readonly item = input.required<AppointmentItem>();

  protected readonly status = computed((): string | null => {
    const now = this.clock.now();
    const { kind, status, at, resultsMissing } = this.item();
    const over = isOver(this.item(), now);
    // As in the API: the vet for their visits, the lab for its own, an admin for both.
    const theirs = kind === 'vet' ? RoleNames.Vet : RoleNames.LabTechnician;
    const isAdmin = this.auth.hasRole(RoleNames.Admin);
    const isYours = isAdmin || this.auth.hasRole(theirs);
    switch (status) {
      case 'Pending':
        if (over) return 'NeverAnswered';
        return isYours ? status : 'Unconfirmed';
      case 'Confirmed':
        // The vet or lab has the rest of the day for it, before it is an admin's business.
        if (over && isYours && !(isAdmin && daysUntil(at, now) === 0)) return 'NotClosed';
        return over && resultsMissing ? 'NoResults' : null;
      case 'NoShow':
        return this.auth.hasRole(RoleNames.PetOwner) ? 'Missed' : status;
      case 'Completed':
        return null;
      default:
        return status;
    }
  });
}
