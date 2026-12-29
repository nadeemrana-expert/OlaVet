import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';

import { DashboardService } from '../../core/services/dashboard.service';
import { AppointmentService } from '../../core/services/appointment.service';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { RoleNames } from '../../core/constants/permissions';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import { StatusBadgePipe } from '../../shared/pipes/status-badge.pipe';
import {
  DashboardCard,
  UpNextItem,
  cardsFor,
  labItem,
  orderItem,
  soonest,
  viewFor,
  visitItem,
} from './dashboard-view';
import {
  AppointmentCounts,
  AppointmentStats,
  DashboardStats,
  PaymentStats,
  RevenueDay,
  Review,
  SpeciesDistribution,
  TopPerformers,
} from '../../core/models';
import { MoneyPipe, formatMoney } from '../../shared/pipes/money.pipe';

/** A failed panel shows as empty (the error interceptor has already shown a toast) instead of blocking the rest. */
const orElse = <T>(request: Observable<T>, fallback: T): Observable<T> =>
  request.pipe(catchError(() => of(fallback)));

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    DatePipe,
    RouterLink,
    BaseChartDirective,
    StatCardComponent,
    LoadingSpinnerComponent,
    StatusBadgePipe,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly appointments = inject(AppointmentService);
  private readonly store = inject(StoreService);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly stats = signal<DashboardStats | null>(null);
  protected readonly appointmentStats = signal<AppointmentStats | null>(null);
  protected readonly paymentStats = signal<PaymentStats | null>(null);
  protected readonly topPerformers = signal<TopPerformers | null>(null);
  protected readonly speciesDistribution = signal<SpeciesDistribution[]>([]);
  protected readonly revenueTrend = signal<RevenueDay[]>([]);
  protected readonly recentReviews = signal<Review[]>([]);

  protected readonly upNext = signal<UpNextItem[]>([]);

  private readonly role = computed(() => this.auth.roles()[0] ?? '');
  protected readonly isAdmin = computed(() => this.role() === RoleNames.Admin);
  protected readonly view = computed(() => viewFor(this.role()));
  protected readonly cards = computed((): DashboardCard[] => cardsFor(this.stats()));
  protected readonly greeting = computed(() => {
    const name = this.auth.currentUser()?.firstName;
    return name ? `Welcome, ${name}` : 'Welcome';
  });

  protected readonly revenueChartData = computed(() => this.revenueChart(this.revenueTrend()));
  protected readonly speciesChartData = computed(() =>
    this.speciesChart(this.speciesDistribution()),
  );
  protected readonly appointmentChartData = computed(() =>
    this.appointmentChart(this.appointmentStats()),
  );

  protected readonly revenueChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true } },
    scales: {
      y: { beginAtZero: true, ticks: { callback: (v) => formatMoney(Number(v)) } },
    },
  };

  protected readonly speciesChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right' },
    },
  };

  protected readonly appointmentChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: true } },
    // Counts: whole numbers only.
    scales: {
      x: { stacked: true },
      y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
    },
  };

  ngOnInit(): void {
    const isAdmin = this.isAdmin();
    const view = this.view();
    const none = of(null);
    // Each role asks only for the panels it may see; the page appears once they have all answered.
    forkJoin({
      stats: orElse(this.dashboardService.getStats(), null),
      reviews: orElse(this.dashboardService.getRecentReviews(5), [] as Review[]),
      upNext: orElse(this.loadUpNext(), [] as UpNextItem[]),
      appointments: view.appointments
        ? orElse(this.dashboardService.getAppointmentStats(), null)
        : none,
      payments: isAdmin ? orElse(this.dashboardService.getPaymentStats(), null) : none,
      top: isAdmin ? orElse(this.dashboardService.getTopPerformers(), null) : none,
      revenue: isAdmin
        ? orElse(this.dashboardService.getRevenueTrend(), [] as RevenueDay[])
        : of([]),
      species: view.species
        ? orElse(this.dashboardService.getSpeciesDistribution(), [] as SpeciesDistribution[])
        : of([]),
    }).subscribe((r) => {
      this.stats.set(r.stats);
      this.recentReviews.set(r.reviews);
      this.upNext.set(r.upNext);
      this.appointmentStats.set(r.appointments);
      this.paymentStats.set(r.payments);
      this.topPerformers.set(r.top);
      this.revenueTrend.set(r.revenue);
      this.speciesDistribution.set(r.species);
      this.loading.set(false);
    });
  }

  /** The next few things this role has to act on or turn up for. */
  private loadUpNext(): Observable<UpNextItem[]> {
    const days = 14;
    const visits = () =>
      this.appointments
        .getUpcomingVetAppointments(days)
        .pipe(map((list) => list.map((a) => visitItem(a, this.role()))));
    const labTests = () =>
      this.appointments
        .getUpcomingLabAppointments(days)
        .pipe(map((list) => list.map((a) => labItem(a, this.role()))));

    switch (this.role()) {
      case RoleNames.Vet:
        return visits().pipe(map(soonest));
      case RoleNames.LabTechnician:
        return labTests().pipe(map(soonest));
      case RoleNames.PetOwner:
        return forkJoin([visits(), labTests()]).pipe(map((lists) => soonest(lists.flat())));
      case RoleNames.StoreManager:
        return this.store
          .getPendingOrders()
          .pipe(map((orders) => soonest(orders.map((o) => orderItem(o)))));
      default:
        return of([]);
    }
  }

  private revenueChart(days: RevenueDay[]): ChartData<'line'> {
    // One entry per local day (yyyy-MM-dd), so the three series line up. Parse as a local date:
    // new Date('2026-01-05') would be midnight UTC and could show as the 4th in western time zones.
    const label = (d: string) => {
      const [y, m, day] = d.split('-').map(Number);
      return new Date(y, m - 1, day).toLocaleDateString('en', { month: 'short', day: 'numeric' });
    };
    return {
      labels: days.map((d) => label(d.date)),
      datasets: [
        {
          label: 'Vet Revenue',
          data: days.map((d) => d.vetRevenue),
          borderColor: '#667eea',
          backgroundColor: 'rgba(102, 126, 234, 0.1)',
          fill: true,
          tension: 0.35,
        },
        {
          label: 'Lab Revenue',
          data: days.map((d) => d.labRevenue),
          borderColor: '#764ba2',
          backgroundColor: 'rgba(118, 75, 162, 0.1)',
          fill: true,
          tension: 0.35,
        },
        {
          label: 'Store Revenue',
          data: days.map((d) => d.storeRevenue),
          borderColor: '#48bb78',
          backgroundColor: 'rgba(72, 187, 120, 0.1)',
          fill: true,
          tension: 0.35,
        },
      ],
    };
  }

  private speciesChart(data: SpeciesDistribution[]): ChartData<'doughnut'> {
    return {
      labels: data.map((d) => d.species),
      datasets: [
        {
          data: data.map((d) => d.count),
          backgroundColor: [
            '#667eea',
            '#764ba2',
            '#f093fb',
            '#5ee7df',
            '#fbc2eb',
            '#a8edea',
            '#fdcb6e',
            '#e17055',
          ],
        },
      ],
    };
  }

  private appointmentChart(data: AppointmentStats | null): ChartData<'bar'> {
    if (!data) return { labels: [], datasets: [] };
    // Every status, so the bars add up to the number of appointments. Scheduled = pending or confirmed.
    const bars = (c: AppointmentCounts) => [
      c.scheduled,
      c.completed,
      c.cancelled,
      c.rejected,
      c.noShow,
    ];
    const sets = [
      { label: 'Vet visits', counts: data.vetAppointments, color: '#667eea', role: RoleNames.Vet },
      {
        label: 'Lab tests',
        counts: data.labAppointments,
        color: '#48bb78',
        role: RoleNames.LabTechnician,
      },
    ];
    // Staff get their own kind of appointment only; owners and admins get both, stacked.
    const staffRoles: string[] = [RoleNames.Vet, RoleNames.LabTechnician];
    return {
      labels: ['Scheduled', 'Completed', 'Cancelled', 'Rejected', 'No-show'],
      datasets: sets
        .filter((d) => !staffRoles.includes(this.role()) || d.role === this.role())
        .map((d) => ({ label: d.label, data: bars(d.counts), backgroundColor: d.color })),
    };
  }
}
