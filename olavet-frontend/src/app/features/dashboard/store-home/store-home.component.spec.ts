import { MedicineOrderSummary, OrderStatus } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';
import { StoreHomeComponent } from './store-home.component';

const order = (id: number, status: OrderStatus, daysAgo = 0) =>
  ({
    medicineOrderId: id,
    orderDateTime: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
    totalAmount: 900,
    status,
    owner: { petOwnerId: 1, ownerName: 'Ann Owner' },
    items: [{ medicineName: 'Doxycycline', mg: 100, quantity: 2 }],
  }) as MedicineOrderSummary;
const stock = (medicineName: string, quantity: number) => ({
  medicineId: quantity,
  medicineName,
  quantity,
});

describe('StoreHomeComponent', () => {
  async function open(orders: MedicineOrderSummary[]) {
    const page = await TestPage.open(StoreHomeComponent, {
      role: 'StoreManager',
      session: { storeId: 2 },
    });
    await page.answer('/orders', pageOf(orders), { open: 'true' });
    await page.answer('/stores/2/inventory', {
      inventory: [stock('Omeprazole', 40), stock('Meloxicam', 3), stock('Apoquel', 0)],
    });
    page.http.verify();
    return page;
  }

  it('groups the open orders by what is next, and moves one on', async () => {
    const page = await open([order(7, 'Dispatched'), order(5, 'Pending'), order(6, 'Confirmed')]);
    expect(page.text).toContain('3 orders to deliver');
    expect(page.all('.section h2')).toEqual(['To confirm', 'To pack', 'On the way']);
    expect(page.all('.end')).toEqual([
      'Confirm order 5',
      'Dispatch order 6',
      'Mark delivered order 7',
    ]);

    await page.press('Dispatch');
    const change = page.request('/orders/6/status');
    expect(change.request.body).toEqual({ status: 'Dispatched' });
    change.flush({});
    await page.settle();
    await page.answer('/orders', pageOf([order(6, 'Dispatched')]));
    expect(page.all('.section h2')).toEqual(['On the way']);
    expect(page.all('.end')).toEqual(['Mark delivered order 6']);
  });

  it('says how many have waited too long, and lists every medicine that is still in the shop', async () => {
    const page = await open([
      order(5, 'Pending', 4),
      order(6, 'Confirmed'),
      order(7, 'Dispatched'),
    ]);
    expect(page.text).toContain('3 orders to deliver, 1 late');
    expect(page.all('.item')).toEqual(['2 × Doxycycline 100 mg', '2 × Doxycycline 100 mg']);
  });

  it('lists what runs low, the emptiest first', async () => {
    const page = await open([]);
    expect(page.all('.low li')).toEqual(['Apoquel Sold out', 'Meloxicam 3 left']);
    expect(page.text).toContain('Every order is delivered');
  });
});
