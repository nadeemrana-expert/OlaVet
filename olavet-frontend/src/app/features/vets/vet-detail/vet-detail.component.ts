import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';

import { ActivatedRoute, RouterLink } from '@angular/router';
import { VetService } from '../../../core/services/vet.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { DAYS_OF_WEEK, RatingDistribution, Review, VetDetails } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { TimeAgoPipe } from '../../../shared/pipes/time-ago.pipe';

import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { AvatarComponent } from '../../../shared/components/avatar/avatar.component';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

@Component({
  selector: 'app-vet-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    RouterLink,
    LoadingSpinnerComponent,
    TimeAgoPipe,
    AvatarComponent,
    EmptyStateComponent,
    IconComponent,
    StarsComponent,
  ],
  templateUrl: './vet-detail.component.html',
  styleUrl: './vet-detail.component.scss',
})
export class VetDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly vetService = inject(VetService);
  private readonly auth = inject(AuthService);

  protected readonly vet = signal<VetDetails | null>(null);
  protected readonly reviews = signal<Review[]>([]);
  protected readonly ratingDistribution = signal<RatingDistribution | null>(null);
  protected readonly loading = signal(true);
  // The profile form is admin-only (its route lets only admins in), even though vets hold vets.update.
  protected readonly canEdit = computed(
    () => this.auth.hasRole(RoleNames.Admin) && this.auth.hasPermission(Permissions.VetsUpdate),
  );
  /** The signed-in vet's own page: their menu opens it directly, so there is no list to go back to. */
  protected readonly isOwnProfile = computed(() => {
    const ownVetId = this.auth.currentUser()?.vetId;
    return ownVetId != null && ownVetId === this.vet()?.vetId;
  });
  /** Admins change anyone's hours; a vet only their own. */
  protected readonly canEditHours = computed(
    () =>
      this.auth.hasPermission(Permissions.VetsUpdate) &&
      (this.auth.hasRole(RoleNames.Admin) || this.isOwnProfile()),
  );
  protected readonly canBook = computed(() =>
    this.auth.hasPermission(Permissions.AppointmentsCreate),
  );
  protected readonly stars = [5, 4, 3, 2, 1];
  /** Every day, closed ones too, with its working hours. */
  protected readonly week = computed(() =>
    DAYS_OF_WEEK.map((name) => ({
      name,
      windows: (this.vet()?.availability ?? [])
        .filter((a) => a.dayOfWeek === name)
        .map((a) => `${a.startTime} to ${a.endTime}`),
    })),
  );

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.vetService.getDetails(id).subscribe({
      next: (vet) => {
        this.vet.set(vet);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
    this.vetService.getReviews(id).subscribe((r) => this.reviews.set(r));
    this.vetService.getRatingDistribution(id).subscribe((r) => this.ratingDistribution.set(r));
  }

  /** How many reviews gave this many stars (1-5). */
  protected starCount(stars: number): number {
    const d = this.ratingDistribution();
    if (!d) return 0;
    return [0, d.oneStar, d.twoStars, d.threeStars, d.fourStars, d.fiveStars][stars] ?? 0;
  }
}
