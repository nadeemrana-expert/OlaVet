import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Availability, DAYS_OF_WEEK } from '../../../core/models';
import { clinicDay, formatClock } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';

/** A vet's week, the days they are closed too, as on a clinic's door. */
@Component({
  selector: 'app-vet-week',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (day of week(); track day.name) {
        <li
          [class.closed]="!day.windows.length"
          [attr.aria-current]="day.name === today() ? 'date' : null"
        >
          <span>{{ day.name }}</span>
          <span class="windows">
            @for (window of day.windows; track window) {
              <span>{{ window }}</span>
            } @empty {
              Closed
            }
          </span>
        </li>
      }
    </ul>
  `,
  styleUrl: './vet-week.component.scss',
})
export class VetWeekComponent {
  private readonly now = inject(Clock).now;

  readonly hours = input.required<Availability[]>();

  protected readonly week = computed(() =>
    DAYS_OF_WEEK.map((name) => ({
      name,
      windows: this.hours()
        .filter((window) => window.dayOfWeek === name)
        .map((window) => `${formatClock(window.startTime)} to ${formatClock(window.endTime)}`),
    })),
  );
  protected readonly today = computed(
    () => DAYS_OF_WEEK[(new Date(clinicDay(this.now())).getUTCDay() + 6) % 7],
  );
}
