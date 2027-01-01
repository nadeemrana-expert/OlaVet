import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { pageTitle } from '../../../core/page-title.strategy';
import { StoreWithInventory } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { StoreService } from '../../../core/services/store.service';
import { formatOpening } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PlaceClosingComponent } from '../../../shared/components/place-closing/place-closing.component';
import { PlacePeopleComponent } from '../../../shared/components/place-people/place-people.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';
import { WhatOwnersSayComponent } from '../../../shared/components/what-owners-say/what-owners-say.component';
import { load } from '../../../shared/load';
import { ClockPipe } from '../../../shared/pipes/clock.pipe';
import { address } from '../../../shared/text';
import { StockEditorComponent } from '../stock-editor/stock-editor.component';
import { ShopComponent } from './shop.component';

/** A pharmacy: to owners a shop, to its manager (from the menu, "Stock and prices") and to admins its stock. */
@Component({
  selector: 'app-store-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    IconComponent,
    LoadStateComponent,
    PlaceClosingComponent,
    PlacePeopleComponent,
    ShopComponent,
    StarsComponent,
    StockEditorComponent,
    WhatOwnersSayComponent,
    ClockPipe,
  ],
  template: `
    @if (!isManager) {
      <a routerLink="/stores" class="back-link"><app-icon name="back" [size]="16" /> Pharmacies</a>
    }
    @if (pharmacy(); as pharmacy) {
      <div class="page-header" [class.roomy]="pharmacy.isActive && !isAdmin">
        <div>
          <h1>{{ title() }}</h1>
          <p class="meta">
            @if (isManager) {
              <span>{{ pharmacy.storeName }}</span>
              @if (pharmacy.openingTime && pharmacy.closingTime) {
                <span>
                  {{ pharmacy.openingTime | clock }} to {{ pharmacy.closingTime | clock }}
                </span>
              }
            } @else {
              @if (pharmacy.storeAddress) {
                <span>{{ address(pharmacy.storeAddress) }}</span>
              }
              @if (opening()) {
                <span>{{ opening() }}</span>
              }
              <a [href]="'tel:' + pharmacy.contactNumber.replaceAll(' ', '')">{{
                pharmacy.contactNumber
              }}</a>
              <app-stars [rating]="pharmacy.averageRating" [count]="pharmacy.reviewCount" />
            }
          </p>
        </div>
        @if (isAdmin) {
          <div class="actions">
            @if (pharmacy.isActive) {
              <button type="button" class="btn btn-outline" (click)="closing.ask()">
                Close pharmacy
              </button>
            }
            <a routerLink="edit" class="btn btn-outline">Edit</a>
          </div>
        }
      </div>
      <app-place-closing
        #closing
        kind="store"
        [placeId]="pharmacy.storeId"
        [name]="pharmacy.storeName"
        [isActive]="pharmacy.isActive"
        [left]="pharmacy.openOrders"
        (changed)="store.reload()"
      />
      @if (isOwner) {
        @if (pharmacy.isActive) {
          <app-shop [store]="pharmacy" [loading]="store.loading()" (stale)="store.reload()" />
        }
      } @else {
        @if (isAdmin) {
          <app-place-people
            class="section"
            role="StoreManager"
            [placeId]="pharmacy.storeId"
            [name]="pharmacy.storeName"
          />
          <h2 class="stock">Stock and prices</h2>
        }
        <app-stock-editor
          [storeId]="pharmacy.storeId"
          [inventory]="pharmacy.inventory"
          (stale)="store.reload()"
        />
      }
      @if (showsReviews()) {
        <section class="reviews">
          @if (reviews.value(); as reviews) {
            <app-what-owners-say [reviews]="reviews" />
          } @else {
            <app-load-state [of]="reviews" what="Reviews" />
          }
        </section>
      }
    } @else {
      <h1 class="sr-only">Pharmacy</h1>
      <app-load-state [of]="store" what="This pharmacy" />
    }
  `,
  styles: `
    .page-header.roomy {
      margin-bottom: 2.25rem;
    }
    .stock {
      margin: 2.5rem 0 0.6rem;
    }
    app-stock-editor + .reviews {
      max-width: 54rem; /* as the editor above it */
      margin-top: 2.5rem;
    }
  `,
})
export class StoreDetailComponent {
  private readonly auth = inject(AuthService);
  private readonly stores = inject(StoreService);
  private readonly now = inject(Clock).now;

  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  /** Its own manager: the route lets no other in. */
  protected readonly isManager = this.auth.hasRole(RoleNames.StoreManager);

  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  protected readonly store = load(() => this.stores.getWithInventory(this.id));
  /** The last good answer: an order or changes in the making outlive a failure to load the stock again. */
  protected readonly pharmacy = linkedSignal<
    StoreWithInventory | undefined,
    StoreWithInventory | undefined
  >({
    source: this.store.value,
    computation: (now, before) => now ?? before?.value,
  });
  protected readonly title = computed(() =>
    this.isManager ? 'Stock and prices' : this.pharmacy()?.storeName,
  );
  protected readonly opening = computed(() => {
    const pharmacy = this.pharmacy();
    return pharmacy?.isActive ? formatOpening(pharmacy, this.now()) : '';
  });
  protected readonly address = address;

  /** The shop shows its own beside what it sells, and a manager has a page of them. */
  protected readonly showsReviews = computed(() => {
    const pharmacy = this.pharmacy();
    const hasShop = this.isOwner && pharmacy?.isActive;
    return !!pharmacy?.reviewCount && !this.isManager && !hasShop;
  });
  protected readonly reviews = load(this.showsReviews, (shows) =>
    shows ? this.stores.getReviews(this.id) : of(undefined),
  );

  constructor() {
    pageTitle(this.title);
  }
}
