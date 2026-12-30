import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map, of, tap } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { Availability, DAYS_OF_WEEK } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StaffService } from '../../../core/services/staff.service';
import { VetService } from '../../../core/services/vet.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { load } from '../../../shared/load';
import { PluralPipe, plural } from '../../../shared/pipes/plural.pipe';
import { UnsavedChanges } from '../../../shared/unsaved-changes';
import { Hours, hoursProblems, visitsIn, withBreak } from './hours';

/** How long most vets take, in minutes; any other length is typed in. */
const USUAL_LENGTHS = [15, 20, 30, 45, 60];
/** For a vet without any hours yet. */
const USUAL_DAY: Hours[] = [{ startTime: '09:00', endTime: '17:00' }];
/** The API takes 28 a week. */
const HOURS_A_DAY = 4;

const inOrder = <T extends Hours>(hours: T[]): T[] =>
  [...hours].sort((a, b) => a.startTime.localeCompare(b.startTime));
const listed = (words: string[], type: 'conjunction' | 'disjunction'): string =>
  new Intl.ListFormat('en-GB', { type }).format(words);
/** For a button that goes away when it is pressed: the focus stays with its day. */
const focusSwitch = (row: Element) => row.querySelector('input')?.focus();

/** A vet's week: which days they work, from when to when, and how long a visit is. The vet's own, or for an admin. */
@Component({
  selector: 'app-vet-hours',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ConfirmDialogComponent,
    IconComponent,
    LoadStateComponent,
    PluralPipe,
  ],
  templateUrl: './vet-hours.component.html',
  styleUrl: './vet-hours.component.scss',
})
export class VetHoursComponent {
  private readonly vets = inject(VetService);
  private readonly staff = inject(StaffService);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);
  protected readonly isAdmin = inject(AuthService).hasRole(RoleNames.Admin);
  protected readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly vet = load(() =>
    this.vets.getDetails(this.id).pipe(tap((vet) => this.fill(vet.availability))),
  );
  /** A new vet has hours before they have an account. Only admins make accounts, and only they may look. */
  private readonly accounts = load(() => (this.isAdmin ? this.staff.getAll() : of(null)));
  protected readonly noAccount = computed(
    () => this.accounts.value()?.some((a) => a.role === 'Vet' && a.entityId === this.id) === false,
  );
  private readonly nextStep = viewChild<ElementRef<HTMLElement>>('nextStep');

  protected readonly form = this.fb.group({
    days: this.fb.array(DAYS_OF_WEEK.map(() => this.dayForm([]))),
    /** Null for a vet whose visits had several lengths, until one is chosen. */
    length: this.fb.control<number | 'other' | null>(null),
    otherLength: this.fb.control<number | null>(null),
  });
  private readonly entered = toSignal(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
    { initialValue: this.form.getRawValue() },
  );

  protected readonly stored = signal<Availability[]>([]);
  /** How long visits were so far, the most common first. */
  private readonly storedLengths = computed(() => {
    const all = this.stored().map((hours) => hours.slotDurationMinutes);
    const count = (length: number) => all.filter((l) => l === length).length;
    return [...new Set(all)].sort((a, b) => count(b) - count(a));
  });
  protected readonly severalLengths = computed(() => {
    const lengths = [...this.storedLengths()].sort((a, b) => a - b).map(String);
    return this.entered().length === null ? listed(lengths, 'disjunction') : '';
  });

  protected readonly usualLengths = USUAL_LENGTHS;
  protected readonly length = computed(() => {
    const { length, otherLength } = this.entered();
    return (length === 'other' ? otherLength : (length ?? this.storedLengths()[0])) ?? NaN;
  });
  private readonly validLength = computed(
    () => Number.isInteger(this.length()) && this.length() >= 10 && this.length() <= 240,
  );

  /** Where someone is typing: on the way to 6 PM to 9 PM a day may read 6 PM to 5 PM without being told off. */
  protected readonly typingIn = signal<string | null>(null);
  protected readonly lengthComplaint = computed(() =>
    this.validLength() || this.typingIn() === 'length' ? '' : 'Enter 10 to 240 minutes',
  );
  protected readonly week = computed(() => {
    const { days } = this.entered();
    const length = this.length();
    return DAYS_OF_WEEK.map((name, index) => {
      const { open } = days[index];
      const hours = open ? days[index].windows : [];
      const problems = hoursProblems(hours, length);
      const problem = problems.find(Boolean) ?? '';
      const visits = problem || !this.validLength() ? 0 : visitsIn(hours, length);
      return {
        name,
        index,
        open,
        hours,
        controls: this.form.controls.days.at(index).controls,
        problems,
        problem,
        /** The problem, once it is time to say so. */
        complaint: this.typingIn() === name ? '' : problem,
        visits,
        summary: open ? (visits ? 'Room for ' + plural(visits, 'visit') : '') : 'Closed',
        withBreak: problem || hours.length >= HOURS_A_DAY ? undefined : withBreak(hours, length),
      };
    });
  });
  protected readonly visits = computed(() => this.week().reduce((sum, d) => sum + d.visits, 0));
  /** The first open day, while another one has other hours. */
  protected readonly example = computed(() => {
    const open = this.week().filter((day) => day.open);
    const different = new Set(open.map((day) => JSON.stringify(day.hours)));
    return different.size > 1 && !open[0].problem ? open[0].name : null;
  });

  private readonly timetable = computed<Availability[]>(() =>
    this.week().flatMap(({ name, hours }) =>
      inOrder(hours).map((h) => ({ dayOfWeek: name, ...h, slotDurationMinutes: this.length() })),
    ),
  );
  /** The timetable as it was loaded, to tell what changed. */
  private readonly untouched = signal('');
  protected readonly changed = computed(
    () =>
      JSON.stringify(this.timetable()) !== this.untouched() ||
      (this.storedLengths().length > 1 && this.entered().length !== null),
  );
  protected readonly toCheck = computed(() => {
    const places: string[] = this.week().flatMap((day) => (day.complaint ? day.name : []));
    if (this.lengthComplaint()) places.push('the length of a visit');
    return places.length ? `Check ${listed(places, 'conjunction')}` : '';
  });

  protected readonly saving = signal(false);
  protected readonly confirmEmpty = signal(false);

  constructor() {
    inject(UnsavedChanges).watch(this.changed);
    pageTitle(() => {
      const vet = this.isAdmin && this.vet.value();
      return vet ? `Hours of ${vet.vetName}` : undefined;
    });
  }

  /** A day that opens for the first time takes the hours of the open day before it: most days are alike. */
  protected opened(index: number): void {
    const { open, windows } = this.form.controls.days.at(index).controls;
    if (!open.value || windows.length) return;
    const others = this.week().filter((day) => day.hours.length);
    const like = others.filter((day) => day.index < index).at(-1) ?? others[0];
    this.setHours(index, like?.hours ?? USUAL_DAY);
  }
  /** The focus goes to where the break starts, the first thing to change about it. */
  protected addBreak(index: number, hours: Hours[], row: Element): void {
    const before = this.week()[index].hours;
    const first = hours.findIndex(({ endTime }, i) => endTime !== before[i].endTime);
    this.setHours(index, hours);
    afterNextRender(
      () => row.querySelectorAll<HTMLElement>('input[type=time]')[first * 2 + 1].focus(),
      { injector: this.injector },
    );
  }
  protected useEverywhere(hours: Hours[], row: Element): void {
    focusSwitch(row);
    this.week().forEach((day) => day.open && this.setHours(day.index, hours));
  }
  protected remove(index: number, which: number, row: Element): void {
    focusSwitch(row);
    this.form.controls.days.at(index).controls.windows.removeAt(which);
  }

  protected startTyping(place: string, complaint: string): void {
    if (!complaint) this.typingIn.set(place); // what was wrong before stays in sight until it is right
  }
  protected stopTyping({ currentTarget, relatedTarget }: FocusEvent): void {
    if (!(currentTarget as Element).contains(relatedTarget as Node | null)) this.typingIn.set(null);
  }

  protected discard(): void {
    this.fill(this.stored());
  }

  protected save(): void {
    if (this.saving() || !this.validLength() || this.week().some((day) => day.problem)) return;
    if (!this.timetable().length && !this.confirmEmpty()) {
      this.confirmEmpty.set(true);
      return;
    }
    this.confirmEmpty.set(false);
    this.saving.set(true);
    this.vets.replaceAvailability(this.id, { windows: this.timetable() }).subscribe({
      next: (stored) => {
        this.fill(stored);
        this.saving.set(false);
        this.notify.success('Hours saved');
        const next = this.nextStep();
        if (next) next.nativeElement.focus();
        else void this.router.navigate(['/vets', this.id]);
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }

  private fill(stored: Availability[]): void {
    this.stored.set(stored);
    const [length = 30, ...others] = this.storedLengths();
    const days = DAYS_OF_WEEK.map((day) => stored.filter((hours) => hours.dayOfWeek === day));
    this.form.setControl('days', this.fb.array(days.map((hours) => this.dayForm(inOrder(hours)))));
    this.form.patchValue({
      length: others.length ? null : USUAL_LENGTHS.includes(length) ? length : 'other',
      otherLength: length,
    });
    this.untouched.set(JSON.stringify(this.timetable()));
  }
  private dayForm(hours: Hours[]) {
    return this.fb.group({ open: hours.length > 0, windows: this.hoursForms(hours) });
  }
  private hoursForms(hours: Hours[]) {
    return this.fb.array(
      hours.map(({ startTime, endTime }) => this.fb.group({ startTime, endTime })),
    );
  }
  private setHours(index: number, hours: Hours[]): void {
    this.form.controls.days.at(index).setControl('windows', this.hoursForms(hours));
  }
}
