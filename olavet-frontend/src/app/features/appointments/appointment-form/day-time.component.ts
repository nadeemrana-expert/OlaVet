import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { addDays, clinicDay, clinicTime, formatWeekday } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** Two weeks, so that the same weekday stands under itself. */
const DAYS_IN_SIGHT = 14;
const PARTS_OF_DAY = [
  { name: 'Morning', from: '00:00', until: '12:00' },
  { name: 'Afternoon', from: '12:00', until: '17:00' },
  { name: 'Evening', from: '17:00', until: '24:00' },
];

/**
 * The question "When?": the next two weeks as tiles, any later day by its date, and the times of the chosen day. What
 * there is to say about that day (nothing free, still loading) goes between the two.
 */
@Component({
  selector: 'app-day-time',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [WhenPipe],
  template: `
    <div class="section-head">
      <h2 id="when">When?</h2>
      @if (!byDate()) {
        <button type="button" class="link-button" (click)="askForDate()">Another day</button>
      }
    </div>
    <div class="days" role="radiogroup" aria-labelledby="when">
      @for (d of days(); track d.day) {
        <label class="choice">
          <input
            type="radio"
            name="day"
            [checked]="d.day === day()"
            [disabled]="d.off"
            (change)="day.set(d.day); asked.set(false)"
          />
          <small>{{ d.weekday }}</small>
          <span
            >{{ d.date }}
            <span class="month" [class.new]="d.date === '1'">{{ d.month }}</span></span
          >
        </label>
      }
    </div>
    @if (byDate()) {
      <div class="form-group by-date">
        <label for="other-day">Another day</label>
        <input
          #date
          type="date"
          id="other-day"
          aria-describedby="other-day-hint"
          [min]="days()[0].day"
          [max]="last()"
          [value]="day()"
          [class.invalid]="outside()"
          (change)="chooseDate(date)"
          (blur)="outside.set(!date.validity.valid)"
        />
        <p id="other-day-hint" [class]="outside() ? 'error' : 'hint'">
          @if (full()) {
            Nothing is free in the next two weeks. Choose a later day, up to
          } @else {
            Up to
          }
          {{ last() | when: 'date' }}{{ full() ? '.' : '' }}
        </p>
      </div>
    }

    <ng-content />

    <div [class.stale]="loading()">
      @for (part of parts(); track part.name) {
        <div class="part" role="radiogroup" [attr.aria-label]="part.name">
          <p aria-hidden="true">{{ part.name }}</p>
          <div class="times">
            @for (at of part.times; track at) {
              <label class="choice">
                <input type="radio" name="time" [checked]="at === time()" (change)="time.set(at)" />
                {{ at | when: 'time' }}
              </label>
            }
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: './day-time.component.scss',
})
export class DayTimeComponent {
  private readonly now = inject(Clock).now;
  private readonly injector = inject(Injector);

  /** yyyy-MM-dd; empty until there is a day to propose. */
  readonly day = model.required<string>();
  /** The chosen one of `times`. */
  readonly time = model.required<string | undefined>();
  /** The instants to choose from on that day. */
  readonly times = input.required<readonly string[]>();
  /** They are still those of the day before. */
  readonly loading = input(false);
  /** False for a day in sight that is known to have nothing. */
  readonly canChoose = input.required<(day: string) => boolean>();
  /** How far ahead, in days. */
  readonly ahead = input.required<number>();

  protected readonly days = computed(() => {
    const today = clinicDay(this.now());
    return Array.from({ length: DAYS_IN_SIGHT }, (_, i) => {
      const day = addDays(today, i);
      const [weekday, date, month] = formatWeekday(day).split('\u00a0');
      const off = !this.canChoose()(day);
      return { day, weekday: i ? weekday : 'Today', date, month, off };
    });
  });
  protected readonly full = computed(() => this.days().every(({ off }) => off));
  protected readonly last = computed(() => addDays(this.days()[0].day, this.ahead()));

  protected readonly asked = signal(false);
  /** Asked for, or needed because the chosen day isn't among the tiles. */
  protected readonly byDate = computed(
    () => this.asked() || !this.days().some(({ day }) => day === this.day()),
  );
  protected readonly outside = signal(false);
  private readonly date = viewChild<ElementRef<HTMLInputElement>>('date');

  protected readonly parts = computed(() =>
    PARTS_OF_DAY.map(({ name, from, until }) => ({
      name,
      times: this.times().filter((at) => from <= clinicTime(at) && clinicTime(at) < until),
    })).filter(({ times }) => times.length),
  );

  protected askForDate(): void {
    this.asked.set(true);
    afterNextRender(() => this.date()?.nativeElement.focus(), { injector: this.injector });
  }

  /** A date is complete, and wrong, several times while someone types its year. */
  protected chooseDate({ value, validity }: HTMLInputElement): void {
    if (!value || !validity.valid) return;
    this.outside.set(false);
    this.day.set(value);
  }
}
