import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map } from 'rxjs';
import { Review } from '../../../core/models';
import { AppointmentService } from '../../../core/services/appointment.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { StoreService } from '../../../core/services/store.service';
import { appointmentItem } from '../../../shared/appointment-item';
import { addDays, clinicDay } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { AppointmentRowsComponent } from '../../../shared/components/appointment-rows/appointment-rows.component';
import { VisitStepComponent } from '../../../shared/components/appointment-rows/visit-step.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { ReviewRowsComponent } from '../../../shared/components/review-rows/review-rows.component';
import { load } from '../../../shared/load';
import { isLate } from '../../../shared/medicine';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { PluralPipe, plural } from '../../../shared/pipes/plural.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { RevenueChartComponent } from './revenue-chart.component';

/** How two periods compare: "12% more than the 30 days before". Nothing when there is nothing to compare with. */
export function comparison(amount: number, before: number): string {
  if (!before) return '';
  const percent = Math.round((amount / before - 1) * 100);
  if (!percent) return 'as much as the 30 days before';
  return `${Math.abs(percent)}% ${percent > 0 ? 'more' : 'less'} than the 30 days before`;
}

/** The clinic for its admin: what the day holds, what is waiting for someone, and how the month went. */
@Component({
  selector: 'app-admin-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    AppointmentRowsComponent,
    LoadStateComponent,
    ReviewRowsComponent,
    RevenueChartComponent,
    VisitStepComponent,
    MoneyPipe,
    PluralPipe,
    WhenPipe,
  ],
  templateUrl: './admin-home.component.html',
  styleUrl: './admin-home.component.scss',
})
export class AdminHomeComponent {
  private readonly appointments = inject(AppointmentService);
  private readonly dashboard = inject(DashboardService);
  private readonly stores = inject(StoreService);
  protected readonly now = inject(Clock).now;
  private readonly today = computed(() => clinicDay(this.now()));

  private readonly counts = load(() => this.dashboard.getAppointmentStats());
  protected readonly summary = computed(() => {
    const counts = this.counts.value();
    if (!counts) return '';
    const visits = plural(counts.vetAppointments.today, 'vet visit');
    return `, ${visits} and ${plural(counts.labAppointments.today, 'lab visit')} today`;
  });

  /** Nobody answered these yet: how many of each kind, and whichever comes soonest. */
  protected readonly requests = load(() => {
    const query = { when: 'upcoming', status: 'Pending', pageSize: 5 } as const;
    return forkJoin([
      this.appointments.getVetAppointments(query),
      this.appointments.getLabAppointments(query),
    ]).pipe(
      map(([vet, lab]) => ({
        vet: vet.totalCount,
        lab: lab.totalCount,
        soonest: [...vet.items, ...lab.items]
          .map(appointmentItem)
          .sort((a, b) => a.at.localeCompare(b.at))
          .slice(0, query.pageSize),
      })),
    );
  });
  private readonly open = load(() => {
    const past = { when: 'history', status: 'Confirmed', pageSize: 1 } as const; // only how many
    return forkJoin({
      vet: this.appointments.getVetAppointments(past).pipe(map((page) => page.totalCount)),
      lab: this.appointments.getLabAppointments(past).pipe(map((page) => page.totalCount)),
      orders: this.stores.getOrders({ open: true, pageSize: 100 }), // the longest waiting first
    });
  });
  /** Work that others left lying, each with the list to look into it. */
  protected readonly unfinished = computed(() => {
    const open = this.open.value();
    if (!open) return [];
    const late = open.orders.items.filter((order) => isLate(order, this.now())).length;
    const visits = (kind: string) => ({
      link: '/appointments',
      query: { kind, when: 'history', status: 'Confirmed' },
    });
    return [
      { count: open.vet, of: 'vet visit', how: 'not closed', ...visits('vet') },
      { count: open.lab, of: 'lab visit', how: 'unfinished', ...visits('lab') },
      { count: late, of: 'order', how: 'late', link: '/orders', query: {} },
    ]
      .filter((item) => item.count)
      .map(({ count, of, how, ...to }) => ({ ...to, what: `${plural(count, of)} ${how}` }));
  });

  /** Thirty whole days: today has hardly begun. */
  protected readonly revenue = load(this.today, (today) =>
    forkJoin({
      paid: this.dashboard.getPaymentStats(addDays(today, -30), addDays(today, -1)),
      before: this.dashboard.getPaymentStats(addDays(today, -60), addDays(today, -31)),
      days: this.dashboard.getRevenueTrend(31),
    }).pipe(
      map(({ paid, before, days }) => ({
        paid,
        change: comparison(paid.totalRevenue, before.totalRevenue),
        days: days.slice(0, -1),
      })),
    ),
  );

  /** What owners were unhappy about in the last month, the newest first: someone may want to call them. */
  protected readonly complaints = load(this.today, (today) =>
    this.dashboard.getRecentReviews(50).pipe(
      map((reviews) => {
        const lately = (r: Review) => clinicDay(r.reviewDateTime) >= addDays(today, -30);
        return reviews.filter((r) => r.rating <= 3 && r.comments?.trim() && lately(r)).slice(0, 3);
      }),
    ),
  );
}
