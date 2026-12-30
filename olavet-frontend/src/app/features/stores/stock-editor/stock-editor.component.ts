import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import { InventoryItem, MedicineOption } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { StoreService } from '../../../core/services/store.service';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { PickerComponent, PickerOption } from '../../../shared/components/picker/picker.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { Drafts, amountText, changesText, parseAmount, priceProblem } from '../../../shared/drafts';
import { LOW_STOCK, medicineLabel } from '../../../shared/medicine';
import { formatMoney } from '../../../shared/pipes/money.pipe';
import { plural } from '../../../shared/pipes/plural.pipe';
import { UnsavedChanges } from '../../../shared/unsaved-changes';
import { urlFilters } from '../../../shared/url-filters';

interface Draft {
  /** As typed; undefined when nobody touched it, so that it follows the stock when an order comes in. */
  quantity?: string;
  /** As typed. Empty: what the catalogue charges. */
  price?: string;
  /** How many there were when the change was begun; null for a medicine that was new here. */
  base: number | null;
  /** A medicine to add. */
  option?: MedicineOption;
  refusal?: string;
}

const count = (quantity: number): string => quantity.toLocaleString('en');

function quantityProblem(quantity: number | null): string {
  if (quantity === null) return 'Enter how many there are';
  if (!Number.isInteger(quantity)) return 'Enter a whole number';
  return quantity > 100_000 ? 'Enter 100,000 at most' : '';
}

/** What orders did to the stock since the change was begun: "2 were sold meanwhile, 14 are left". */
function news(base: number | null, now: number): string {
  if (base === now) return '';
  if (base === null) return `Somebody has added it meanwhile, with ${count(now)} in stock`;
  if (now > base) return `The stock went up meanwhile, to ${count(now)}`;
  const sold = base - now;
  const left = now ? `${count(now)} ${now === 1 ? 'is' : 'are'} left` : 'none are left';
  return `${count(sold)} ${sold === 1 ? 'was' : 'were'} sold meanwhile, ${left}`;
}

/** What a pharmacy has and what it charges: for its manager and admins. */
@Component({
  selector: 'app-stock-editor',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, PickerComponent, SearchBoxComponent],
  templateUrl: './stock-editor.component.html',
  styleUrl: './stock-editor.component.scss',
  host: { tabindex: '-1' },
})
export class StockEditorComponent {
  private readonly stores = inject(StoreService);
  private readonly notify = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  readonly storeId = input.required<number>();
  readonly inventory = input.required<InventoryItem[]>();
  /** The stock changed under the editor (an order came in): the page should load it again, and keep the editor. */
  readonly stale = output<void>();

  /** What the page loaded; saved medicines replace theirs. */
  protected readonly items = linkedSignal(() => this.inventory());
  protected readonly drafts = new Drafts<Draft>();

  protected readonly filters = urlFilters({ search: '', low: '' });
  protected readonly filtered = computed(() => !!(this.filters.value().search || this.isLowOnly()));
  protected readonly isLowOnly = computed(() => this.filters.value().low === 'yes');
  protected readonly lowCount = computed(
    () => this.items().filter((item) => item.quantity < LOW_STOCK).length,
  );
  private readonly searchBox = viewChild(SearchBoxComponent);

  private readonly rows = computed(() =>
    this.items().map((item) =>
      this.row(item.medicineId, item, this.drafts.all().get(item.medicineId)),
    ),
  );
  /** Medicines to add, the latest first: on top whatever the filters say. */
  private readonly additions = computed(() => {
    const stocked = new Set(this.items().map((item) => item.medicineId));
    return [...this.drafts.all()]
      .flatMap(([id, draft]) =>
        draft.option && !stocked.has(id) ? this.row(id, draft.option, draft) : [],
      )
      .reverse();
  });
  protected readonly shown = computed(() => {
    const term = this.filters.value().search.trim().toLowerCase();
    return [
      ...this.additions(),
      ...this.rows().filter(
        ({ thing, stored }) =>
          thing.medicineName.toLowerCase().includes(term) &&
          (!this.isLowOnly() || stored! < LOW_STOCK),
      ),
    ];
  });
  private readonly changes = computed(() =>
    [...this.additions(), ...this.rows()].filter((row) => row.changed),
  );
  protected readonly summary = computed(() => changesText(this.changes()));
  protected readonly someHidden = computed(() => {
    const shown = new Set(this.shown().map((row) => row.id));
    return this.changes().some((row) => !shown.has(row.id));
  });

