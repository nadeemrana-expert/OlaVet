import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { reasonOf } from '../../../core/interceptors/error.interceptor';
import { InventoryItem, StoreWithInventory } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { PetOwnerService } from '../../../core/services/pet-owner.service';
import { StoreService } from '../../../core/services/store.service';
import { CheckoutComponent } from '../../../shared/components/checkout/checkout.component';
import { ReviewRowsComponent } from '../../../shared/components/review-rows/review-rows.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { load } from '../../../shared/load';
import { LOW_STOCK, medicineLabel } from '../../../shared/medicine';
import { MoneyPipe, formatMoney } from '../../../shared/pipes/money.pipe';
import { PluralPipe } from '../../../shared/pipes/plural.pipe';
import { AmountComponent } from './amount.component';

/** The API's limits for one order. */
const MAX_LINES = 50;
const MAX_OF_ONE = 100;
/** With more medicines than this, people look for theirs by name. */
const SHORT_LIST = 8;
const REVIEWS_SHOWN = 3;

interface OrderLine {
  item: InventoryItem;
  count: number;
}

const mostOf = (item: InventoryItem): number => Math.min(item.quantity, MAX_OF_ONE);

/** A pharmacy to its customers: its medicines, and the order that fills up beside them. */
@Component({
  selector: 'app-shop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    AmountComponent,
    CheckoutComponent,
    ReviewRowsComponent,
    SearchBoxComponent,
    MoneyPipe,
    PluralPipe,
  ],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.scss',
})
export class ShopComponent {
  private readonly stores = inject(StoreService);
  private readonly ownerService = inject(PetOwnerService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);
  private readonly router = inject(Router);

  readonly store = input.required<StoreWithInventory>();
  /** Its stock is on the way again. */
  readonly loading = input(false);
  /** Someone else was faster: the page should load the stock again. */
  readonly stale = output();

  // ── What there is ─────────────────────────────────────────
  protected readonly searchable = computed(() => this.store().inventory.length > SHORT_LIST);
  protected readonly term = signal('');
  protected readonly shelf = computed(() => {
    const term = this.term().trim().toLowerCase();
    const found = this.store().inventory.filter((item) =>
      item.medicineName.toLowerCase().includes(term),
    );
    return [...found.filter((i) => i.quantity > 0), ...found.filter((i) => i.quantity <= 0)];
  });
  protected readonly label = medicineLabel;
  protected readonly mostOf = mostOf;

  /** What to know about a medicine before taking it, or why there can't be more of it. */
  protected notes(item: InventoryItem): string[] | undefined {
    const { quantity } = item;
    if (!quantity) return undefined;
    const isMost = this.countOf(item) === mostOf(item);
    const notes = [
      item.requiresPrescription ? 'Prescription required' : '',
      quantity < LOW_STOCK || (isMost && quantity <= MAX_OF_ONE) ? `Only ${quantity} left` : '',
      isMost && quantity > MAX_OF_ONE ? `At most ${MAX_OF_ONE} in one order` : '',
    ].filter(Boolean);
    return notes.length ? notes : undefined;
  }

  protected readonly reviews = load(
    () => this.store().storeId,
    (id) => this.stores.getReviews(id),
  );
  /** The latest that say something: the stars alone are in the average at the top of the page. */
  protected readonly latest = computed(
    () =>
      this.reviews
        .value()
        ?.filter((review) => review.comments)
        .slice(0, REVIEWS_SHOWN) ?? [],
  );

