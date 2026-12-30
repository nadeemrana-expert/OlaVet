import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Permissions, RoleNames } from '../../../core/constants/permissions';
import { pageTitle } from '../../../core/page-title.strategy';
import { AuthService } from '../../../core/services/auth.service';
import { VetService } from '../../../core/services/vet.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import {
  PriceLine,
  PriceRowsComponent,
} from '../../../shared/components/price-rows/price-rows.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';
import { WhatOwnersSayComponent } from '../../../shared/components/what-owners-say/what-owners-say.component';
import { load } from '../../../shared/load';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { addressLines } from '../../../shared/text';
import { FreeTimesComponent } from '../free-times/free-times.component';
import { vetFacts } from '../vet-facts';
import { VetWeekComponent } from '../vet-week/vet-week.component';

/**
 * A vet. Owners decide here whether and when to come, an admin looks something up or changes it, and the vets
 * themselves see their hours and what owners read about them.
 */
@Component({
  selector: 'app-vet-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    FreeTimesComponent,
    IconComponent,
    LoadStateComponent,
    MoneyPipe,
    PriceRowsComponent,
    StarsComponent,
    VetWeekComponent,
    WhatOwnersSayComponent,
  ],
  templateUrl: './vet-detail.component.html',
  styleUrl: './vet-detail.component.scss',
})
export class VetDetailComponent {
  private readonly vets = inject(VetService);
  private readonly auth = inject(AuthService);
  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  /** The signed-in vet's own page: their menu opens it, so there is no list to go back to. */
  protected readonly isOwn = this.auth.currentUser()?.vetId === this.id;
  private readonly mayBook = this.auth.hasPermission(Permissions.AppointmentsCreate);

  protected readonly vet = load(() => this.vets.getDetails(this.id));
  protected readonly reviews = load(() => this.vets.getReviews(this.id));

  /** Someone may book, and there is a day on which this vet works. */
  protected readonly bookable = computed(() => {
    const vet = this.vet.value();
    return this.mayBook && !!vet?.takesBookings && vet.availability.length > 0;
  });
  protected readonly services = computed(
    () =>
      this.vet.value()?.services.map((service): PriceLine => ({
        name: service.serviceType,
        about: service.serviceDescription,
        price: service.serviceFee,
      })) ?? [],
  );
  protected readonly facts = vetFacts;
  protected readonly address = addressLines;

  constructor() {
    pageTitle(() => (this.isOwn ? 'Profile and hours' : this.vet.value()?.vetName));
  }
}
