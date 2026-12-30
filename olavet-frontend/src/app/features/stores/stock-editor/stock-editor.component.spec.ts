import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestPage, textOf } from '../../../../testing';
import { InventoryItem } from '../../../core/models';
import { StockEditorComponent } from './stock-editor.component';

const item = (
  medicineId: number,
  medicineName: string,
  quantity: number,
  price = 500,
): InventoryItem => ({
  inventoryId: medicineId,
  medicineId,
  medicineName,
  price,
  listPrice: 500,
  quantity,
  requiresPrescription: false,
});

const inventory = signal<InventoryItem[]>([]);
let staleCount = 0;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [StockEditorComponent],
  template: `<app-stock-editor [storeId]="3" [inventory]="inventory()" (stale)="onStale()" />`,
})
class PageComponent {
  protected readonly inventory = inventory;
  protected onStale(): void {
    staleCount++;
  }
}

async function open(items = [item(1, 'Amoxi', 20), item(2, 'Zyrtec', 4, 450)], at = '/page') {
  inventory.set(items);
  staleCount = 0;
  return TestPage.open(PageComponent, { role: 'StoreManager', at });
}

const field = (page: TestPage, label: string) =>
  page.screen.querySelector<HTMLInputElement>(`[aria-label="${label}"]`)!;

async function type(page: TestPage, label: string, value: string): Promise<void> {
  const input = field(page, label);
  input.value = value;
  input.dispatchEvent(new Event('input'));
  await page.settle();
}
const names = (page: TestPage) => page.all('tbody td:first-child');

async function refuse(page: TestPage, path: string, detail: string): Promise<void> {
  page.request(path).flush({ detail }, { status: 409, statusText: 'Conflict' });
  await page.settle();
}

describe('StockEditorComponent', () => {
  it('saves each change along with the stock that was on screen', async () => {
    const page = await open();
    await type(page, 'In stock: Amoxi', '25');
    await type(page, 'Price of Zyrtec (Rs)', '');
    expect(page.text).toContain('was 20');
    expect(page.text).toContain('2 changes');

    await page.press('Save');
    const amoxi = page.request('/stores/3/inventory/1');
    const zyrtec = page.request('/stores/3/inventory/2');
    expect(amoxi.request.body).toEqual({ quantity: 25, expectedQuantity: 20, price: null });
    expect(zyrtec.request.body).toEqual({ quantity: 4, expectedQuantity: 4, price: null });
    amoxi.flush(item(1, 'Amoxi', 25));
    zyrtec.flush(item(2, 'Zyrtec', 4));
    await page.settle();

    expect(page.screen.querySelector('.save-bar')).toBeNull();
    expect(field(page, 'In stock: Amoxi').value).toBe('25');
  });

  it('says what was sold meanwhile, and keeps what was typed', async () => {
    const page = await open();
    await type(page, 'In stock: Amoxi', '25');
    await page.press('Save');
    await refuse(page, '/stores/3/inventory/1', 'The stock of Amoxi is now 18.');
    expect(staleCount).toBe(1);
    expect(page.all('.error')).toEqual(['The stock of Amoxi is now 18.']);

    inventory.set([item(1, 'Amoxi', 18), item(2, 'Zyrtec', 4)]);
    await page.settle();
    expect(page.all('.error')).toEqual(['2 were sold meanwhile, 18 are left']);
    expect(field(page, 'In stock: Amoxi').value).toBe('25');

    await page.press('Save');
    const { request } = page.request('/stores/3/inventory/1');
    expect(request.body).toEqual({ quantity: 25, expectedQuantity: 18, price: null });
  });

  it('does not bring back what was sold while only the price was changed', async () => {
    const page = await open();
    await type(page, 'Price of Amoxi (Rs)', '480');
    inventory.set([item(1, 'Amoxi', 18)]);
    await page.settle();

    await page.press('Save');
    const { request } = page.request('/stores/3/inventory/1');
    expect(request.body).toEqual({ quantity: 18, expectedQuantity: 18, price: 480 });
  });

  it('does not send an impossible quantity or price', async () => {
    const page = await open();
    for (const [quantity, reason] of [
      ['-1', 'whole number'],
      ['1.5', 'whole number'],
      ['', 'how many'],
      ['100001', '100,000 at most'],
    ]) {
      await type(page, 'In stock: Amoxi', quantity);
      expect(page.all('.error').join()).toContain(reason);
    }
    await type(page, 'In stock: Amoxi', '20');
    await type(page, 'Price of Amoxi (Rs)', '0');
    expect(page.text).toContain('Check 1 change');

    await page.press('Save');
    page.http.verify();
    expect(document.activeElement).toBe(field(page, 'Price of Amoxi (Rs)'));
  });

  it('shows what runs low, and never hides a change without saying so', async () => {
    const page = await open(undefined, '/page?low=yes');
    expect(page.text).toContain('Running low (1)');
    expect(names(page)).toEqual(['Zyrtec']);
    await type(page, 'In stock: Zyrtec', '40');
    expect(names(page)).toEqual(['Zyrtec']); // by what is saved, so it doesn't vanish

    page.screen.querySelector<HTMLInputElement>('.choice input')!.click();
    await page.settle();
    await type(page, 'In stock: Amoxi', '25');
    page.screen.querySelector<HTMLInputElement>('.choice input')!.click();
    await page.settle();
    expect(names(page)).toEqual(['Zyrtec']);
    await page.press('Show all');
    expect(names(page)).toEqual(['Amoxi', 'Zyrtec']);
  });

  it('adds a medicine from the catalogue once it is counted', async () => {
    const page = await open();
    await page.press('Add a medicine');
    const search = page.screen.querySelector<HTMLInputElement>('#medicine-to-add')!;
    search.dispatchEvent(new Event('focus'));
    await page.settle();
    const option = { medicineId: 9, medicineName: 'Meloxicam', mg: 1, listPrice: 290 };
    await page.answer('/stores/3/medicines-to-add', [{ ...option, requiresPrescription: true }]);
    page.screen.querySelector<HTMLElement>('[role=option]')!.click();
    await page.settle();
    expect(names(page)[0]).toContain('Meloxicam 1 mg');
    expect(document.activeElement).toBe(page.screen.querySelector('#stock-9'));

    await page.press('Save');
    expect(page.all('.error')).toEqual(['Enter how many there are']);
    page.screen.querySelector<HTMLInputElement>('#stock-9')!.value = '30';
    page.screen.querySelector('#stock-9')!.dispatchEvent(new Event('input'));
    await page.settle();
    await page.press('Save');
    const request = page.request('/stores/3/inventory/9');
    expect(request.request.body).toEqual({ quantity: 30, expectedQuantity: null, price: null });
    request.flush({ ...item(9, 'Meloxicam', 30, 290), listPrice: 290 });
    await page.settle();
    expect(names(page).map((name) => name.split(' ')[0])).toEqual(['Amoxi', 'Meloxicam', 'Zyrtec']);
  });

  it('says why there is nothing to see', async () => {
    const empty = await open([]);
    expect(textOf(empty.screen)).toContain('No medicines yet');
  });
});
