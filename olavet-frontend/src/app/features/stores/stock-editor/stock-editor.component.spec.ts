import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { StockEditorComponent, draftProblem } from './stock-editor.component';
import { InventoryItem } from '../../../core/models';

const item = (medicineId: number, medicineName: string, quantity: number): InventoryItem => ({
  inventoryId: medicineId,
  medicineId,
  medicineName,
  price: 500,
  listPrice: 500,
  quantity,
  requiresPrescription: false,
});

describe('draftProblem', () => {
  it('accepts whole quantities and an empty or two-decimal price', () => {
    expect(draftProblem({ quantity: '0', price: '' })).toBe('');
    expect(draftProblem({ quantity: '12', price: '1.15' })).toBe('');
  });

  it('refuses what the API would', () => {
    expect(draftProblem({ quantity: '', price: '' })).toContain('whole number');
    expect(draftProblem({ quantity: '1.5', price: '' })).toContain('whole number');
    expect(draftProblem({ quantity: '1', price: '0' })).toContain('more than 0');
    expect(draftProblem({ quantity: '1', price: '10.005' })).toContain('two decimals');
  });
});

describe('StockEditorComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [StockEditorComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function editQuantity(value: string) {
    const fixture = TestBed.createComponent(StockEditorComponent);
    fixture.componentRef.setInput('storeId', 3);
    fixture.componentRef.setInput('inventory', [item(1, 'Amoxi', 20), item(2, 'Zyrtec', 4)]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('[aria-label="Stock of Amoxi"]')!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    return { fixture, el };
  }

  it('saves the new quantity along with the one that was on screen', async () => {
    const { fixture, el } = await editQuantity('25');
    el.querySelector<HTMLButtonElement>('[aria-label="Save Amoxi"]')!.click();

    const request = http.expectOne('/api/stores/3/inventory/1');
    expect(request.request.body).toEqual({ quantity: 25, expectedQuantity: 20, price: null });
    request.flush({ ...item(1, 'Amoxi', 25) });
    await fixture.whenStable();

    expect(el.querySelector('[aria-label="Save Amoxi"]')).toBeNull();
  });

  it('asks the page to reload when orders changed the stock meanwhile', async () => {
    const { fixture, el } = await editQuantity('25');
    let stale = false;
    fixture.componentInstance.stale.subscribe(() => (stale = true));
    el.querySelector<HTMLButtonElement>('[aria-label="Save Amoxi"]')!.click();
    http
      .expectOne('/api/stores/3/inventory/1')
      .flush({ detail: 'The stock is now 18.' }, { status: 409, statusText: 'Conflict' });

    expect(stale).toBe(true);
  });

  it('does not offer to save an impossible quantity', async () => {
    const { el } = await editQuantity('-1');

    expect(el.querySelector<HTMLButtonElement>('[aria-label="Save Amoxi"]')!.disabled).toBe(true);
    expect(el.textContent).toContain('whole number');
  });
});
