import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Pet } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { PetService } from '../../../core/services/pet.service';
import { StoreService } from '../../../core/services/store.service';
import {
  AppointmentItem,
  appointmentItem,
  asItems,
  isOver,
} from '../../../shared/appointment-item';
import { daysUntil } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { AppointmentRowsComponent } from '../../../shared/components/appointment-rows/appointment-rows.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { NextVisitComponent } from '../../../shared/components/next-visit/next-visit.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { StatusComponent } from '../../../shared/components/status/status.component';
import { load } from '../../../shared/load';
import { orderSummary } from '../../../shared/medicine';
import { petFacts } from '../../../shared/pet';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';

/** An owner's home: the next visit, each pet and when it is due, the medicine ordered, and the wallet. */
@Component({
  selector: 'app-owner-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AppointmentRowsComponent,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    NextVisitComponent,
    PetAvatarComponent,
    StatusComponent,
    MoneyPipe,
    WhenPipe,
  ],
  templateUrl: './owner-home.component.html',
  styleUrl: './owner-home.component.scss',
})
export class OwnerHomeComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly petService = inject(PetService);
  private readonly storeService = inject(StoreService);
  private readonly dashboard = inject(DashboardService);
  protected readonly name = inject(AuthService).currentUser()?.firstName;
  private readonly now = inject(Clock).now;

  protected readonly visits = load(() =>
    this.appointments.getOwnUpcoming().pipe(map((visits) => visits.map(appointmentItem))),
  );
  /** The page may stay open for hours. */
  private readonly ahead = computed(
    () => this.visits.value()?.filter((visit) => !isOver(visit, this.now())) ?? [],
  );
  protected readonly next = computed(() => this.ahead().at(0));
  protected readonly later = computed(() => this.ahead().slice(1, 5));

  protected readonly pets = load(() =>
    this.petService.getAll(1, 50).pipe(map((page) => page.items)),
  );
  /** Lab visits that are over but not completed: the lab still works on the results. */
  private readonly inTheLab = load(() =>
    this.appointments
      .getLabAppointments({ when: 'history', status: 'Confirmed', pageSize: 50 })
      .pipe(map((page) => asItems(page).items)),
  );
  protected readonly orders = load(() =>
    this.storeService.getOrders({ open: true, pageSize: 3 }).pipe(map((page) => page.items)),
  );
  protected readonly stats = load(() => this.dashboard.getStats());
  protected readonly summary = orderSummary;
  protected readonly facts = petFacts;

  /** The latest tests of this pet whose results its owner is waiting for. */
  protected waitingFor(pet: Pet): AppointmentItem | undefined {
    return this.inTheLab.value()?.find((visit) => visit.petId === pet.petId);
  }

  /** Nothing booked, and not seen for a year: time for a check-up. */
  protected isDue(pet: Pet): boolean {
    return !pet.nextVisitAt && !!pet.lastVisitAt && daysUntil(pet.lastVisitAt) < -365;
  }
}