  protected readonly adding = signal(false);
  protected readonly nothingToAdd = signal(false);
  protected readonly find = (text: string): Observable<PickerOption<MedicineOption>[]> =>
    this.stores.getMedicinesToAdd(this.storeId(), text).pipe(
      tap((options) => this.nothingToAdd.set(!text && !options.length)),
      map((options) =>
        options
          .filter((option) => !this.drafts.all().has(option.medicineId))
          .map((option) => ({
            id: option.medicineId,
            name: medicineLabel(option),
            detail: [option.manufacturer, formatMoney(option.listPrice)].filter(Boolean).join(', '),
            item: option,
          })),
      ),
    );

  protected readonly amountText = amountText;

  constructor() {
    inject(UnsavedChanges).watch(computed(() => this.changes().length > 0));
  }

  private row(id: number, thing: InventoryItem | MedicineOption, draft: Draft | undefined) {
    const item = 'quantity' in thing ? thing : null;
    const stored = item?.quantity ?? null;
    const ownPrice = item && item.price !== item.listPrice ? item.price : null;
    const quantityText = draft?.quantity ?? (stored === null ? '' : count(stored));
    const priceText = draft?.price ?? amountText(ownPrice);
    const quantity = parseAmount(quantityText);
    const typedPrice = parseAmount(priceText);
    const price = typedPrice === thing.listPrice ? null : typedPrice; // as the API stores it
    const changed = !item || quantity !== stored || price !== ownPrice;

    const badQuantity = quantityProblem(quantity);
    const badPrice = priceProblem(price);
    const problem = badQuantity || badPrice;
    const quiet = this.drafts.typingIn() === id;
    const meanwhile = item && draft && changed ? news(draft.base, item.quantity) : '';
    return {
      id,
      thing,
      name: medicineLabel(thing),
      isNew: !item,
      stored,
      draft: draft ?? { base: stored },
      quantityText,
      priceText,
      quantity,
      price,
      changed,
      problem,
      badQuantity: !quiet && !!badQuantity,
      badPrice: !quiet && !!badPrice,
      isNews: !!meanwhile && (quiet || !problem),
      complaint: (quiet ? '' : problem) || meanwhile || (draft?.refusal ?? ''),
      stockNote:
        stored === null
          ? ''
          : quantity !== stored
            ? `was ${count(stored)}`
            : stored === 0
              ? 'sold out'
              : stored < LOW_STOCK
                ? 'low'
                : '',
      priceNote:
        ownPrice !== null && price !== ownPrice
          ? `was ${formatMoney(ownPrice)}`
          : price === null
            ? ''
            : `catalogue ${formatMoney(thing.listPrice)}`,
    };
  }

  protected edit(id: number, draft: Draft, change: Partial<Draft>): void {
    this.drafts.set(id, { ...draft, ...change, refusal: undefined });
  }

  /** A medicine from the catalogue, counted before anyone can order it. */
  protected add(picked: PickerOption | null): void {
    if (!picked) return;
    const option = picked.item as MedicineOption;
    this.adding.set(false);
    this.drafts.set(option.medicineId, { base: null, option });
    this.drafts.typingIn.set(option.medicineId);
    this.focus(`#stock-${option.medicineId}`);
  }
  protected toggleAdding(): void {
    this.adding.update((adding) => !adding);
    if (this.adding()) this.focus('#medicine-to-add');
  }
  protected remove(id: number): void {
    this.drafts.drop(id);
    this.focus('.add');
  }
  protected showAll(): void {
    this.searchBox()?.clear();
    this.filters.set({ search: '', low: '' });
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (this.changes().some((row) => row.problem) && this.someHidden()) this.showAll();
    let outdated = false;
    this.drafts.save(
      this.changes(),
      ({ id, quantity, stored, price }) =>
        this.stores
          .updateInventory(this.storeId(), id, {
            quantity: quantity!,
            expectedQuantity: stored,
            price,
          })
          .pipe(
            tap({
              next: (saved) =>
                this.items.update((all) =>
                  [...all.filter((item) => item.medicineId !== id), saved].sort((a, b) =>
                    a.medicineName.localeCompare(b.medicineName),
                  ),
                ),
              error: ({ status }) => (outdated ||= status === 409),
            }),
          ),
      (saved, refused) => {
        if (outdated) this.stale.emit();
        if (refused || !saved.length) return;
        this.notify.success(
          `${saved.length > 1 ? plural(saved.length, 'medicine') : saved[0].name} saved`,
        );
      },
    );
  }

  private focus(selector: string): void {
    afterNextRender(() => this.host.querySelector<HTMLElement>(selector)?.focus(), {
      injector: this.injector,
    });
  }
}
