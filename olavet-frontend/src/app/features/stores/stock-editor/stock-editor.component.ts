import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap } from 'rxjs';
import { StoreService } from '../../../core/services/store.service';
import { NotificationService } from '../../../core/services/notification.service';
import { InventoryItem, MedicineOption } from '../../../core/models';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';

/** Matches the API's limits (UpdateInventoryValidator). */
const MAX_QUANTITY = 100_000;
const MAX_PRICE = 1_000_000;
export const LOW_STOCK = 10;

interface Draft {
  quantity: string;
  /** Empty: sell at the catalogue price. */
  price: string;
}

/** What is wrong with a draft, or '' when it can be saved. */
export function draftProblem(draft: Draft): string {
  const quantity = Number(draft.quantity);
  if (draft.quantity.trim() === '' || !Number.isInteger(quantity) || quantity < 0) {
    return 'The quantity must be a whole number, 0 or more.';
  }
  if (quantity > MAX_QUANTITY) return 'The quantity can be at most 100,000.';
  if (draft.price.trim() === '') return '';
  const price = Number(draft.price);
  if (!(price > 0) || price > MAX_PRICE) return 'The price must be more than 0.';
  return Math.abs(Math.round(price * 100) - price * 100) > 1e-6
    ? 'The price can have at most two decimals.'
    : '';
}

/** A pharmacy's stock as its manager edits it: quantity and price per medicine, and adding from the catalogue. */
@Component({
  selector: 'app-stock-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SearchBoxComponent, MoneyPipe, IconComponent],
  templateUrl: './stock-editor.component.html',
  styleUrl: './stock-editor.component.scss',
})
export class StockEditorComponent {
  private readonly stores = inject(StoreService);
  private readonly notify = inject(NotificationService);

  readonly storeId = input.required<number>();
  readonly inventory = input.required<InventoryItem[]>();
  /** The stock changed under the editor (an order came in): the page should load it again. */
  readonly stale = output<void>();

  protected readonly lowStock = LOW_STOCK;
  /** Starts as what the page loaded; saved rows replace theirs. */
  protected readonly items = linkedSignal(() => this.inventory());
  private readonly drafts = signal<Partial<Record<number, Draft>>>({});
  protected readonly saving = signal<number | null>(null);

  protected readonly filter = signal('');
  protected readonly lowOnly = signal(false);
  protected readonly lowCount = computed(
    () => this.items().filter((i) => i.quantity < LOW_STOCK).length,
  );
  protected readonly rows = computed(() => {
    const term = this.filter().trim().toLowerCase();
    return this.items()
      .filter((i) => !this.lowOnly() || i.quantity < LOW_STOCK)
      .filter((i) => i.medicineName.toLowerCase().includes(term))
      .map((item) => {
        const saved = this.saved(item);
        const draft = this.drafts()[item.medicineId] ?? saved;
        const changed = draft.quantity !== saved.quantity || draft.price !== saved.price;
        return { item, draft, changed, problem: changed ? draftProblem(draft) : '' };
      });
  });

  // Adding from the catalogue
  protected readonly adding = signal(false);
  protected readonly search = signal('');
  private readonly additions = signal(0);
  protected readonly options = signal<MedicineOption[]>([]);

  constructor() {
    toObservable(
      computed(() => ({ open: this.adding(), term: this.search(), added: this.additions() })),
    )
      .pipe(
        switchMap(({ open, term }) =>
          open
            ? this.stores
                .getMedicinesToAdd(this.storeId(), term.trim())
                .pipe(catchError(() => of<MedicineOption[]>([])))
            : of<MedicineOption[]>([]),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((options) => this.options.set(options));
  }

  protected edit(item: InventoryItem, change: Partial<Draft>): void {
    this.drafts.update((drafts) => ({
      ...drafts,
      [item.medicineId]: { ...(drafts[item.medicineId] ?? this.saved(item)), ...change },
    }));
  }

  protected save(item: InventoryItem, draft: Draft): void {
    if (draftProblem(draft) || this.saving() !== null) return;
    this.saving.set(item.medicineId);
    this.stores
      .updateInventory(this.storeId(), item.medicineId, {
        quantity: Number(draft.quantity),
        expectedQuantity: item.quantity,
        price: draft.price.trim() === '' ? null : Number(draft.price),
      })
      .subscribe({
        next: (saved) => {
          this.items.update((all) =>
            all.map((i) => (i.medicineId === saved.medicineId ? saved : i)),
          );
          this.forget(item.medicineId);
          this.notify.success(`${item.medicineName} saved`);
        },
        error: (e: HttpErrorResponse) => this.failed(e, item.medicineId),
      });
  }

  /** New medicines start at zero, so nothing can be ordered before the manager has counted them. */
  protected add(option: MedicineOption): void {
    if (this.saving() !== null) return;
    this.saving.set(option.medicineId);
    this.stores
      .updateInventory(this.storeId(), option.medicineId, {
        quantity: 0,
        expectedQuantity: null,
        price: null,
      })
      .subscribe({
        next: (added) => {
          this.items.update((all) =>
            [...all, added].sort((a, b) => a.medicineName.localeCompare(b.medicineName)),
          );
          this.saving.set(null);
          this.additions.update((n) => n + 1);
          this.filter.set('');
          this.notify.success(`${option.medicineName} added`, 'Now set how many you have.');
        },
        error: (e: HttpErrorResponse) => this.failed(e, option.medicineId),
      });
  }

  /** The error interceptor has shown why. On a conflict the numbers here are out of date. */
  private failed(error: HttpErrorResponse, medicineId: number): void {
    this.saving.set(null);
    if (error.status === 409) {
      this.forget(medicineId);
      this.stale.emit();
    }
  }

  private forget(medicineId: number): void {
    this.saving.set(null);
    this.drafts.update(({ [medicineId]: _done, ...rest }) => rest);
  }

  private saved(item: InventoryItem): Draft {
    return {
      quantity: String(item.quantity),
      price: item.price === item.listPrice ? '' : String(item.price),
    };
  }
}
