import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StoreService } from '../../../core/services/store.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { RoleNames } from '../../../core/constants/permissions';
import { MedicineOrder, OrderStatus, Review, SaveReviewRequest } from '../../../core/models';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { StatusBadgePipe } from '../../../shared/pipes/status-badge.pipe';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { StarsComponent } from '../../../shared/components/stars/stars.component';

interface OrderAction {
  status: OrderStatus;
  label: string;
  style: 'primary' | 'success' | 'danger';
}

/**
 * What the store side may do next, by status (mirrors OlaVet.Domain StatusTransitions: Pending → Confirmed |
 * Cancelled, Confirmed → Dispatched | Cancelled, Dispatched → Delivered).
 */
const STORE_ACTIONS: Partial<Record<OrderStatus, OrderAction[]>> = {
  Pending: [
    { status: 'Confirmed', label: 'Confirm order', style: 'primary' },
    { status: 'Cancelled', label: 'Cancel order', style: 'danger' },
  ],
  Confirmed: [
    { status: 'Dispatched', label: 'Mark dispatched', style: 'primary' },
    { status: 'Cancelled', label: 'Cancel order', style: 'danger' },
  ],
  Dispatched: [{ status: 'Delivered', label: 'Mark delivered', style: 'success' }],
};

@Component({
  selector: 'app-order-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    MoneyPipe,
    DatePipe,
    RouterLink,
    LoadingSpinnerComponent,
    ConfirmDialogComponent,
    StatusBadgePipe,
    EmptyStateComponent,
    IconComponent,
    StarsComponent,
  ],
  templateUrl: './order-detail.component.html',
  styleUrl: './order-detail.component.scss',
})
export class OrderDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly storeService = inject(StoreService);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotificationService);

  protected readonly order = signal<MedicineOrder | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly confirmingCancel = signal(false);

  protected readonly rating = signal(0);
  protected readonly reviewComments = signal('');
  protected readonly editingReview = signal(false);

  /** An admin, or a manager of this order's store. */
  protected readonly isStoreSide = computed(() => {
    const order = this.order();
    if (!order) return false;
    if (this.auth.hasRole(RoleNames.Admin)) return true;
    const storeId = this.auth.currentUser()?.storeId;
    return (
      this.auth.hasRole(RoleNames.StoreManager) &&
      storeId != null &&
      storeId === order.store?.storeId
    );
  });

  /** The pet owner who placed the order. */
  protected readonly isOwner = computed(() => {
    const order = this.order();
    const ownerId = this.auth.currentUser()?.petOwnerId;
    return (
      !!order &&
      this.auth.hasRole(RoleNames.PetOwner) &&
      ownerId != null &&
      ownerId === order.owner?.petOwnerId
    );
  });

  /** The status changes on offer: the store moves the order along; the owner may cancel until it's confirmed. */
  protected readonly actions = computed<OrderAction[]>(() => {
    const order = this.order();
    if (!order) return [];
    if (this.isStoreSide()) return STORE_ACTIONS[order.status] ?? [];
    if (this.isOwner() && order.status === 'Pending') {
      return [{ status: 'Cancelled', label: 'Cancel order', style: 'danger' }];
    }
    return [];
  });

  protected readonly paymentRefunded = computed(() => !!this.order()?.payment?.refundedAt);

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.storeService.getOrderById(id).subscribe({
      next: (order) => {
        this.order.set(order);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected act(action: OrderAction): void {
    if (action.status === 'Cancelled') {
      this.confirmingCancel.set(true);
    } else {
      this.changeStatus(action.status);
    }
  }

  protected confirmCancel(): void {
    this.confirmingCancel.set(false);
    this.changeStatus('Cancelled');
  }

  protected editReview(review: Review): void {
    this.rating.set(review.rating);
    this.reviewComments.set(review.comments ?? '');
    this.editingReview.set(true);
  }

  protected saveReview(exists: boolean): void {
    const order = this.order();
    if (!order) return;
    const request: SaveReviewRequest = {
      rating: this.rating(),
      comments: this.reviewComments().trim() || undefined,
    };
    this.saving.set(true);
    this.storeService.saveOrderReview(order.medicineOrderId, request, exists).subscribe({
      next: (review) => {
        this.setReview(review);
        this.editingReview.set(false);
        this.saving.set(false);
        this.notify.success(exists ? 'Review updated' : 'Thanks for your review!');
      },
      error: () => this.saving.set(false),
    });
  }

  protected deleteReview(): void {
    const order = this.order();
    if (!order) return;
    this.saving.set(true);
    this.storeService.deleteOrderReview(order.medicineOrderId).subscribe({
      next: () => {
        this.setReview(null);
        this.rating.set(0);
        this.reviewComments.set('');
        this.saving.set(false);
        this.notify.success('Review deleted');
      },
      error: () => this.saving.set(false),
    });
  }

  private changeStatus(status: OrderStatus): void {
    const order = this.order();
    if (!order) return;
    this.saving.set(true);
    this.storeService.changeOrderStatus(order.medicineOrderId, { status }).subscribe({
      next: (updated) => {
        this.order.set(updated);
        this.saving.set(false);
        this.notify.success(
          status === 'Cancelled' ? 'Order cancelled' : `Order ${status.toLowerCase()}`,
          status === 'Cancelled' && updated.payment ? 'The payment went back to the wallet.' : '',
        );
      },
      error: () => this.saving.set(false),
    });
  }

  private setReview(review: Review | null): void {
    this.order.update((order) => (order ? { ...order, review } : order));
  }
}
