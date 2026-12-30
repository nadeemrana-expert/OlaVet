import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, map, of } from 'rxjs';
import { RoleNames } from '../../../core/constants/permissions';
import { OrderStatus, Store } from '../../../core/models';
import { pageTitle } from '../../../core/page-title.strategy';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { StoreService } from '../../../core/services/store.service';
import { formatOpening } from '../../../shared/clinic-time';
import { Clock } from '../../../shared/clock';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { NEXT_STEP } from '../../../shared/components/order-rows/order-step.component';
import { PaymentComponent } from '../../../shared/components/payment/payment.component';
import { ReviewComponent } from '../../../shared/components/review/review.component';
import { load } from '../../../shared/load';
import { medicineLabel } from '../../../shared/medicine';
import { MoneyPipe, formatMoney } from '../../../shared/pipes/money.pipe';
import { WhenPipe } from '../../../shared/pipes/when.pipe';
import { address } from '../../../shared/text';
import { OrderProgressComponent } from './order-progress.component';

/** One order: how far it is, what is in it, and for the pharmacy the next step. */
@Component({
  selector: 'app-order-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ConfirmDialogComponent,
    IconComponent,
    LoadStateComponent,
    MoneyPipe,
    OrderProgressComponent,
    PaymentComponent,
    ReviewComponent,
    WhenPipe,
  ],
  templateUrl: './order-detail.component.html',
  styleUrl: './order-detail.component.scss',
})
export class OrderDetailComponent {
  private readonly stores = inject(StoreService);
  private readonly notify = inject(NotificationService);
  private readonly auth = inject(AuthService);
  private readonly user = this.auth.currentUser;
  private readonly now = inject(Clock).now;
  protected readonly isOwner = this.auth.hasRole(RoleNames.PetOwner);
  protected readonly isAdmin = this.auth.hasRole(RoleNames.Admin);
  protected readonly address = address;

  private readonly id = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => Number(params.get('id')))),
    { requireSync: true },
  );
  protected readonly loaded = load(this.id, (id) => this.stores.getOrderById(id));
  /** As it was loaded, or as the API answered to a change since. */
  protected readonly order = linkedSignal(() => this.loaded.value());

  /** Whom an owner can call about it, and until when, as long as it is on its way. The API gives a pharmacy no owner's number. */
  private readonly storeId = computed(() => this.order()?.store?.storeId);
  protected readonly pharmacy = load(this.storeId, (id): Observable<Store | null> =>
    this.isOwner && id ? this.stores.getById(id) : of(null),
  );
  protected readonly opening = computed(() => {
    const pharmacy = this.pharmacy.value();
    const isOver = ['Delivered', 'Cancelled'].includes(this.order()?.status ?? '');
    return pharmacy && !isOver ? formatOpening(pharmacy, this.now()) : '';
  });

  protected readonly saving = signal(false);
  protected readonly cancelling = signal(false);

  /** As in the API: an admin, and the manager of this very pharmacy. */
  private readonly isPharmacy = computed(() => {
    const storeId = this.storeId();
    const theirs = this.auth.hasRole(RoleNames.StoreManager) && this.user()?.storeId === storeId;
    return this.isAdmin || (theirs && storeId !== undefined);
  });
  protected readonly step = computed(() => {
    const order = this.order();
    return order && this.isPharmacy() ? NEXT_STEP[order.status] : undefined;
  });
  /** The pharmacy until it leaves the house, its owner until the pharmacy confirms it. */
  protected readonly canCancel = computed(() => {
    const order = this.order();
    if (!order) return false;
    if (this.isPharmacy()) return order.status === 'Pending' || order.status === 'Confirmed';
    const theirs = this.isOwner && this.user()?.petOwnerId === order.owner?.petOwnerId;
    return theirs && order.status === 'Pending';
  });
  protected readonly refund = computed(() => {
    const { payment, owner } = this.order() ?? {};
    if (!payment) return 'It was not paid through the wallet, so nothing goes back there.';
    const amount = formatMoney(payment.amount);
    return this.isOwner
      ? `The ${amount} you paid goes back to your wallet.`
      : `${amount} goes back to the wallet of ${owner?.ownerName}, and the medicine to the shelf.`;
  });

  protected readonly label = medicineLabel;

  constructor() {
    pageTitle(() => {
      const order = this.order();
      return order && `Order #${order.medicineOrderId}`;
    });
  }

  protected take(status: OrderStatus): void {
    this.cancelling.set(false);
    this.saving.set(true);
    this.stores.changeOrderStatus(this.id(), { status }).subscribe({
      next: (order) => {
        this.order.set(order);
        this.saving.set(false);
        this.notify.success(`Order #${order.medicineOrderId} ${status.toLowerCase()}`);
      },
      error: () => this.saving.set(false), // the error interceptor has said why
    });
  }
}
