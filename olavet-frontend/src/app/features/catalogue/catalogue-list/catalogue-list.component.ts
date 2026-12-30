import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive } from '@angular/router';
import { Observable, map } from 'rxjs';
import { CatalogueLabTest, CatalogueMedicine, PagedResult } from '../../../core/models';
import { CatalogueQuery, CatalogueService } from '../../../core/services/catalogue.service';
import { EmptyStateComponent } from '../../../shared/components/empty-state/empty-state.component';
import { IconComponent } from '../../../shared/components/icon/icon.component';
import { LoadStateComponent } from '../../../shared/components/load-state/load-state.component';
import { PaginationComponent } from '../../../shared/components/pagination/pagination.component';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { StatusComponent } from '../../../shared/components/status/status.component';
import { load } from '../../../shared/load';
import { medicineLabel } from '../../../shared/medicine';
import { MoneyPipe } from '../../../shared/pipes/money.pipe';
import { plural } from '../../../shared/pipes/plural.pipe';
import { urlFilters } from '../../../shared/url-filters';

/** One line of either list. */
interface Row {
  id: number;
  name: string;
  /** Under `headings`; empty where there is nothing to say. */
  cells: string[];
  price: number;
  isActive: boolean;
}

/** What pharmacies can sell and labs can test, each on its own tab (admins only). */
@Component({
  selector: 'app-catalogue-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterLinkActive,
    EmptyStateComponent,
    IconComponent,
    LoadStateComponent,
    PaginationComponent,
    SearchBoxComponent,
    StatusComponent,
    MoneyPipe,
  ],
  templateUrl: './catalogue-list.component.html',
  styleUrl: './catalogue-list.component.scss',
})
export class CatalogueListComponent {
  private readonly catalogue = inject(CatalogueService);

  /** The tab is the last part of the address. */
  protected readonly isMedicines = inject(ActivatedRoute).snapshot.url.at(-1)?.path === 'medicines';
  protected readonly headings = this.isMedicines
    ? ['Type', 'Maker', 'Prescription']
    : ['Type', 'Results in'];

  protected readonly filters = urlFilters({ search: '', retired: '', page: 1 });
  protected readonly list = load(
    () => this.filters.value(),
    ({ search, retired, page }): Observable<PagedResult<Row>> => {
      const query: CatalogueQuery = {
        page,
        pageSize: 20,
        search,
        includeRetired: retired ? true : undefined,
      };
      return this.isMedicines
        ? this.catalogue
            .getMedicines(query)
            .pipe(map((page) => ({ ...page, items: page.items.map(medicineRow) })))
        : this.catalogue
            .getLabTests(query)
            .pipe(map((page) => ({ ...page, items: page.items.map(testRow) })));
    },
  );
}

const medicineRow = (m: CatalogueMedicine): Row => ({
  id: m.medicineId,
  name: medicineLabel(m),
  cells: [m.medicineType ?? '', m.manufacturer ?? '', m.requiresPrescription ? 'Needed' : ''],
  price: m.price,
  isActive: m.isActive,
});

const testRow = (t: CatalogueLabTest): Row => ({
  id: t.labTestId,
  name: t.labTestName,
  cells: [t.labTestType ?? '', t.turnaroundTimeHours ? plural(t.turnaroundTimeHours, 'hour') : ''],
  price: t.testFee,
  isActive: t.isActive,
});
