import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Observable, catchError, of, switchMap, tap } from 'rxjs';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { LabAppointmentSummary, PagedResult, VetAppointment } from '../../../core/models';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { StatusBadgePipe } from '../../../shared/pipes/status-badge.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';

type AppointmentRow = VetAppointment | LabAppointmentSummary;

@Component({
  selector: 'app-appointment-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DatePipe,
    RouterLink,
    PaginationComponent,
    LoadingSpinnerComponent,
    EmptyStateComponent,
    StatusBadgePipe,
    IconComponent,
  ],
  templateUrl: './appointment-list.component.html',
  styleUrl: './appointment-list.component.scss',
})
export class AppointmentListComponent {
  private readonly appointmentService = inject(AppointmentService);
  private readonly auth = inject(AuthService);

  protected readonly pageSize = 10;
  /** ?vetId= (from Staff Accounts): that vet's upcoming visits only, e.g. to cancel them once the vet has left. */
  readonly vetId = input(undefined, {
    transform: (value: unknown) => numberAttribute(value, 0) || undefined,
  });
  /** Their name, once a visit is loaded. */
  protected readonly filteredVet = computed(() => {
    const first = this.result()?.items[0];
    return first && 'vetName' in first ? first.vetName : 'this vet';
  });
  // The API lists vet appointments to admins, owners and vets (a lab technician gets 403), and lab
  // appointments to admins, owners, the lab's technicians and vets (their patients' tests).
  protected readonly showVetTab = computed(() =>
    [RoleNames.Admin, RoleNames.PetOwner, RoleNames.Vet].some((r) => this.auth.hasRole(r)),
  );
  protected readonly showLabTab = computed(() =>
    [RoleNames.Admin, RoleNames.PetOwner, RoleNames.LabTechnician, RoleNames.Vet].some((r) =>
      this.auth.hasRole(r),
    ),
  );
  protected readonly isOwner = computed(() => this.auth.hasRole(RoleNames.PetOwner));
  protected readonly isVet = computed(() => this.auth.hasRole(RoleNames.Vet));
  protected readonly subtitle = computed(() => {
    if (this.vetId()) return "One vet's upcoming visits";
    if (this.isOwner()) return "Your pets' vet visits and lab tests";
    if (this.isVet()) return "Your visits, and your patients' lab tests";
    return this.auth.hasRole(RoleNames.LabTechnician)
      ? 'Tests booked at your lab'
      : 'Every vet and lab appointment';
  });
  /** Staff see their own appointments, where the vet or lab would be the same on every row. */
  protected readonly showProvider = computed(
    () =>
      !this.auth.hasRole(RoleNames.LabTechnician) && !(this.isVet() && this.activeTab() === 'vet'),
  );
  protected readonly activeTab = signal<'vet' | 'lab'>(this.showVetTab() ? 'vet' : 'lab');
  protected readonly currentPage = signal(1);

  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<AppointmentRow> | null>(null);
  protected readonly canBook = computed(() =>
    this.auth.hasPermission(Permissions.AppointmentsCreate),
  );

  constructor() {
    // Reloads when the tab or page changes; switchMap drops a response to an older query.
    toObservable(
      computed(() => ({ tab: this.activeTab(), page: this.currentPage(), vetId: this.vetId() })),
    )
      .pipe(
        tap(() => this.loading.set(true)),
        switchMap(({ tab, page, vetId }) => this.fetch(tab, page, vetId)),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.result.set(result);
        this.loading.set(false);
      });
  }

  /** Detail route: vet appointments at /appointments/:id, lab ones at /appointments/lab/:id. */
  protected link(appt: AppointmentRow): (string | number)[] {
    return 'vetAppointmentId' in appt ? [appt.vetAppointmentId] : ['lab', appt.labAppointmentId];
  }

  protected provider(appt: AppointmentRow): string {
    return 'vetName' in appt ? appt.vetName : appt.labName;
  }

  protected switchTab(tab: 'vet' | 'lab'): void {
    this.activeTab.set(tab);
    this.currentPage.set(1);
  }

  private fetch(
    tab: 'vet' | 'lab',
    page: number,
    vetId: number | undefined,
  ): Observable<PagedResult<AppointmentRow> | null> {
    const request: Observable<PagedResult<AppointmentRow>> =
      tab === 'vet'
        ? this.appointmentService.getVetAppointments(
            page,
            this.pageSize,
            vetId ? { vetId, upcoming: true } : {},
          )
        : this.appointmentService.getLabAppointments(page, this.pageSize);
    // The error interceptor has shown a toast; fall back to the empty state.
    return request.pipe(catchError(() => of(null)));
  }
}
