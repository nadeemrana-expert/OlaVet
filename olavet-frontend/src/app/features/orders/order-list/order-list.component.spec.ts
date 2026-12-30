import { OrderListComponent } from './order-list.component';
import { MedicineOrderSummary } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';

const order: MedicineOrderSummary = {
  medicineOrderId: 5,
  orderDateTime: new Date().toISOString(),
  totalAmount: 1200,
  status: 'Pending',
  deliveryAddress: '12 Mall Road',
  store: { storeId: 3, storeName: 'Care Pharmacy' },
  owner: { petOwnerId: 8, ownerName: 'Ann Owner' },
  items: [
    {
      orderDetailId: 1,
      medicineId: 4,
      medicineName: 'Amoxicillin',
      quantity: 2,
      unitPrice: 600,
      subtotal: 1200,
    },
  ],
};

describe('OrderListComponent', () => {
  const open = (role: string, at = '/orders') => TestPage.open(OrderListComponent, { role, at });

  it("starts with an owner's open orders, and keeps the history in the address", async () => {
    const page = await open('PetOwner');
    expect(await page.answer('/orders', pageOf([order]))).toEqual({
      open: 'true',
      page: '1',
      pageSize: '20',
    });
    expect(page.all('.end')).toEqual(['Unconfirmed']);
    expect(page.screen.querySelector('a[href="/stores"]')).not.toBeNull();
    expect(page.screen.querySelector('select, input')).toBeNull();

    await page.press('History');
    const past = { ...order, status: 'Delivered' as const };
    expect(
      await page.answer(
        '/orders',
        pageOf([past, { ...past, medicineOrderId: 6, status: 'Cancelled' as const }]),
      ),
    ).toMatchObject({ open: 'false' });
    expect(page.url).toBe('/orders?when=history');
    expect(page.all('.end')).toEqual(['', 'Cancelled']);
  });

  it('lets the pharmacy take the next step from the list', async () => {
    const page = await open('StoreManager');
    await page.answer('/orders', pageOf([order]));
    await page.press('Confirm');
    const patch = page.request('/orders/5/status');
    expect(patch.request.body).toEqual({ status: 'Confirmed' });
    patch.flush({});
    await page.settle();
    await page.answer('/orders', pageOf([{ ...order, status: 'Confirmed' as const }]));
    expect(page.all('.end')).toEqual(['Dispatch order 5']);
  });

  it('opens with the filters it was linked with, and can clear them', async () => {
    const page = await open('Admin', '/orders?status=Confirmed&search=ann');
    expect(await page.answer('/orders', pageOf([]))).toMatchObject({
      status: 'Confirmed',
      search: 'ann',
    });
    expect(page.text).toContain('Nothing matches');
    await page.press('Clear the filters');
    await page.answer('/orders', pageOf([order]));
    expect(page.url).toBe('/orders');
  });

  it('can try again after a failure', async () => {
    const page = await open('StoreManager');
    await page.fail('/orders');
    await page.press('Try again');
    await page.answer('/orders', pageOf([]));
    expect(page.text).toContain('No open orders');
  });
});