  // ── The order ─────────────────────────────────────────────
  /** How many of which medicine, in the order they were added. The stock may no longer have that many. */
  private readonly wanted = signal<ReadonlyMap<number, number>>(new Map());
  protected readonly lines = computed(() =>
    [...this.wanted()].flatMap(([medicineId, wanted]): OrderLine[] => {
      const item = this.store().inventory.find((i) => i.medicineId === medicineId);
      const count = item ? Math.min(wanted, mostOf(item)) : 0;
      return item && count ? [{ item, count }] : [];
    }),
  );
  protected readonly bill = computed(() =>
    this.lines().map(({ item, count }) => ({
      name: (count > 1 ? `${count}\u00a0×\u00a0` : '') + medicineLabel(item),
      amount: item.price * count,
    })),
  );
  protected readonly total = computed(() =>
    this.bill().reduce((sum, line) => sum + line.amount, 0),
  );
  protected readonly needsPrescription = computed(() =>
    this.lines().some(({ item }) => item.requiresPrescription),
  );

  protected readonly owner = load(
    () => this.auth.currentUser()?.petOwnerId,
    (ownerId) => (ownerId ? this.ownerService.getById(ownerId) : of(undefined)),
  );
  protected readonly address = new FormControl('', { nonNullable: true });
  protected readonly deliverTo = toSignal(this.address.valueChanges, { initialValue: '' });

  protected readonly missing = computed(() => {
    if (this.lines().length > MAX_LINES) return `One order takes ${MAX_LINES} medicines at most`;
    return this.deliverTo().trim() ? '' : 'Say where it should go';
  });
  protected readonly saving = signal(false);

  /** The order as it was when the API turned it down, and what the API said. */
  private readonly refused = signal<{ lines: OrderLine[]; reason: string } | undefined>(undefined);
  /** What has changed since then, once the new stock is here; the API's reason if that isn't it. */
  protected readonly trouble = computed(() => {
    const refused = this.refused();
    if (!refused || this.loading()) return [];
    const changes = refused.lines.flatMap(({ item, count }) => {
      const left = this.lines().find((l) => l.item.medicineId === item.medicineId)?.count ?? 0;
      if (left >= count) return [];
      const name = medicineLabel(item);
      return left
        ? `Only ${left} of ${name} ${left === 1 ? 'is' : 'are'} left, so your order has ${left} now.`
        : `${name} has just sold out, so it is no longer in your order.`;
    });
    return changes.length ? changes : [refused.reason];
  });
  private readonly troubleLine = viewChild<ElementRef<HTMLElement>>('troubleLine');

  constructor() {
    // It goes home, unless they have already said where else.
    effect(() => {
      const home = this.owner.value()?.homeAddress;
      if (home && this.address.pristine) this.address.setValue(home);
    });
    // The button is far from the order on a phone.
    effect(() => this.troubleLine()?.nativeElement.focus());
  }

  protected countOf(item: InventoryItem): number {
    return Math.min(this.wanted().get(item.medicineId) ?? 0, mostOf(item));
  }
  protected want(item: InventoryItem, count: number): void {
    this.refused.set(undefined);
    this.wanted.update((all) => {
      const next = new Map(all).set(item.medicineId, count);
      if (!count) next.delete(item.medicineId);
      return next;
    });
  }

  protected order(): void {
    const petOwnerId = this.auth.currentUser()?.petOwnerId;
    const lines = this.lines();
    if (!petOwnerId || !lines.length || this.missing() || this.saving()) return;
    this.saving.set(true);
    this.refused.set(undefined);
    this.stores
      .createOrder({
        petOwnerId,
        storeId: this.store().storeId,
        items: lines.map(({ item, count }) => ({ medicineId: item.medicineId, quantity: count })),
        deliveryAddress: this.address.value.trim(),
      })
      .subscribe({
        next: ({ medicineOrderId, totalAmount }) => {
          this.notify.success(
            'Order placed',
            `${formatMoney(totalAmount)} was paid from the wallet.`,
          );
          void this.router.navigate(['/orders', medicineOrderId]);
        },
        error: ({ status, error }: HttpErrorResponse) => {
          this.saving.set(false);
          if (status !== 400 && status !== 409) return;
          const reason = reasonOf(error) ?? "That didn't go through. Try once more.";
          this.refused.set({ lines, reason });
          this.stale.emit();
          this.owner.reload();
        },
      });
  }
}
