import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { Vet } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { clinicDay, daysUntil, formatDay } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { load } from '../../../shared/load';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** Two lines of four, on a phone too. */
const SHOWN = 8;

/** "When can I come?": the free times of the first day a vet has any, each of them the start of a booking. */
@Component({
  selector: 'app-free-times',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, WhenPipe],
  template: `
    @if (vet().nextAvailableAt) {
      <div class="section-head">
        <h2>{{ heading() }}</h2>
        <a routerLink="/appointments/new" [queryParams]="{ vetId: vet().vetId }">Other days</a>
      </div>
      <ul>
        @for (at of shown(); track at) {
          <li>
            <a
              class="btn-sm"
              routerLink="/appointments/new"
              [queryParams]="{ vetId: vet().vetId, at }"
              ><span class="sr-only">Book </span>{{ at | when: 'time' }}</a
            >
          </li>
        }
        @if (times().length > shown().length) {
          <li>
            <a class="later" routerLink="/appointments/new" [queryParams]="{ vetId: vet().vetId }"
              >{{ times().length - shown().length }} more</a
            >
          </li>
        }
      </ul>
    } @else {
      <h2>Nothing free in the next two weeks</h2>
      <p>
        <a routerLink="/appointments/new" [queryParams]="{ vetId: vet().vetId }"
          >Look further ahead</a
        >
      </p>
    }
  `,
  styles: [
    `
      ul {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 0.5rem;
      }
      .btn-sm,
      .later {
        width: 100%;
        min-height: 40px;
        padding-inline: 0;
      }
      .later {
        display: grid;
        place-items: center;
        font-size: var(--text-m);
      }
      h2 + p {
        margin-top: 0.6rem;
      }
    `,
  ],
})
export class FreeTimesComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly now = inject(Clock).now;

  readonly vet = input.required<Vet>();

  private readonly day = load(
    () => ({ vetId: this.vet().vetId, first: this.vet().nextAvailableAt }),
    ({ vetId, first }) =>
      first
        ? this.appointments
            .getAvailableSlots(vetId, clinicDay(first))
            .pipe(map((slots) => slots.filter((slot) => slot.isAvailable)))
        : of([]),
  );
  /** The first one is known already, so it doesn't wait for the others. */
  protected readonly times = computed(() => {
    const slots = this.day.value();
    return slots?.length ? slots.map((slot) => slot.startTime) : [this.vet().nextAvailableAt!];
  });
  protected readonly shown = computed(() =>
    this.times().length > SHOWN ? this.times().slice(0, SHOWN - 1) : this.times(),
  );

  /** "Free today", "Free on Fri 1 Jan" */
  protected readonly heading = computed(() => {
    const first = this.vet().nextAvailableAt!;
    const day = formatDay(first, this.now());
    return daysUntil(first, this.now()) <= 1 ? `Free ${day.toLowerCase()}` : `Free on ${day}`;
  });
}
