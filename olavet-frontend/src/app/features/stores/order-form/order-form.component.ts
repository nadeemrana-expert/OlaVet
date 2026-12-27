import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { CreateOrderRequest } from '../../../core/models';
import { StoreService } from '../../../core/services/store.service';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-order-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="form-page">
      <a routerLink="/stores" class="back-link">← Back</a>
      <h1>Place Order</h1>
      <form [formGroup]="form" (ngSubmit)="submit()" class="form-card">
        <div class="form-group">
          <label for="petOwnerId">Pet Owner ID *</label
          ><input id="petOwnerId" formControlName="petOwnerId" type="number" />
        </div>
        <h3>Order Items</h3>
        <div formArrayName="items">
          @for (item of items.controls; track item; let i = $index) {
            <div class="item-row" [formGroupName]="i">
              <input
                formControlName="medicineId"
                type="number"
                placeholder="Medicine ID"
                [attr.aria-label]="'Medicine ID, item ' + (i + 1)"
              />
              <input
                formControlName="quantity"
                type="number"
                min="1"
                placeholder="Qty"
                [attr.aria-label]="'Quantity, item ' + (i + 1)"
              />
              <button
                type="button"
                class="remove-btn"
                (click)="removeItem(i)"
                [attr.aria-label]="'Remove item ' + (i + 1)"
              >
                ✕
              </button>
            </div>
          }
        </div>
        <button type="button" class="add-btn" (click)="addItem()">+ Add Item</button>
        <div class="form-actions">
          <a routerLink="/stores" class="btn btn-cancel">Cancel</a>
          <button type="submit" class="btn btn-primary" [disabled]="saving()">Place Order</button>
        </div>
      </form>
    </div>
  `,
  styles: [
    `
      .form-page {
        max-width: 640px;
        margin: 0 auto;
      }
      .back-link {
        display: inline-block;
        margin-bottom: 0.75rem;
        color: #667eea;
        text-decoration: none;
      }
      h1 {
        margin: 0 0 1.5rem;
      }
      h3 {
        margin: 1rem 0 0.75rem;
      }
      .form-card {
        background: #fff;
        border-radius: 12px;
        padding: 2rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
      }
      .form-group {
        margin-bottom: 1.25rem;
        display: flex;
        flex-direction: column;
        label {
          font-weight: 500;
          margin-bottom: 0.35rem;
        }
        input {
          padding: 0.6rem 0.9rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          &:focus {
            border-color: #667eea;
            outline: none;
          }
        }
      }
      .item-row {
        display: flex;
        gap: 0.75rem;
        margin-bottom: 0.75rem;
        align-items: center;
        input {
          flex: 1;
          padding: 0.6rem 0.9rem;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
        }
      }
      .remove-btn {
        background: none;
        border: none;
        color: #e53e3e;
        cursor: pointer;
        font-size: 1.1rem;
      }
      .add-btn {
        background: none;
        border: 1px dashed #667eea;
        color: #667eea;
        padding: 0.5rem 1rem;
        border-radius: 8px;
        cursor: pointer;
        font-size: 0.9rem;
        width: 100%;
        margin-bottom: 1rem;
      }
      .form-actions {
        display: flex;
        justify-content: flex-end;
        gap: 0.75rem;
      }
      .btn {
        padding: 0.55rem 1.25rem;
        border: none;
        border-radius: 8px;
        font-weight: 600;
        cursor: pointer;
        text-decoration: none;
        &-primary {
          background: #667eea;
          color: #fff;
          &:disabled {
            opacity: 0.6;
          }
        }
        &-cancel {
          background: #edf2f7;
          color: #555;
        }
      }
    `,
  ],
})
export class OrderFormComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly storeService = inject(StoreService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notify = inject(NotificationService);

  private readonly storeId = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly form = this.fb.group({
    petOwnerId: this.fb.control<number | null>(null, Validators.required),
    items: this.fb.array([this.createItem()]),
  });
  protected readonly saving = signal(false);

  protected get items() {
    return this.form.controls.items;
  }

  private createItem() {
    return this.fb.group({
      medicineId: this.fb.control<number | null>(null, Validators.required),
      quantity: [1, [Validators.required, Validators.min(1)]],
    });
  }

  protected addItem(): void {
    this.items.push(this.createItem());
  }

  protected removeItem(i: number): void {
    if (this.items.length > 1) this.items.removeAt(i);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const request: CreateOrderRequest = {
      storeId: this.storeId,
      petOwnerId: v.petOwnerId ?? 0,
      items: v.items.map((i) => ({ medicineId: i.medicineId ?? 0, quantity: i.quantity })),
    };
    this.saving.set(true);
    this.storeService.createOrder(request).subscribe({
      next: () => {
        this.notify.success('Order placed!');
        this.router.navigate(['/stores']);
      },
      error: () => this.saving.set(false),
    });
  }
}
