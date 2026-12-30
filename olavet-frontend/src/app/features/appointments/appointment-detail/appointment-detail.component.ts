import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, map, of } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { LabAppointment, MedicalRecord, VetAppointment } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { MedicalRecordService } from '../../../core/services/medical-record.service';
import { appointmentItem, isOver } from '../../../shared/appointment-item';
import { clinicDay } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { VisitStatusComponent } from '../../../shared/components/appointment-rows/visit-status.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PatientSummaryComponent } from '../../../shared/components/patient-summary/patient-summary.component';
import { PaymentComponent } from '../../../shared/components/payment/payment.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { ReviewComponent } from '../../../shared/components/review/review.component';
import { load } from '../../../shared/load';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { LabResultComponent } from './lab-result.component';
import { VisitActionsComponent } from './visit-actions.component';
import { VisitFactsComponent } from './visit-facts.component';

type Visit = VetAppointment | LabAppointment;

/** One visit, to a vet or to a lab: when and where, what to do about it, and what came of it. */
@Component({
  selector: 'app-appointment-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    IconComponent,
    LabResultComponent,
    LoadStateComponent,
    MoneyPipe,
    PatientSummaryComponent,
    PaymentComponent,
    PetAvatarComponent,
    ReviewComponent,
    VisitActionsComponent,
    VisitFactsComponent,
    VisitStatusComponent,
    WhenPipe,
  ],
  templateUrl: './appointment-detail.component.html',
  styleUrl: './appointment-detail.component.scss',
})
export class AppointmentDetailComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly records = inject(MedicalRecordService);
  private readonly route = inject(ActivatedRoute);
  private readonly auth = inject(AuthService);
  private readonly now = inject(Clock).now;
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isVet = this.auth.hasRole(RoleNames.Vet);

  /** Lab visits have addresses of their own: /appointments/lab/7. */
  private readonly atLab = this.route.snapshot.url.at(-2)?.path === 'lab';
  private readonly id = toSignal(this.route.paramMap.pipe(map((p) => Number(p.get('id')))), {
    requireSync: true,
  });
  protected readonly loaded = load(this.id, (id): Observable<Visit> =>
    this.atLab ? this.appointments.getLabAppointment(id) : this.appointments.getVetAppointment(id),
  );
  /** As it was loaded, or as the API answered to a change since. */
  protected readonly latest = linkedSignal(() => this.loaded.value());

  protected readonly visit = computed(() => {
    const data = this.latest();
    if (!data) return undefined;
    // The API adds to the notes why a visit was called off, on a line of its own: "Declined: The vet is away".
    const [notes, why] = (data.notes ?? '').split(/^(?:Declined|Cancelled|No-show): /m);
    return {
      ...appointmentItem(data),
      data,
      title: `${this.atLab ? 'Lab tests' : 'Vet visit'} for ${data.petName}`,
      reason: 'reason' in data ? data.reason : null,
      notes: notes.trim(),
      why,
      price: 'fee' in data ? data.fee : data.totalFee,
      tests: 'tests' in data ? data.tests : [],
      /** For the page to book the same again. */
      again: {
        petId: data.petId,
        ...('vetId' in data ? { vetId: data.vetId } : { kind: 'lab', labId: data.labId }),
      },
      calledOff: ['Cancelled', 'Rejected', 'NoShow'].includes(data.status),
      ahead: ['Pending', 'Confirmed'].includes(data.status) && !hasPassed(data, this.now()),
      neverAnswered: data.status === 'Pending' && isOver(appointmentItem(data), this.now()),
      began: hasBegun(data, this.now()),
    };
  });

  /** What the vet wrote down that day. Vets have the patient's last record beside the visit anyway. */
  protected readonly written = load(
    () => this.loaded.value(),
    (visit): Observable<MedicalRecord[]> =>
      visit && 'vetId' in visit && !this.isVet && hasBegun(visit, this.now())
        ? this.records.getByPet(visit.petId).pipe(map((records) => records.filter(isOf(visit))))
        : of([]),
  );

  constructor() {
    pageTitle(() => this.visit()?.title);
  }
}

const hasPassed = ({ appointmentDateTime }: Visit, now: Date): boolean =>
  Date.parse(appointmentDateTime) <= +now;

/** Its time has come, and it wasn't called off. */
const hasBegun = (visit: Visit, now: Date): boolean =>
  ['Confirmed', 'Completed'].includes(visit.status) && hasPassed(visit, now);

const isOf = (visit: VetAppointment) => (record: MedicalRecord) =>
  record.vetId === visit.vetId &&
  clinicDay(record.recordDate) === clinicDay(visit.appointmentDateTime);
