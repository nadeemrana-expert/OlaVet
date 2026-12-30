import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { pageTitle } from '../../../core/page-title.strategy';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { PetService } from '../../../core/services/pet.service';
import { AppointmentItem, appointmentItem, isOpen, isOver } from '../../../shared/appointment-item';
import { Clock } from '../../../shared/clock';
import { AppointmentRowsComponent } from '../../../shared/components/appointment-rows/appointment-rows.component';
import { VisitStepComponent } from '../../../shared/components/appointment-rows/visit-step.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { PetAvatarComponent } from '../../../shared/components/pet-avatar/pet-avatar.component';
import { WalletRowsComponent } from '../../../shared/components/wallet-rows/wallet-rows.component';
import { load } from '../../../shared/load';
import { patientFacts } from '../../../shared/pet';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { ownersTitle } from '../owners-title';
import { OwnerWalletComponent } from '../owner-wallet/owner-wallet.component';

/** How many past visits stand on the page before someone asks for the rest. */
const LATEST = 5;

/** An owner on the phone or at the desk: how to reach them, their pets and visits, and for an admin their wallet. */
@Component({
  selector: 'app-pet-owner-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AppointmentRowsComponent,
    IconComponent,
    LoadStateComponent,
    OwnerWalletComponent,
    PaginationComponent,
    PetAvatarComponent,
    VisitStepComponent,
    WalletRowsComponent,
    WhenPipe,
  ],
  templateUrl: './pet-owner-detail.component.html',
  styleUrl: './pet-owner-detail.component.scss',
})
export class PetOwnerDetailComponent {
  private readonly owners = inject(PetOwnerService);
  private readonly petService = inject(PetService);
  private readonly appointments = inject(AppointmentService);
  private readonly auth = inject(AuthService);
  private readonly now = inject(Clock).now;
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly listTitle = ownersTitle();
  protected readonly canEdit = this.auth.hasPermission(Permissions.PetOwnersUpdate);
  protected readonly canAddPets = this.auth.hasPermission(Permissions.PetsCreate);
  protected readonly canBook = this.auth.hasPermission(Permissions.AppointmentsCreate);

  protected readonly owner = load(() => this.owners.getById(this.id));

  protected readonly pets = load(() => this.petService.getByOwner(this.id));
  protected readonly facts = patientFacts;

  protected readonly visits = load(() =>
    forkJoin([
      this.appointments.getVetAppointmentsByOwner(this.id),
      this.appointments.getLabAppointmentsByOwner(this.id),
    ]).pipe(
      map((kinds) =>
        kinds
          .flat()
          .map(appointmentItem)
          .sort((a, b) => b.at.localeCompare(a.at)),
      ),
    ),
  );
  protected readonly coming = computed(() =>
    this.visits
      .value()
      ?.filter((visit) => this.isComing(visit))
      .reverse(),
  );
  private readonly over = computed(
    () => this.visits.value()?.filter((visit) => !this.isComing(visit)) ?? [],
  );
  protected readonly showAll = signal(false);
  protected readonly past = computed(() =>
    this.showAll() ? this.over() : this.over().slice(0, LATEST),
  );
  protected readonly hidden = computed(() => this.over().length - this.past().length);

  protected readonly page = signal(1);
  /** For the owner and admins only: a vet isn't told that there is a wallet at all. */
  protected readonly movements = this.auth.hasRole(RoleNames.Admin)
    ? load(
        () => this.page(),
        (page) => this.owners.getWalletTransactions(this.id, page, 10),
      )
    : undefined;

  constructor() {
    pageTitle(() => this.owner.value()?.ownerName);
  }

  protected toppedUp(): void {
    this.page.set(1);
    this.movements?.reload();
  }

  private isComing(visit: AppointmentItem): boolean {
    return isOpen(visit) && !isOver(visit, this.now());
  }
}
