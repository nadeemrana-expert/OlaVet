import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { appointmentItem, asItems } from '../../../shared/appointment-item';
import { clinicDay, daysUntil, formatTime } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { AppointmentRowsComponent } from '../../../shared/components/appointment-rows/appointment-rows.component';
import { VisitStepComponent } from '../../../shared/components/appointment-rows/visit-step.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PatientSummaryComponent } from '../../../shared/components/patient-summary/patient-summary.component';
import { ReviewRowsComponent } from '../../../shared/components/review-rows/review-rows.component';
import { load } from '../../../shared/load';
import { plural } from '../../../shared/pipes/plural.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** A vet's day: who waits for an answer, today's visits, the patient who is next, and the days after. */
@Component({
  selector: 'app-vet-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AppointmentRowsComponent,
    LoadStateComponent,
    PatientSummaryComponent,
    ReviewRowsComponent,
    VisitStepComponent,
    WhenPipe,
  ],
  templateUrl: './vet-home.component.html',
  styleUrl: './vet-home.component.scss',
})
export class VetHomeComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly dashboard = inject(DashboardService);
  private readonly vetId = inject(AuthService).currentUser()?.vetId;
  protected readonly now = inject(Clock).now;
  private readonly day = computed(() => clinicDay(this.now()));

  protected readonly requests = load(() =>
    this.appointments
      .getVetAppointments({ when: 'upcoming', status: 'Pending', pageSize: 3 })
      .pipe(map(asItems)),
  );
  /** Seen or still to come. Requests stand on their own; what was called off is no longer on the day. */
  protected readonly today = load(this.day, (day) =>
    (this.vetId ? this.appointments.getVetSchedule(this.vetId, day) : of([])).pipe(
      map((visits) =>
        visits
          .map(appointmentItem)
          .filter((v) => !['Pending', 'Cancelled', 'Rejected'].includes(v.status)),
      ),
    ),
  );
  protected readonly next = computed(() =>
    this.today.value()?.find((v) => v.status === 'Confirmed' && Date.parse(v.at) > +this.now()),
  );
  protected readonly later = load(() =>
    this.appointments
      .getVetAppointments({ when: 'upcoming', status: 'Confirmed', pageSize: 30 })
      .pipe(
        map((page) =>
          asItems(page)
            .items.filter((v) => daysUntil(v.at) > 0)
            .slice(0, 6),
        ),
      ),
  );
  /** Whom to get ready for: once today's visits are done, the first of the days after. */
  protected readonly upNext = computed(() => this.next() ?? this.later.value()?.[0]);
  /** Their day has passed, and nobody said whether the pet came. */
  protected readonly unclosed = load(() =>
    this.appointments
      .getVetAppointments({ when: 'history', status: 'Confirmed', pageSize: 4 })
      .pipe(map(asItems)),
  );
  protected readonly comments = load(() => this.dashboard.getLatestComments());

  protected readonly summary = computed(() => {
    const visits = this.today.value();
    if (!visits) return '';
    if (!visits.length) return ', no visits';
    const next = this.next();
    const rest = next ? `next ${next.petName} at ${formatTime(next.at)}` : 'all behind you';
    return `, ${plural(visits.length, 'visit')}, ${rest}`;
  });

  /** After a visit moved on: it may stand in another list now. */
  protected reload(): void {
    [this.requests, this.today, this.unclosed, this.later].forEach((list) => list.reload());
  }
}
