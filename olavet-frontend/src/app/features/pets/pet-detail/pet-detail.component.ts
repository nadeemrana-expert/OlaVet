import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { pageTitle } from '../../../core/page-title.strategy';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { MedicalRecordService } from '../../../core/services/medical-record.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PetService } from '../../../core/services/pet.service';
import { appointmentItem, isOpen, isOver } from '../../../shared/appointment-item';
import { daysUntil, formatDate, formatDay } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { AppointmentRowsComponent } from '../../../shared/components/appointment-rows/appointment-rows.component';
import { VisitStepComponent } from '../../../shared/components/appointment-rows/visit-step.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { NextVisitComponent } from '../../../shared/components/next-visit/next-visit.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { load } from '../../../shared/load';
import { petAge } from '../../../shared/pet';
import { RecordFormComponent } from '../../medical-records/record-form/record-form.component';
import { RecordRowsComponent } from '../../medical-records/record-rows/record-rows.component';

/** How much of its past a pet's page shows before someone asks for the rest. */
const LATEST = 5;

/** A pet: when it is seen next, what its records say, and where it has been. */
@Component({
  selector: 'app-pet-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AppointmentRowsComponent,
    ConfirmDialogComponent,
    IconComponent,
    LoadStateComponent,
    NextVisitComponent,
    PetAvatarComponent,
    RecordFormComponent,
    RecordRowsComponent,
    VisitStepComponent,
  ],
  templateUrl: './pet-detail.component.html',
  styleUrl: './pet-detail.component.scss',
})
export class PetDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly petService = inject(PetService);
  private readonly medicalRecords = inject(MedicalRecordService);
  private readonly appointments = inject(AppointmentService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly now = inject(Clock).now;

  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isVet = this.auth.hasRole(RoleNames.Vet);
  protected readonly canBook = this.auth.hasPermission(Permissions.AppointmentsCreate);
  protected readonly canEdit = this.auth.hasPermission(Permissions.PetsUpdate);
  protected readonly canRemove = this.auth.hasPermission(Permissions.PetsDelete);
  protected readonly canWrite = this.auth.hasPermission(Permissions.RecordsCreate);

  private readonly id = toSignal(this.route.paramMap.pipe(map((params) => +params.get('id')!)), {
    requireSync: true,
  });
  protected readonly pet = load(this.id, (id) => this.petService.getWithOwner(id));
  protected readonly records = load(this.id, (id) => this.medicalRecords.getByPet(id));
  /** To vets and labs alike, as far as this reader may see them: the latest first. */
  protected readonly visits = load(this.id, (petId) => {
    const all = { petId, pageSize: 100 };
    return forkJoin([
      this.appointments.getVetAppointments(all),
      this.appointments.getLabAppointments(all),
    ]).pipe(
      map(([vet, lab]) =>
        [...vet.items, ...lab.items].map(appointmentItem).sort((a, b) => b.at.localeCompare(a.at)),
      ),
    );
  });

  /** "Dog, German Shepherd", "Male", "4 years", …: what is known about it. */
  protected readonly facts = computed(() => {
    const pet = this.pet.value();
    if (!pet) return [];
    const { species, breed, gender, petWeight, color } = pet;
    const kind = [species === 'Other' && breed ? '' : species, breed].filter(Boolean).join(', ');
    return [kind, gender, petAge(pet), petWeight && `${petWeight}\u00a0kg`, color].filter(Boolean);
  });

  protected readonly ahead = computed(() =>
    (this.visits.value() ?? [])
      .filter((visit) => isOpen(visit) && !isOver(visit, this.now()))
      .reverse(),
  );
  /** A vet knows where their own visits take place, and with whom. */
  protected readonly next = computed(() => {
    const visit = this.ahead().at(0);
    const own = this.isVet && visit?.kind === 'vet';
    return visit && own ? { ...visit, provider: 'you', location: null } : visit;
  });
  protected readonly past = computed(() =>
    (this.visits.value() ?? []).filter((visit) => !this.ahead().includes(visit)),
  );
  protected readonly nothingBooked = computed(() => {
    const { name, nextVisitAt, lastVisitAt } = this.pet.value() ?? {};
    if (this.isVet && nextVisitAt) {
      return `Nothing booked with you. Another vet sees ${name} next, ${formatDay(nextVisitAt)}.`;
    }
    if (lastVisitAt && daysUntil(lastVisitAt) < -365) {
      return `Nothing booked. The last visit was on ${formatDate(lastVisitAt)}: time for a check-up.`;
    }
    return 'Nothing booked.';
  });

  protected readonly allRecords = signal(false);
  protected readonly allVisits = signal(false);
  protected readonly latestRecords = computed(() =>
    this.records.value()?.slice(0, this.allRecords() || +this.writing()! ? undefined : LATEST),
  );
  protected readonly latestVisits = computed(() =>
    this.past().slice(0, this.allVisits() ? undefined : LATEST),
  );

  /** The record someone is writing, from the address: "new", the id of one to correct, or null. */
  protected readonly writing = toSignal(
    this.route.queryParamMap.pipe(map((params) => params.get('record'))),
    { requireSync: true },
  );

  protected readonly removing = signal(false);

  /** A pet with visits ahead stays: without its page nobody could cancel them for a refund. */
  protected askToRemove(): void {
    const booked = this.ahead().length;
    if (!booked) return this.removing.set(true);
    const visits = booked === 1 ? 'a visit' : `${booked} visits`;
    this.notify.error(
      `${this.pet.value()?.name} still has ${visits} booked`,
      `Cancel ${booked === 1 ? 'it' : 'them'} first.`,
    );
  }

  constructor() {
    pageTitle(() => this.pet.value()?.name);
  }

  /** Without a jump to the top of the page, and without a step for Back. */
  protected write(record: 'new' | number | null): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { record },
      queryParamsHandling: 'merge',
      replaceUrl: true,
      scroll: 'manual',
    });
  }

  protected close(changed: boolean): void {
    this.write(null);
    if (changed) this.records.reload();
  }

  protected remove(): void {
    this.removing.set(false);
    this.petService.delete(this.id()).subscribe({
      next: () => {
        this.notify.success('Pet removed', this.pet.value()?.name);
        void this.router.navigate(['/pets']);
      },
      error: () => undefined, // the error interceptor has said why
    });
  }
}
