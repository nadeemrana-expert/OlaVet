import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';

import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { CreateOrderRequest, InventoryItem, StoreWithInventory } from '../../../core/models';
import { StoreService } from '../../../core/services/store.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { RoleNames } from '../../../core/constants/permissions';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** Ordering from one pharmacy: a quantity for each medicine it stocks. Paid from the owner's wallet. */
@Component({
  selector: 'app-order-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MoneyPipe, ReactiveFormsModule, RouterLink, LoadingSpinnerComponent, IconComponent],
  templateUrl: './order-form.component.html',
  styleUrl: './order-form.component.scss',
})
export class OrderFormComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly storeService = inject(StoreService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  protected readonly storeId = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly store = signal<StoreWithInventory | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);

  /** An owner orders for themselves; anyone else (an admin) says whose order it is. */
  private readonly ownId = this.auth.hasRole(RoleNames.PetOwner)
    ? (this.auth.currentUser()?.petOwnerId ?? null)
    : null;
  protected readonly asksForOwner = this.ownId == null;

  protected readonly form = this.fb.group({
    petOwnerId: this.fb.control<number | null>(
      this.ownId,
      this.asksForOwner ? [Validators.required, Validators.min(1)] : [],
    ),
    deliveryAddress: ['', Validators.maxLength(500)],
    /** One quantity per inventory item, in the store's order. */
    quantities: this.fb.array<FormControl<number>>([]),
  });

  private readonly quantities = toSignal(
    this.form.controls.quantities.valueChanges.pipe(
      map(() => this.form.controls.quantities.getRawValue()),
    ),
    { initialValue: [] as number[] },
  );

  /** Each line the user has asked for, with the item it is for. */
  protected readonly lines = computed(() => {
    const items = this.store()?.inventory ?? [];
    return this.quantities()
      .map((quantity, i) => ({ item: items[i], quantity: Number(quantity) || 0 }))
      .filter(
        (line): line is { item: InventoryItem; quantity: number } =>
          !!line.item && line.quantity > 0,
      );
  });
  protected readonly total = computed(() =>
    this.lines().reduce((sum, line) => sum + line.item.price * line.quantity, 0),
  );

  ngOnInit(): void {
    this.storeService.getWithInventory(this.storeId).subscribe({
      next: (store) => {
        for (const item of store.inventory) {
          this.form.controls.quantities.push(
            this.fb.control(0, [Validators.min(0), Validators.max(item.quantity)]),
          );
        }
        this.store.set(store);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected submit(): void {
    if (this.form.invalid || this.lines().length === 0) {
      this.form.markAllAsTouched();
      return;
    }
    const { petOwnerId, deliveryAddress } = this.form.getRawValue();
    const request: CreateOrderRequest = {
      petOwnerId: petOwnerId ?? 0,
      storeId: this.storeId,
      items: this.lines().map((line) => ({
        medicineId: line.item.medicineId,
        quantity: line.quantity,
      })),
      deliveryAddress: deliveryAddress.trim() || undefined,
    };
    this.saving.set(true);
    this.storeService.createOrder(request).subscribe({
      next: (order) => {
        this.notify.success('Order placed!', 'It was paid from the wallet.');
        this.router.navigate(['/orders', order.medicineOrderId]);
      },
      error: () => this.saving.set(false),
    });
  }
}
