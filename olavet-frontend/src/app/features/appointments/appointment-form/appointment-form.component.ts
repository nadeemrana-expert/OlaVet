import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Observable, catchError, map, of, startWith, switchMap, tap } from 'rxjs';
import {
  AppointmentType,
  CreateLabAppointmentRequest,
  CreateVetAppointmentRequest,
  Lab,
  LabTestOption,
  Pet,
  TimeSlot,
  Vet,
} from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { LabService } from '../../../core/services/lab.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { PetService } from '../../../core/services/pet.service';
import { VetService } from '../../../core/services/vet.service';

type Kind = 'vet' | 'lab';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** Vets can be booked up to 90 days ahead; labs up to a year (the API's limits). */
const VET_DAYS_AHEAD = 90;
const MAX_TESTS = 20;

/** yyyy-MM-dd in the browser's time zone, as a date input uses. */
function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** yyyy-MM-ddTHH:mm in the browser's time zone, as a datetime-local input uses. */
function localDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function addDays(d: Date, days: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** A datetime-local value that is in the future and at most a year ahead. */
function futureWithinAYear(control: AbstractControl<string>): ValidationErrors | null {
  if (!control.value) return null;
  const when = new Date(control.value).getTime();
  const now = Date.now();
  if (Number.isNaN(when) || when <= now) return { past: true };
  return when > addDays(new Date(now), 365).getTime() ? { tooFar: true } : null;
}

const id = (value: string | null): number | null => {
  const n = Number(value);
  return value && Number.isInteger(n) && n > 0 ? n : null;
};

/**
 * Books a vet visit (pick a pet, a vet, a day, then one of the vet's free slots) or lab tests (a pet, a lab,
 * its tests at the lab's prices, and a time). The price is paid from the owner's wallet at booking.
 * Query parameters prefill it: kind=vet|lab, petId, vetId, labId.
 */
@Component({
  selector: 'app-appointment-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink, MoneyPipe, DatePipe, IconComponent],
  templateUrl: './appointment-form.component.html',
  styleUrl: './appointment-form.component.scss',
})
export class AppointmentFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly appointments = inject(AppointmentService);
  private readonly petService = inject(PetService);
  private readonly vetService = inject(VetService);
  private readonly labService = inject(LabService);
  private readonly ownerService = inject(PetOwnerService);

  protected readonly maxTests = MAX_TESTS;
  protected readonly today = localDate(new Date());
  protected readonly lastVetDay = localDate(addDays(new Date(), VET_DAYS_AHEAD));
  protected readonly labMin = localDateTime(new Date());
  protected readonly labMax = localDateTime(addDays(new Date(), 365));

  protected readonly kind = signal<Kind>('vet');
  protected readonly saving = signal(false);

  // ── The choices ───────────────────────────────────────────
  protected readonly petId = this.fb.control<number | null>(null, Validators.required);
  protected readonly vetForm = this.fb.group({
    vetId: this.fb.control<number | null>(null, Validators.required),
    date: this.fb.control('', Validators.required),
    appointmentType: this.fb.control<AppointmentType>('Clinic'),
    reason: this.fb.control('', Validators.maxLength(500)),
    notes: this.fb.control('', Validators.maxLength(1000)),
  });
  protected readonly labForm = this.fb.group({
    labId: this.fb.control<number | null>(null, Validators.required),
    dateTime: this.fb.control('', [Validators.required, futureWithinAYear]),
    notes: this.fb.control('', Validators.maxLength(1000)),
  });
  /** One form for the template; each kind's part is checked on its own (see canSubmit). */
  protected readonly form = this.fb.group({
    petId: this.petId,
    vet: this.vetForm,
    lab: this.labForm,
  });
  protected readonly selectedSlot = signal<TimeSlot | null>(null);
  protected readonly selectedTests = signal<ReadonlySet<number>>(new Set());

  // ── What the API gave us ──────────────────────────────────
  protected readonly pets = signal<Pet[]>([]);
  protected readonly vets = signal<Vet[]>([]);
  protected readonly labs = signal<Lab[]>([]);
  /** Null until a vet and a day are chosen. */
  protected readonly slots = signal<TimeSlot[] | null>(null);
  protected readonly slotsLoading = signal(false);
  protected readonly tests = signal<LabTestOption[]>([]);
  protected readonly testsLoading = signal(false);
  /** The signed-in owner's balance; null for staff booking on an owner's behalf. */
  protected readonly wallet = signal<number | null>(null);

  // ── Form state as signals, so the template and computed values follow it ──
  private readonly petIdValue = toSignal(this.petId.valueChanges, { initialValue: null });
  private readonly vetIdValue = toSignal(this.vetForm.controls.vetId.valueChanges, {
    initialValue: null,
  });
  private readonly dateValue = toSignal(this.vetForm.controls.date.valueChanges, {
    initialValue: '',
  });
  private readonly labIdValue = toSignal(this.labForm.controls.labId.valueChanges, {
    initialValue: null,
  });
  private readonly petValid = this.validity(this.petId);
  private readonly vetFormValid = this.validity(this.vetForm);
  private readonly labFormValid = this.validity(this.labForm);

  protected readonly pet = computed(() => this.pets().find((p) => p.petId === this.petIdValue()));
  protected readonly vet = computed(() => this.vets().find((v) => v.vetId === this.vetIdValue()));
  protected readonly lab = computed(() => this.labs().find((l) => l.labId === this.labIdValue()));
  protected readonly testsTotal = computed(() =>
    this.tests()
      .filter((t) => this.selectedTests().has(t.labTestId))
      .reduce((sum, t) => sum + t.price, 0),
  );
  /** What will be taken from the wallet, once there is something to pay for. */
  protected readonly price = computed(() =>
    this.kind() === 'vet'
      ? (this.vet()?.fee ?? null)
      : this.selectedTests().size
        ? this.testsTotal()
        : null,
  );
  protected readonly short = computed(() => {
    const wallet = this.wallet();
    const price = this.price();
    return wallet !== null && price !== null && wallet < price;
  });
  // A known shortfall blocks booking: the API would refuse it anyway (it checks the balance itself).
  protected readonly canSubmit = computed(
    () =>
      !this.saving() &&
      !this.short() &&
      this.petValid() &&
      !!this.pet() &&
      (this.kind() === 'vet'
        ? this.vetFormValid() && !!this.selectedSlot()
        : this.labFormValid() &&
          this.selectedTests().size > 0 &&
          this.selectedTests().size <= MAX_TESTS),
  );

  constructor() {
    this.prefill();
    this.load(this.petService.getAll(1, 100), (page) => this.pets.set(page.items));
    this.load(this.vetService.getAll({ pageSize: 100 }), (page) => this.vets.set(page.items));
    this.load(this.labService.getAll(1, 100), (page) => this.labs.set(page.items));

    const ownerId = this.auth.currentUser()?.petOwnerId;
    if (ownerId) {
      this.load(this.ownerService.getById(ownerId), (owner) =>
        this.wallet.set(owner.wallet ?? null),
      );
    }

    // The vet's free slots for the chosen day. A new vet or day drops the chosen slot, and switchMap drops
    // the answer for the previous choice if it arrives late.
    toObservable(computed(() => ({ vetId: this.vetIdValue(), date: this.dateValue() })))
      .pipe(
        tap(() => {
          this.selectedSlot.set(null);
          this.slots.set(null);
        }),
        switchMap(({ vetId, date }) => {
          if (!vetId || !date) return of(null);
          this.slotsLoading.set(true);
          return this.appointments
            .getAvailableSlots(vetId, date)
            .pipe(catchError(() => of<TimeSlot[]>([])));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((slots) => {
        this.slots.set(slots);
        this.slotsLoading.set(false);
      });

    // The chosen lab's tests at its prices; a different lab starts the ticks afresh.
    toObservable(this.labIdValue)
      .pipe(
        tap(() => {
          this.selectedTests.set(new Set());
          this.tests.set([]);
        }),
        switchMap((labId) => {
          if (!labId) return of<LabTestOption[]>([]);
          this.testsLoading.set(true);
          return this.labService.getTests(labId).pipe(catchError(() => of<LabTestOption[]>([])));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((tests) => {
        this.tests.set(tests);
        this.testsLoading.set(false);
      });
  }

  protected setKind(kind: Kind): void {
    this.kind.set(kind);
  }

  protected chooseSlot(slot: TimeSlot): void {
    if (slot.isAvailable) this.selectedSlot.set(slot);
  }

  protected toggleTest(testId: number, event: Event): void {
    const ticked = (event.target as HTMLInputElement).checked;
    this.selectedTests.update((current) => {
      const next = new Set(current);
      if (ticked) next.add(testId);
      else next.delete(testId);
      return next;
    });
  }

  protected submit(): void {
    const pet = this.pet();
    if (!this.canSubmit() || !pet) return;
    this.saving.set(true);

    const vet = this.vet();
    const slot = this.selectedSlot();
    const lab = this.lab();
    if (this.kind() === 'vet' && vet && slot) {
      const v = this.vetForm.getRawValue();
      const request: CreateVetAppointmentRequest = {
        petId: pet.petId,
        petOwnerId: pet.petOwnerId,
        vetId: vet.vetId,
        appointmentType: v.appointmentType,
        appointmentDateTime: slot.startTime,
        reason: v.reason.trim() || undefined,
        notes: v.notes.trim() || undefined,
      };
      this.appointments.createVetAppointment(request).subscribe({
        next: (created) => this.done(['/appointments', created.vetAppointmentId]),
        error: () => this.saving.set(false),
      });
    } else if (this.kind() === 'lab' && lab) {
      const l = this.labForm.getRawValue();
      const request: CreateLabAppointmentRequest = {
        petId: pet.petId,
        petOwnerId: pet.petOwnerId,
        labId: lab.labId,
        appointmentDateTime: new Date(l.dateTime).toISOString(),
        notes: l.notes.trim() || undefined,
        testIds: [...this.selectedTests()],
      };
      this.appointments.createLabAppointment(request).subscribe({
        next: (created) => this.done(['/appointments', 'lab', created.labAppointmentId]),
        error: () => this.saving.set(false),
      });
    } else {
      this.saving.set(false);
    }
  }

  private done(commands: (string | number)[]): void {
    this.saving.set(false);
    this.notify.success('Appointment booked', 'The fee was paid from the wallet.');
    this.router.navigate(commands);
  }

  private prefill(): void {
    const query = this.route.snapshot.queryParamMap;
    if (query.get('kind') === 'lab') this.kind.set('lab');
    const petId = id(query.get('petId'));
    const vetId = id(query.get('vetId'));
    const labId = id(query.get('labId'));
    if (petId) this.petId.setValue(petId);
    if (vetId) this.vetForm.controls.vetId.setValue(vetId);
    if (labId) this.labForm.controls.labId.setValue(labId);
  }

  /** Loads a list for a picker; a failure leaves it empty (the interceptor has shown a toast). */
  private load<T>(request: Observable<T>, set: (value: T) => void): void {
    request.subscribe({ next: set, error: () => undefined });
  }

  private validity(control: AbstractControl) {
    return toSignal(
      control.statusChanges.pipe(
        startWith(control.status),
        map(() => control.valid),
      ),
      { initialValue: control.valid },
    );
  }
}
