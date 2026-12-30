import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map, of } from 'rxjs';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { AppointmentItem, appointmentItem, isOpen } from '../../../shared/appointment-item';
import { clinicDay } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { load } from '../../../shared/load';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** Whose records a vet most likely came for: today's patients, and those of the days before. */
@Component({
  selector: 'app-recent-patients',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, LoadStateComponent, PetAvatarComponent, WhenPipe],
  template: `
    @for (group of groups(); track group.title) {
      <section>
        <h2>{{ group.title }}</h2>
        <ul class="rows linked">
          @for (visit of group.visits; track visit.petId) {
            <li>
              <app-pet-avatar [species]="visit.petSpecies" [color]="visit.petColor" [size]="40" />
              <div>
                <p class="row-title">
                  <a routerLink="/medical-records" [queryParams]="{ petId: visit.petId }">{{
                    visit.petName
                  }}</a>
                  <span>{{ visit.ownerName }}</span>
                </p>
                <p class="for">{{ visit.what }}</p>
              </div>
              <p class="at">{{ visit.at | when: group.format }}</p>
              <app-icon class="go" name="right" />
            </li>
          }
        </ul>
      </section>
    } @empty {
      @if (visits.value()) {
        <p class="empty-line">Your patients appear here once visits with you are booked.</p>
      } @else {
        <app-load-state [of]="visits" what="Your latest patients" />
      }
    }
  `,
  styles: [
    `
      /* Next to each other where there is room, so both start in sight. */
      :host {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(25rem, 100%), 1fr));
        align-items: start;
        gap: 2.5rem 3rem;
        margin-top: 2.25rem;
      }
      h2 {
        margin-bottom: 0.6rem;
      }
      li {
        grid-template-columns: 40px minmax(0, 1fr) auto;
        align-items: start;
      }
      /* A column that is only there with the arrow: on phones the day stands at the edge. */
      .go {
        grid-area: 1 / 4;
      }
      .row-title span,
      .at {
        color: var(--ink-soft);
        font-size: var(--text-m);
        font-weight: 400;
      }
      .at {
        line-height: 1.42rem;
        font-variant-numeric: tabular-nums;
      }
      .for {
        font-size: var(--text-m);
      }
    `,
  ],
})
export class RecentPatientsComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly vetId = inject(AuthService).currentUser()?.vetId;
  private readonly now = inject(Clock).now;
  private readonly day = computed(() => clinicDay(this.now()));

  protected readonly visits = load(this.day, (day) =>
    forkJoin({
      today: this.vetId ? this.appointments.getVetSchedule(this.vetId, day) : of([]),
      before: this.appointments
        .getVetAppointments({ when: 'history', pageSize: 20 })
        .pipe(map((page) => page.items)),
    }),
  );
  protected readonly groups = computed(() => {
    const { today = [], before = [] } = this.visits.value() ?? {};
    const listed = new Set<number>();
    /** Each pet once, and only for a visit that took place or still will. */
    const patients = (visits: AppointmentItem[]) =>
      visits.filter((visit) => {
        const comes = isOpen(visit) || visit.status === 'Completed';
        return comes && !listed.has(visit.petId) && listed.add(visit.petId);
      });
    return [
      {
        title: "Today's patients",
        format: 'time' as const,
        visits: patients(today.map(appointmentItem)),
      },
      {
        title: 'Earlier patients',
        format: 'day' as const,
        visits: patients(before.map(appointmentItem)).slice(0, 6),
      },
    ].filter((group) => group.visits.length);
  });
}
