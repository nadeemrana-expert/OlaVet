import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { VetService } from '../../../core/services/vet.service';
import { AuthService } from '../../../core/services/auth.service';
import { Permissions } from '../../../core/constants/permissions';
import { RatingDistribution, Review, VetDetails } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { TimeAgoPipe } from '../../../shared/pipes/time-ago.pipe';

type VetTab = 'info' | 'reviews' | 'schedule';

@Component({
  selector: 'app-vet-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CurrencyPipe, RouterLink, LoadingSpinnerComponent, TimeAgoPipe],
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
  protected readonly activeTab = signal<VetTab>('info');
  protected readonly canEdit = computed(() => this.auth.hasPermission(Permissions.VetsUpdate));
  protected readonly stars = [5, 4, 3, 2, 1];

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

  protected renderStars(n: number): string {
    return '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
  }

  /** How many reviews gave this many stars (1-5). */
  protected starCount(stars: number): number {
    const d = this.ratingDistribution();
    if (!d) return 0;
    return [0, d.oneStar, d.twoStars, d.threeStars, d.fourStars, d.fiveStars][stars] ?? 0;
  }
}
