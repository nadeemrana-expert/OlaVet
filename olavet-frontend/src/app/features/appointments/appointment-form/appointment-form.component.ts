import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, map, of } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { AppointmentType, Pet } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { PetService } from '../../../core/services/pet.service';
import { VetService } from '../../../core/services/vet.service';
import {
  addDays,
  clinicDay,
  clinicInstant,
  formatDay,
  formatTime,
  formatWeekday,
} from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { CheckoutComponent } from '../../../shared/components/checkout/checkout.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { Finders, petOption } from '../../../shared/components/picker/finders';
import { PickerComponent, PickerOption } from '../../../shared/components/picker/picker.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';
import { load } from '../../../shared/load';
import { MoneyPipe, formatMoney, roundMoney } from '../../../shared/pipes/money.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { address, inPeoplesTime, unbroken } from '../../../shared/text';
import { urlFilters } from '../../../shared/url-filters';
import { DayTimeComponent } from './day-time.component';

/** The API's limits. */
const VET_DAYS_AHEAD = 90;
const LAB_DAYS_AHEAD = 365;
const MAX_TESTS = 20;
/** Labs keep no timetable in OlaVet: owners ask for a half hour from 8:00 AM to 7:30 PM, and the lab confirms it. */
const LAB_TIMES = Array.from(
  { length: 24 },
  (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
);
/** With more vets than this, people look for a specialization first. */
const SHORT_LIST = 8;

/**
 * Books a vet visit or lab tests on one page, in the order people think: for whom, with whom, when, what about, and
 * the bill beside it. An address can bring some of it along: kind, petId, vetId, labId, and `at`, a time. What it
 * names but nobody can book is ignored.
 */
@Component({
  selector: 'app-appointment-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    CheckoutComponent,
    DayTimeComponent,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    PetAvatarComponent,
    PickerComponent,
    StarsComponent,
    MoneyPipe,
    WhenPipe,
  ],
  templateUrl: './appointment-form.component.html',
  styleUrl: './appointment-form.component.scss',
})
export class AppointmentFormComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly petService = inject(PetService);
  private readonly vetService = inject(VetService);
  private readonly labService = inject(LabService);
  private readonly ownerService = inject(PetOwnerService);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly now = inject(Clock).now;
  private readonly injector = inject(Injector);
  private readonly given = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly filters = urlFilters({ kind: 'vet' });
  protected readonly isLab = computed(() => this.filters.value().kind === 'lab');

  // ── Which pet? ────────────────────────────────────────────
  /** Who may book for any owner finds the pet by typing; the owner comes with it. */
  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly find = inject(Finders);
  protected readonly petField = new FormControl<PickerOption<Pet> | null>(null);
  private readonly found = toSignal(this.petField.valueChanges);

  protected readonly pets = load(() =>
    this.isAdmin ? of<Pet[]>([]) : this.petService.getAll(1, 100).pipe(map((page) => page.items)),
  );
  /** An owner who has nobody to book for yet. */
  protected readonly petless = computed(() => !this.isAdmin && this.pets.value()?.length === 0);
  protected readonly petId = signal(this.givenId('petId'));
  protected readonly pet = computed(() => {
    if (this.isAdmin) return this.found()?.item;
    const pets = this.pets.value() ?? [];
    return pets.length === 1 ? pets[0] : pets.find(({ petId }) => petId === this.petId());
  });

  // ── Which vet? Which lab? ─────────────────────────────────
  protected readonly vets = load(() =>
    this.vetService.getAll({ pageSize: 100 }).pipe(
      map(({ items }) =>
        items
          .filter((vet) => vet.takesBookings)
          // The soonest first; those without a free time last.
          .sort((a, b) => (a.nextAvailableAt ?? '9').localeCompare(b.nextAvailableAt ?? '9')),
      ),
    ),
  );
  protected readonly vetId = signal(this.givenId('vetId'));
  protected readonly vet = computed(() =>
    this.vets.value()?.find(({ vetId }) => vetId === this.vetId()),
  );
  protected readonly specialization = signal('');
  protected readonly specializations = computed(() => {
    const vets = this.vets.value() ?? [];
    return vets.length > SHORT_LIST ? [...new Set(vets.map((v) => v.specialization))].sort() : [];
  });

  protected readonly labs = load(() =>
    this.labService.getAll(1, 100).pipe(map((page) => page.items.filter((lab) => lab.isActive))),
  );
  protected readonly labId = signal(this.givenId('labId'));
  protected readonly lab = computed(() =>
    this.labs.value()?.find(({ labId }) => labId === this.labId()),
  );

  /** The whole list is open, until someone has picked from it or when the address brought a vet or lab along. */
  protected readonly comparing = linkedSignal(() => {
    const id = this.isLab() ? this.labId : this.vetId;
    return untracked(id) === null;
  });
  protected readonly offeredVets = computed(() => {
    const vet = this.vet();
    if (vet && !this.comparing()) return [vet];
    const wanted = this.specialization();
    return this.vets.value()?.filter((v) => !wanted || v.specialization === wanted) ?? [];
  });
  protected readonly offeredLabs = computed(() => {
    const lab = this.lab();
    return lab && !this.comparing() ? [lab] : (this.labs.value() ?? []);
  });

  // ── Which tests? ──────────────────────────────────────────
  protected readonly tests = load(
    () => this.lab()?.labId,
    (labId) => (labId ? this.labService.getTests(labId) : of(undefined)),
  );
  /** They stay chosen when the lab changes, to compare what each would charge. */
  protected readonly testIds = signal<ReadonlySet<number>>(new Set());
  protected readonly chosenTests = computed(
    () => this.tests.value()?.filter((test) => this.testIds().has(test.labTestId)) ?? [],
  );
  protected readonly maxTests = MAX_TESTS;

  // ── When? ─────────────────────────────────────────────────
  protected readonly daysAhead = computed(() => (this.isLab() ? LAB_DAYS_AHEAD : VET_DAYS_AHEAD));
  /** The time in the address, if it lies within reach. */
  private readonly wish = this.givenTime();
  /** Proposes the first day there is a time. Empty for a vet who is full for two weeks. */
  protected readonly day = linkedSignal(() => {
    const vet = this.isLab() ? undefined : this.vet();
    if (this.wish && (this.isLab() || vet?.vetId === this.givenId('vetId'))) {
      return clinicDay(this.wish);
    }
    if (this.isLab()) return this.firstLabDay();
    return vet?.nextAvailableAt ? clinicDay(vet.nextAvailableAt) : '';
  });
  /** What was chosen on that day; it counts as long as it is free, see `at`. */
  protected readonly time = linkedSignal(() => {
    this.isLab(); // another kind of visit starts afresh
    return this.wish && clinicDay(this.wish) === this.day() ? this.wish : undefined;
  });

  private readonly details = load(
    () => this.vet()?.vetId,
    (vetId) => (vetId ? this.vetService.getDetails(vetId) : of(undefined)),
  );
  /** Until the vet's hours are known, every day may be one. */
  protected readonly worksOn = computed(() => {
    const details = this.details.value();
    const hours = details?.vetId === this.vet()?.vetId ? details?.availability : undefined;
    return (day: string) =>
      hours?.some(({ dayOfWeek }) => dayOfWeek.startsWith(formatWeekday(day).slice(0, 3))) ?? true;
  });
  /** Neither a day off nor one before the first free time. */
  protected readonly canChoose = computed(() => {
    const [works, next] = [this.worksOn(), this.vet()?.nextAvailableAt];
    if (this.isLab()) return () => true;
    return (day: string) => !!next && clinicDay(next) <= day && works(day);
  });
  protected readonly slots = load(
    () => ({ vetId: this.isLab() ? undefined : this.vet()?.vetId, day: this.day() }),
    ({ vetId, day }) =>
      vetId && day ? this.appointments.getAvailableSlots(vetId, day) : of(undefined),
  );
  /** What can be booked on that day and hasn't passed. */
  protected readonly times = computed(() => {
    const day = this.day();
    const times = this.isLab()
      ? LAB_TIMES.map((time) => (day ? clinicInstant(day, time) : ''))
      : (this.slots.value() ?? []).filter((s) => s.isAvailable).map((s) => s.startTime);
    return times.filter((time) => Date.parse(time) > this.now().getTime());
  });
  protected readonly at = computed(() => {
    const time = Date.parse(this.time() ?? '');
    return this.times().find((t) => Date.parse(t) === time);
  });

  // ── The rest ──────────────────────────────────────────────
  protected readonly place = signal<AppointmentType>('Clinic');
  protected readonly reason = new FormControl('', { nonNullable: true });
  protected readonly labNotes = new FormControl('', { nonNullable: true });

  // ── The bill ──────────────────────────────────────────────
  protected readonly heading = computed(() => {
    const name = this.pet()?.name;
    const what = this.isLab() ? 'tests' : 'visit';
    return name ? `${name}'s ${what}` : `The ${what}`;
  });
  protected readonly owner = load(
    () => this.auth.currentUser()?.petOwnerId ?? this.pet()?.petOwnerId,
    (ownerId) => (ownerId ? this.ownerService.getById(ownerId) : of(undefined)),
  );
  protected readonly bill = computed(() =>
    this.isLab()
      ? this.chosenTests().map((test) => ({ name: unbroken(test.labTestName), amount: test.price }))
      : [],
  );
  protected readonly price = computed(() => {
    if (this.isLab()) return this.bill().reduce((sum, line) => sum + line.amount, 0);
    const [vet, details] = [this.vet(), this.details.value()];
    // The details are the ones loaded again when the fee has changed.
    return (details?.vetId === vet?.vetId ? details?.fee : undefined) ?? vet?.fee ?? 0;
  });
  /** The next question without an answer. */
  protected readonly missing = computed(() => {
    if (!this.pet()) return 'Choose a pet';
    if (this.isLab()) {
      if (!this.lab()) return 'Choose a lab';
      if (!this.chosenTests().length) return 'Choose at least one test';
    } else if (!this.vet()) return 'Choose a vet';
    return this.at() ? '' : 'Choose a time';
  });
  protected readonly saving = signal(false);

  /** Whom and what the bill is for. */
  private readonly subject = computed(() =>
    this.isLab()
      ? `lab ${this.labId()}: ${this.chosenTests().map((test) => test.labTestId)}`
      : `vet ${this.vetId()}`,
  );
  /** What the API just turned down, because someone else has that time or because the price has changed. */
  private readonly refused = signal<{ time?: string; subject: string; price: number } | undefined>(
    undefined,
  );
  protected readonly newPrice = computed(() => {
    const refused = this.refused();
    if (!refused || refused.subject !== this.subject() || refused.price === this.price()) return '';
    return `The price has changed from ${formatMoney(refused.price)} to ${formatMoney(this.price())}. Nothing has been paid.`;
  });
  protected readonly trouble = computed(() => {
    const { time, subject } = this.refused() ?? {};
    if (!time || time !== this.time() || subject !== this.subject() || this.newPrice()) return '';
    if (this.slots.loading() || this.details.loading() || this.tests.loading()) return '';
    return this.at()
      ? "That didn't go through. Try once more."
      : `${formatTime(time)} has just been taken. Choose another time.`;
  });
  private readonly troubleLine = viewChild<ElementRef<HTMLElement>>('troubleLine');
  private readonly priceLine = viewChild<ElementRef<HTMLElement>>('priceLine');

  protected readonly unbroken = unbroken;
  protected readonly address = address;
  protected readonly inPeoplesTime = inPeoplesTime;

  constructor() {
    pageTitle(() => (this.isLab() ? 'Book tests' : 'Book a visit'));
    // The button is far from the times and the bill on a phone.
    effect(() => this.troubleLine()?.nativeElement.focus());
    effect(() => this.priceLine()?.nativeElement.focus());

    const petId = this.petId();
    if (this.isAdmin && petId) {
      const pet = load(() => this.petService.getById(petId));
      effect(() => {
        const found = pet.value();
        if (found) this.petField.setValue(petOption(found));
      });
    }
  }

  /** "on Fri 1 Jan", "today" */
  protected on(day: string): string {
    const name = formatDay(day, this.now());
    return name.startsWith('To') ? name.toLowerCase() : `on ${name}`;
  }

  /** Whoever points at a row has decided, and the others make room for the times. The arrow keys only pass by. */
  protected pointed = false;
  protected pick(row: HTMLElement): void {
    if (!this.pointed) return;
    this.pointed = false;
    const before = row.getBoundingClientRect().top;
    this.comparing.set(false);
    this.afterRender(() => {
      const moved = row.getBoundingClientRect().top - before;
      if (moved) scrollBy(0, moved); // stays under the finger, as far as the page allows
    });
  }
  protected compare(section: HTMLElement): void {
    this.comparing.set(true);
    // The button that was pressed is gone; the keyboard goes on from what stands there now.
    this.afterRender(() =>
      section.querySelector<HTMLElement>('select, input:checked')?.focus({ preventScroll: true }),
    );
  }

  /** To a time that is known to be free. */
  protected goTo(at: string): void {
    this.day.set(clinicDay(at));
    this.time.set(at);
  }

  protected toggle(testId: number): void {
    this.testIds.update((ids) => {
      const next = new Set(ids);
      if (!next.delete(testId)) next.add(testId);
      return next;
    });
  }

  protected book(): void {
    const request = this.request();
    if (!request || this.missing() || this.saving()) return;
    this.saving.set(true);
    this.refused.set(undefined);
    request.subscribe({
      next: ({ link, paid = this.price() }) => {
        this.notify.success(
          this.isLab() ? 'Tests booked' : 'Visit booked',
          `${formatMoney(paid)} was paid from the wallet.`,
        );
        // Back leads to where they came from, not to an empty form.
        void this.router.navigate(link, { replaceUrl: true });
      },
      error: ({ status }: HttpErrorResponse) => {
        this.saving.set(false);
        if (status !== 400 && status !== 409) return;
        if (status === 409) {
          this.refused.set({ time: this.time(), subject: this.subject(), price: this.price() });
          this.details.reload();
          this.tests.reload();
        }
        this.slots.reload();
        this.owner.reload();
      },
    });
  }

  /** Books what was chosen; answers with the address of the visit's page and what it cost. */
  private request(): Observable<{ link: (string | number)[]; paid?: number }> | undefined {
    const [pet, vet, lab, at] = [this.pet(), this.vet(), this.lab(), this.at()];
    if (!pet || !at) return undefined;
    const visit = {
      petId: pet.petId,
      petOwnerId: pet.petOwnerId,
      appointmentDateTime: at,
      expectedTotal: roundMoney(this.price()),
    };
    if (this.isLab()) {
      return (
        lab &&
        this.appointments
          .createLabAppointment({
            ...visit,
            labId: lab.labId,
            notes: this.labNotes.value.trim() || undefined,
            testIds: this.chosenTests().map((test) => test.labTestId),
          })
          .pipe(
            map(({ labAppointmentId, payment }) => ({
              link: ['/appointments', 'lab', labAppointmentId],
              paid: payment?.amount,
            })),
          )
      );
    }
    return (
      vet &&
      this.appointments
        .createVetAppointment({
          ...visit,
          vetId: vet.vetId,
          appointmentType: this.place(),
          reason: this.reason.value.trim() || undefined,
        })
        .pipe(
          map(({ vetAppointmentId, payment }) => ({
            link: ['/appointments', vetAppointmentId],
            paid: payment?.amount,
          })),
        )
    );
  }

  private givenId(name: string): number | null {
    return Number(this.given.get(name)) || null;
  }
  private givenTime(): string | undefined {
    const at = Date.parse(this.given.get('at') ?? '');
    const now = this.now();
    const last = addDays(clinicDay(now), this.isLab() ? LAB_DAYS_AHEAD : VET_DAYS_AHEAD);
    if (!(at > now.getTime()) || clinicDay(new Date(at)) > last) return undefined;
    return new Date(at).toISOString();
  }
  /** Today, until it is too late for today. */
  private firstLabDay(): string {
    const now = untracked(this.now);
    const today = clinicDay(now);
    const last = clinicInstant(today, LAB_TIMES[LAB_TIMES.length - 1]);
    return Date.parse(last) > now.getTime() ? today : addDays(today, 1);
  }
  private afterRender(task: () => void): void {
    afterNextRender(task, { injector: this.injector });
  }
}
