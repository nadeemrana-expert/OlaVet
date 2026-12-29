import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { CatalogueListComponent } from './catalogue-list.component';

const page = (items: unknown[]) => ({ items, totalCount: items.length, page: 1, totalPages: 1 });

describe('CatalogueListComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CatalogueListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('hides retired items until asked, then marks them', async () => {
    const fixture = TestBed.createComponent(CatalogueListComponent);
    fixture.componentRef.setInput('kind', 'medicines');
    await fixture.whenStable();
    const first = http.expectOne((r) => r.url === '/api/catalogue/medicines');
    expect(first.request.params.has('includeRetired')).toBe(false);
    first.flush(page([]));
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLInputElement>('.toolbar input[type=checkbox]')!.click();
    await fixture.whenStable();
    const second = http.expectOne((r) => r.params.get('includeRetired') === 'true');
    second.flush(page([{ medicineId: 1, medicineName: 'Oldmed', price: 100, isActive: false }]));
    await fixture.whenStable();

    expect(el.textContent).toContain('Oldmed');
    expect(el.textContent).toContain('Retired');
  });

  it('lists lab tests with their fee on the other tab', async () => {
    const fixture = TestBed.createComponent(CatalogueListComponent);
    fixture.componentRef.setInput('kind', 'lab-tests');
    await fixture.whenStable();
    http
      .expectOne((r) => r.url === '/api/catalogue/lab-tests')
      .flush(page([{ labTestId: 1, labTestName: 'CBC', testFee: 1500, isActive: true }]));
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('1,500');
  });
});
