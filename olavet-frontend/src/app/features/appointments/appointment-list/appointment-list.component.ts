import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { AppointmentQuery, AppointmentStatus, PagedResult } from '../../../core/models';
import { appointmentItem, asItems } from '../../../shared/appointment-item';
import { AppointmentRowsComponent } from '../../../shared/components/appointment-rows/appointment-rows.component';
import { VisitStepComponent } from '../../../shared/components/appointment-rows/visit-step.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { statusLabel } from '../../../shared/components/status/status.component';
import { load } from '../../../shared/load';
import { urlFilters } from '../../../shared/url-filters';

/** Vet and lab visits: what is coming up, day by day, and what has been. */
@Component({
  selector: 'app-appointment-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AppointmentRowsComponent,
    EmptyStateComponent,
    IconComponent,
    LoadingSpinnerComponent,
    PaginationComponent,
    SearchBoxComponent,
    VisitStepComponent,
  ],
  templateUrl: './appointment-list.component.html',
})
export class AppointmentListComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly auth = inject(AuthService);

  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isVet = this.auth.hasRole(RoleNames.Vet);
  /** Lab technicians have only lab visits. Vets also see their patients' lab tests. */
  protected readonly bothKinds = !this.auth.hasRole(RoleNames.LabTechnician);
  /** What is coming up for an owner's pets is one short list, whoever sees them. */
  protected readonly together = computed(() => this.isOwner && this.when() === 'upcoming');
  protected readonly canBook = this.auth.hasPermission(Permissions.AppointmentsCreate);

  /** `vetId`, from Staff accounts: one vet's visits, e.g. to cancel them once the vet has left. */
  protected readonly filters = urlFilters({
    kind: this.bothKinds ? 'vet' : 'lab',
    when: 'upcoming',
    status: '',
    search: '',
    vetId: 0,
    page: 1,
  });
  protected readonly kind = computed((): 'vet' | 'lab' =>
    this.filters.value().kind === 'lab' ? 'lab' : 'vet',
  );
  protected readonly when = computed((): 'upcoming' | 'history' =>
    this.filters.value().when === 'history' ? 'history' : 'upcoming',
  );
  protected readonly filtered = computed(
    () => !!this.filters.value().status || !!this.filters.value().search,
  );
  /** For staff. An owner's list is short enough to read. */
  protected readonly statuses = computed(() => {
    const options = (...statuses: AppointmentStatus[]) =>
      statuses.map((value) => ({ value, label: statusLabel(value) }));
    return this.when() === 'upcoming'
      ? options('Pending', 'Confirmed')
      : [
          ...options('Completed', 'Cancelled', 'Rejected', 'NoShow'),
          { value: 'Confirmed', label: 'Not closed' },
          { value: 'Pending', label: 'Never answered' },
        ];
  });

  /** The names a search looks through, without the reader's own. */
  protected readonly searchIn = computed(() => {
    if (this.kind() === 'vet') return this.isVet ? 'pet or owner' : 'pet, owner or vet';
    return this.bothKinds ? 'pet, owner or lab' : 'pet or owner';
  });

  protected readonly list = load(
    () => ({ ...this.filters.value(), kind: this.kind(), when: this.when() }),
    ({ kind, when, vetId, status, ...query }) => {
      if (this.together()) {
        return this.appointments
          .getOwnUpcoming()
          .pipe(map((visits) => onOnePage(visits.map(appointmentItem))));
      }
      const wanted: AppointmentQuery = {
        ...query,
        when: when === 'upcoming' ? 'fromToday' : when, // staff see the whole day, what is done included
        status: (status || undefined) as AppointmentStatus,
        pageSize: 20,
      };
      return kind === 'lab'
        ? this.appointments.getLabAppointments(wanted).pipe(map(asItems))
        : this.appointments
            .getVetAppointments({ ...wanted, vetId: vetId || undefined })
            .pipe(map(asItems));
    },
  );
  /** Their name, once a visit is loaded. */
  protected readonly filteredVet = computed(
    () => this.list.value()?.items[0]?.provider ?? 'this vet',
  );
}

const onOnePage = <T>(items: T[]): PagedResult<T> => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: items.length,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});
