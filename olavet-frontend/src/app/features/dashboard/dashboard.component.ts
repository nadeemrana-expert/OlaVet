import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { Observable, catchError, forkJoin, map, of } from 'rxjs';

import { DashboardService } from '../../core/services/dashboard.service';
import { AppointmentService } from '../../core/services/appointment.service';
import { StoreService } from '../../core/services/store.service';
import { AuthService } from '../../core/services/auth.service';
import { RoleNames } from '../../core/constants/permissions';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { IconComponent, speciesIcon } from '../../shared/components/icon/icon.component';
import { StarsComponent } from '../../shared/components/stars/stars.component';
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
    AvatarComponent,
    DecimalPipe,
    IconComponent,
    StarsComponent,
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
  /** Bars as a share of the largest, so the biggest fills its track. */
  protected readonly speciesBars = computed(() => {
    const largest = Math.max(1, ...this.speciesDistribution().map((d) => d.count));
    return this.speciesDistribution().map((d) => ({
      label: d.species,
      icon: speciesIcon(d.species),
      count: d.count,
      percent: (d.count / largest) * 100,
    }));
  });
  /** Every status, so the bars add up to the number of appointments. Scheduled = pending or confirmed. */
  protected readonly appointmentBars = computed(() => {
    const stats = this.appointmentStats();
    if (!stats) return [];
    // Staff count their own kind of appointment; owners and admins count both.
    const counted: AppointmentCounts[] =
      this.role() === RoleNames.Vet
        ? [stats.vetAppointments]
        : this.role() === RoleNames.LabTechnician
          ? [stats.labAppointments]
          : [stats.vetAppointments, stats.labAppointments];
    const sum = (key: keyof AppointmentCounts) => counted.reduce((n, c) => n + c[key], 0);
    const bars = [
      { label: 'Scheduled', tone: '', count: sum('scheduled') },
      { label: 'Completed', tone: 'good', count: sum('completed') },
      { label: 'Cancelled', tone: 'off', count: sum('cancelled') },
      { label: 'Rejected', tone: 'off', count: sum('rejected') },
      { label: 'No-show', tone: 'off', count: sum('noShow') },
    ];
    const largest = Math.max(1, ...bars.map((b) => b.count));
    return bars.map((b) => ({ ...b, percent: (b.count / largest) * 100 }));
  });

  protected readonly revenueChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    font: { family: 'Hanken Grotesk Variable, sans-serif', size: 13 },
    // The totals above the chart name the colours.
    plugins: {
      legend: { display: false },
      tooltip: {
        mode: 'index',
        callbacks: { label: (i) => ` ${i.dataset.label}: ${formatMoney(Number(i.raw))}` },
      },
    },
    scales: {
      x: { stacked: true, grid: { display: false }, ticks: { maxTicksLimit: 8, maxRotation: 0 } },
      y: {
        stacked: true,
        beginAtZero: true,
        border: { display: false },
        grid: { color: '#e6ebea' },
        ticks: { maxTicksLimit: 5, callback: (v) => formatMoney(Number(v)) },
      },
    },
  };

  ngOnInit(): void {
    const isAdmin = this.isAdmin();
    const view = this.view();
    const none = of(null);
    // Each role asks only for the panels it may see; the page appears once they have all answered.
    forkJoin({
      stats: orElse(this.dashboardService.getStats(), null),
      reviews: orElse(this.dashboardService.getRecentReviews(4), [] as Review[]),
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

  private revenueChart(days: RevenueDay[]): ChartData<'bar'> {
    // One entry per local day (yyyy-MM-dd), so the three series line up. Parse as a local date:
    // new Date('2026-01-05') would be midnight UTC and could show as the 4th in western time zones.
    const label = (d: string) => {
      const [y, m, day] = d.split('-').map(Number);
      return new Date(y, m - 1, day).toLocaleDateString('en', { month: 'short', day: 'numeric' });
    };
    return {
      labels: days.map((d) => label(d.date)),
      datasets: [
        { label: 'Vet visits', data: days.map((d) => d.vetRevenue), backgroundColor: '#0d4a4f' },
        { label: 'Lab tests', data: days.map((d) => d.labRevenue), backgroundColor: '#6aa5a5' },
        { label: 'Pharmacy', data: days.map((d) => d.storeRevenue), backgroundColor: '#f4b41a' },
      ],
    };
  }
}
