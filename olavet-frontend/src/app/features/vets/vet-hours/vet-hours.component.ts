import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { VetService } from '../../../core/services/vet.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { RoleNames } from '../../../core/constants/permissions';
import { Availability, DAYS_OF_WEEK, DayOfWeek } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** The API's limits (OlaVet.Application/Validators/VetValidators.cs, ReplaceAvailabilityValidator). */
export const MAX_WINDOWS = 28;
const MIN_SLOT = 10;
const MAX_SLOT = 240;

type WindowGroup = FormGroup<{
  dayOfWeek: FormControl<DayOfWeek>;
  startTime: FormControl<string>;
  endTime: FormControl<string>;
  slotDurationMinutes: FormControl<number>;
}>;

/** "HH:mm" → minutes since midnight; NaN when blank or malformed. */
const minutes = (time: string): number => {
  const match = /^(\d{2}):(\d{2})/.exec(time);
  return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
};

/**
 * What is wrong with each window, mirroring the API's checks so the vet sees them before saving: times
 * set, end after start, a slot length of 10–240 minutes that fits at least once, and no overlap with
 * another window on the same day (reported on both windows).
 */
export function windowProblems(windows: readonly Availability[]): string[][] {
  const problems = windows.map((w): string[] => {
    const start = minutes(w.startTime);
    const end = minutes(w.endTime);
    const slot = w.slotDurationMinutes;
    if (Number.isNaN(start) || Number.isNaN(end)) return ['Enter a start and an end time.'];
    if (end <= start) return ['The window must end after it starts.'];
    if (!Number.isInteger(slot) || slot < MIN_SLOT || slot > MAX_SLOT) {
      return [`Slots are ${MIN_SLOT} to ${MAX_SLOT} minutes long.`];
    }
    return end - start < slot ? ['The window must fit at least one slot.'] : [];
  });

  windows.forEach((a, i) => {
    windows.forEach((b, j) => {
      if (i === j || a.dayOfWeek !== b.dayOfWeek) return;
      const overlaps =
        minutes(a.startTime) < minutes(b.endTime) && minutes(b.startTime) < minutes(a.endTime);
      if (overlaps && !problems[i].length) {
        problems[i].push(`Overlaps the ${b.startTime}–${b.endTime} window on ${b.dayOfWeek}.`);
      }
    });
  });
  return problems;
}

@Component({
  selector: 'app-vet-hours',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    LoadingSpinnerComponent,
    ConfirmDialogComponent,
    EmptyStateComponent,
    IconComponent,
  ],
  templateUrl: './vet-hours.component.html',
  styleUrl: './vet-hours.component.scss',
})
export class VetHoursComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly vetService = inject(VetService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly days = DAYS_OF_WEEK;
  protected readonly maxWindows = MAX_WINDOWS;
  protected readonly vetId = signal(0);
  protected readonly vetName = signal('');
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly saving = signal(false);
  protected readonly confirmEmpty = signal(false);

  protected readonly form = this.fb.group({ windows: this.fb.array<WindowGroup>([]) });
  protected readonly windows = this.form.controls.windows;

  /** The windows as entered, as a signal so the checks below re-run on every change. */
  private readonly value = signal<Availability[]>([]);
  protected readonly problems = computed(() => windowProblems(this.value()));
  protected readonly valid = computed(
    () => this.value().length <= MAX_WINDOWS && this.problems().every((p) => p.length === 0),
  );

  /** The API lets a vet change only their own hours (admins anyone's). */
  protected readonly othersHours = computed(
    () =>
      this.auth.hasRole(RoleNames.Vet) &&
      !this.auth.hasRole(RoleNames.Admin) &&
      this.auth.currentUser()?.vetId !== this.vetId(),
  );

  ngOnInit(): void {
    this.vetId.set(Number(this.route.snapshot.paramMap.get('id')));
    this.windows.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.value.set(this.windows.getRawValue()));

    this.vetService.getDetails(this.vetId()).subscribe({
      next: (vet) => {
        this.vetName.set(vet.vetName);
        const order = (w: Availability) => `${DAYS_OF_WEEK.indexOf(w.dayOfWeek)}${w.startTime}`;
        [...vet.availability]
          .sort((a, b) => order(a).localeCompare(order(b)))
          .forEach((w) => this.windows.push(this.window(w)));
        this.value.set(this.windows.getRawValue());
        this.loading.set(false);
      },
      error: () => {
        this.notFound.set(true);
        this.loading.set(false);
      },
    });
  }

  protected add(): void {
    if (this.windows.length >= MAX_WINDOWS) return;
    // A new window starts on the day after the last one, with the usual clinic hours.
    const last = this.windows.length
      ? this.windows.at(this.windows.length - 1).getRawValue()
      : undefined;
    const day = last ? DAYS_OF_WEEK[(DAYS_OF_WEEK.indexOf(last.dayOfWeek) + 1) % 7] : 'Monday';
    this.windows.push(
      this.window({
        dayOfWeek: day,
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: last?.slotDurationMinutes ?? 30,
      }),
    );
  }

  protected remove(index: number): void {
    this.windows.removeAt(index);
  }

  protected save(): void {
    if (!this.valid() || this.saving()) return;
    if (this.windows.length === 0) {
      this.confirmEmpty.set(true);
      return;
    }
    this.send();
  }

  protected send(): void {
    this.confirmEmpty.set(false);
    this.saving.set(true);
    this.vetService
      .replaceAvailability(this.vetId(), { windows: this.windows.getRawValue() })
      .subscribe({
        next: () => {
          this.notify.success('Hours saved');
          this.router.navigate(['/vets', this.vetId()]);
        },
        error: () => this.saving.set(false),
      });
  }

  private window(w: Availability): WindowGroup {
    return this.fb.group({
      dayOfWeek: this.fb.control<DayOfWeek>(w.dayOfWeek),
      startTime: [w.startTime],
      endTime: [w.endTime],
      slotDurationMinutes: [w.slotDurationMinutes],
    });
  }
}
