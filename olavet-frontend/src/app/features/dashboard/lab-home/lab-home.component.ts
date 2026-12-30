import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { AppointmentService } from '../../../core/services/appointment.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { PetService } from '../../../core/services/pet.service';
import { AppointmentItem, asItems } from '../../../shared/appointment-item';
import { daysUntil, formatTime } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { AppointmentRowsComponent } from '../../../shared/components/appointment-rows/appointment-rows.component';
import { VisitStepComponent } from '../../../shared/components/appointment-rows/visit-step.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { ReviewRowsComponent } from '../../../shared/components/review-rows/review-rows.component';
import { load } from '../../../shared/load';
import { petFacts } from '../../../shared/pet';
import { plural } from '../../../shared/pipes/plural.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** A lab's day: the results owners are waiting for, requests to answer, and who comes in next. */
@Component({
  selector: 'app-lab-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AppointmentRowsComponent,
    LoadStateComponent,
    ReviewRowsComponent,
    VisitStepComponent,
    WhenPipe,
  ],
  templateUrl: './lab-home.component.html',
  styles: [
    `
      dl {
        margin-top: 0.9rem;
      }
      dt {
        color: var(--ink-soft);
        font-size: var(--text-m);
      }
      dd {
        font-weight: 600;

        & + dt {
          margin-top: 0.6rem;
        }
        &.notes {
          font-weight: 400;
          overflow-wrap: anywhere;
          white-space: pre-line;
        }
      }
      /* Under the list, where the row above has just said it. */
      @media (max-width: 1100px) {
        .booked {
          display: none;
        }
      }
    `,
  ],
})
export class LabHomeComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly dashboard = inject(DashboardService);
  private readonly pets = inject(PetService);
  protected readonly now = inject(Clock).now;

  protected readonly requests = load(() =>
    this.appointments
      .getLabAppointments({ when: 'upcoming', status: 'Pending', pageSize: 4 })
      .pipe(map(asItems)),
  );
  /** From today on, soonest first. */
  protected readonly confirmed = load(() =>
    this.appointments
      .getLabAppointments({ when: 'upcoming', status: 'Confirmed', pageSize: 30 })
      .pipe(map((page) => asItems(page).items)),
  );
  /** Earlier days that aren't completed: the results aren't all in. */
  private readonly unfinished = load(() =>
    this.appointments
      .getLabAppointments({ when: 'history', status: 'Confirmed', pageSize: 10 })
      .pipe(map((page) => asItems(page).items.reverse())),
  );
  protected readonly comments = load(() => this.dashboard.getLatestComments());

  /** The samples are taken, so the owner is waiting: the oldest first. */
  protected readonly results = computed(() => [
    ...(this.unfinished.value() ?? []),
    ...(this.confirmed.value() ?? []).filter((v) => !this.isAhead(v)),
  ]);
  protected readonly ahead = computed(() => this.confirmed.value()?.filter((v) => this.isAhead(v)));
  protected readonly next = computed(() => this.ahead()?.find((v) => daysUntil(v.at) === 0));

  /** Whom to get ready for, even when that is tomorrow: which tests, on what kind of animal. */
  protected readonly upNext = computed(() => this.ahead()?.[0]);
  protected readonly pet = load(
    () => this.upNext()?.petId,
    (id) => (id ? this.pets.getById(id) : of(undefined)),
  );
  protected readonly facts = petFacts;

  protected readonly summary = computed(() => {
    const visits = this.ahead()?.filter((v) => daysUntil(v.at) === 0);
    if (!visits) return '';
    if (!visits.length) return ', no more visits today';
    const first = `${visits.length > 1 ? 'the next ' : ''}at ${formatTime(visits[0].at)}`;
    return `, ${plural(visits.length, 'visit')} to come, ${first}`;
  });

  /** After a visit moved on: it may stand in another list now. */
  protected reload(): void {
    [this.requests, this.confirmed, this.unfinished].forEach((list) => list.reload());
  }

  private isAhead(item: AppointmentItem): boolean {
    return Date.parse(item.at) > +this.now();
  }
}
