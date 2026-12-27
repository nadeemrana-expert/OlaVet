import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import { Observable, catchError, forkJoin, of } from 'rxjs';

import { DashboardService } from '../../core/services/dashboard.service';
import { AuthService } from '../../core/services/auth.service';
import { RoleNames } from '../../core/constants/permissions';
import { StatCardComponent } from '../../shared/components/stat-card/stat-card.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner/loading-spinner.component';
import {
  AppointmentStats,
  DashboardStats,
  PaymentStats,
  RevenueDay,
  Review,
  SpeciesDistribution,
  TopPerformers,
} from '../../core/models';

/** A failed panel shows as empty (the error interceptor has already shown a toast) instead of blocking the rest. */
const orElse = <T>(request: Observable<T>, fallback: T): Observable<T> =>
  request.pipe(catchError(() => of(fallback)));

@Component({
  selector: 'app-dashboard',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CurrencyPipe,
    DatePipe,
    RouterLink,
    BaseChartDirective,
    StatCardComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly auth = inject(AuthService);

  protected readonly loading = signal(true);
  protected readonly stats = signal<DashboardStats | null>(null);
  protected readonly appointmentStats = signal<AppointmentStats | null>(null);
  protected readonly paymentStats = signal<PaymentStats | null>(null);
  protected readonly topPerformers = signal<TopPerformers | null>(null);
  protected readonly speciesDistribution = signal<SpeciesDistribution[]>([]);
  protected readonly revenueTrend = signal<RevenueDay[]>([]);
  protected readonly recentReviews = signal<Review[]>([]);

  /** The reviews page is open to admins, vets and owners only. */
  protected readonly canSeeReviews = computed(() =>
    [RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner].some((r) => this.auth.hasRole(r)),
  );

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
      y: { beginAtZero: true, ticks: { callback: (v) => `PKR ${v}` } },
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
    plugins: { legend: { display: false } },
  };

  ngOnInit(): void {
    const role = this.auth.roles()[0] ?? '';
    const isAdmin = role === RoleNames.Admin;
    const none = of(null);
    // Each role asks only for the panels it may see; the page appears once they have all answered.
    forkJoin({
      stats: orElse(this.dashboardService.getStats(), null),
      reviews: orElse(this.dashboardService.getRecentReviews(), [] as Review[]),
      appointments: [RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner].some((r) => r === role)
        ? orElse(this.dashboardService.getAppointmentStats(), null)
        : none,
      payments: isAdmin ? orElse(this.dashboardService.getPaymentStats(), null) : none,
      top: isAdmin ? orElse(this.dashboardService.getTopPerformers(), null) : none,
      revenue: isAdmin
        ? orElse(this.dashboardService.getRevenueTrend(), [] as RevenueDay[])
        : of([]),
      species:
        isAdmin || role === RoleNames.Vet
          ? orElse(this.dashboardService.getSpeciesDistribution(), [] as SpeciesDistribution[])
          : of([]),
    }).subscribe((r) => {
      this.stats.set(r.stats);
      this.recentReviews.set(r.reviews);
      this.appointmentStats.set(r.appointments);
      this.paymentStats.set(r.payments);
      this.topPerformers.set(r.top);
      this.revenueTrend.set(r.revenue);
      this.speciesDistribution.set(r.species);
      this.loading.set(false);
    });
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
    const vet = data.vetAppointments;
    const statuses = ['Scheduled', 'Completed', 'Cancelled']; // scheduled = pending or confirmed
    const counts = [vet.scheduled, vet.completed, vet.cancelled];
    return {
      labels: statuses,
      datasets: [
        {
          label: 'Vet Appointments',
          data: counts,
          backgroundColor: ['#667eea', '#48bb78', '#e53e3e'],
        },
      ],
    };
  }
}
