import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Observable, catchError, map, of, switchMap, tap } from 'rxjs';
import { CatalogueQuery, CatalogueService } from '../../../core/services/catalogue.service';
import { PagedResult } from '../../../core/models';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { IconComponent } from '../../../shared/components/icon/icon.component';

type Kind = 'medicines' | 'lab-tests';

/** One line of either list. */
interface Row {
  id: number;
  name: string;
  /** Strength of a medicine. */
  extra: string;
  type: string;
  detail: string;
  price: number;
  isActive: boolean;
}

/** The shared catalogue: medicines on one tab, lab tests on the other (admins only). */
@Component({
  selector: 'app-catalogue-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterLinkActive,
    EmptyStateComponent,
    LoadingSpinnerComponent,
    PaginationComponent,
    SearchBoxComponent,
    MoneyPipe,
    IconComponent,
  ],
  templateUrl: './catalogue-list.component.html',
})
export class CatalogueListComponent {
  private readonly catalogue = inject(CatalogueService);

  /** From the route's data. */
  readonly kind = input.required<Kind>();
  protected readonly isMedicines = computed(() => this.kind() === 'medicines');

  protected readonly pageSize = 20;
  protected readonly search = signal('');
  protected readonly includeRetired = signal(false);
  protected readonly currentPage = signal(1);
  protected readonly loading = signal(true);
  protected readonly result = signal<PagedResult<Row> | null>(null);

  constructor() {
    toObservable(
      computed(() => ({
        kind: this.kind(),
        query: {
          page: this.currentPage(),
          pageSize: this.pageSize,
          search: this.search(),
          includeRetired: this.includeRetired() || undefined,
        },
      })),
    )
      .pipe(
        tap(() => this.loading.set(true)),
        // The error interceptor has shown a toast; fall back to the empty state.
        switchMap(({ kind, query }) => this.fetch(kind, query).pipe(catchError(() => of(null)))),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.result.set(result);
        this.loading.set(false);
      });
  }

  protected onSearch(term: string): void {
    this.search.set(term.trim());
    this.currentPage.set(1);
  }

  protected toggleRetired(): void {
    this.includeRetired.update((v) => !v);
    this.currentPage.set(1);
  }

  private fetch(kind: Kind, query: CatalogueQuery): Observable<PagedResult<Row>> {
    return kind === 'medicines'
      ? this.catalogue.getMedicines(query).pipe(
          map((page) => ({
            ...page,
            items: page.items.map((m) => ({
              id: m.medicineId,
              name: m.medicineName,
              extra: m.mg ? `${m.mg} mg` : '',
              type: m.medicineType ?? '',
              detail: m.requiresPrescription ? 'Required' : 'Not required',
              price: m.price,
              isActive: m.isActive,
            })),
          })),
        )
      : this.catalogue.getLabTests(query).pipe(
          map((page) => ({
            ...page,
            items: page.items.map((t) => ({
              id: t.labTestId,
              name: t.labTestName,
              extra: '',
              type: t.labTestType ?? '',
              detail: t.turnaroundTimeHours ? `${t.turnaroundTimeHours} h` : '',
              price: t.testFee,
              isActive: t.isActive,
            })),
          })),
        );
  }
}
