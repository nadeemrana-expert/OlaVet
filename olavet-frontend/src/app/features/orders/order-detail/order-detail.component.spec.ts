import { OrderDetailComponent } from './order-detail.component';
import { AuthResponse, MedicineOrder, OrderStatus } from '../../../core/models';
import { TestPage } from '../../../../testing';

const order = (status: OrderStatus, more: Partial<MedicineOrder> = {}): MedicineOrder => ({
  medicineOrderId: 5,
  orderDateTime: '2026-12-20T10:00:00Z',
  totalAmount: 1200,
  status,
  deliveryAddress: '12 Mall Road',
  store: { storeId: 3, storeName: 'Care Pharmacy' },
  owner: { petOwnerId: 8, ownerName: 'Ann Owner' },
  items: [
    {
      orderDetailId: 1,
      medicineId: 4,
      medicineName: 'Amoxicillin',
      mg: 250,
      quantity: 2,
      unitPrice: 600,
      subtotal: 1200,
    },
  ],
  payment: { amount: 1200, paidAt: '2026-12-20T10:00:00Z', paymentMethod: 'Wallet' },
  ...more,
});

const manager = { storeId: 3 };
const owner = { petOwnerId: 8 };

async function open(role: string, session: Partial<AuthResponse>, shown: MedicineOrder) {
  const page = await TestPage.open(OrderDetailComponent, {
    role,
    session,
    at: '/orders/5',
    path: 'orders/:id',
  });
  await page.answer('/orders/5', shown);
  if (role === 'PetOwner') {
    await page.answer('/stores/3', { storeId: 3, contactNumber: '+92 42 111' });
  }
  return page;
}
const buttons = (page: TestPage) => page.all('.actions button');

describe('OrderDetailComponent', () => {
  it('shows what was ordered, what it cost and how far it is', async () => {
    const page = await open('PetOwner', owner, order('Dispatched'));
    expect(page.all('h1')).toEqual(['Order #5']);
    expect(page.all('tbody tr')).toEqual(['Amoxicillin 250 mg 2 Rs 600 Rs 1,200']);
    expect(page.all('[aria-current=step]')[0]).toContain('On its way');
    for (const text of ['Care Pharmacy', '+92 42 111', '12 Mall Road']) {
      expect(page.text).toContain(text);
    }
  });

  it("lets the store's manager confirm a pending order", async () => {
    const page = await open('StoreManager', manager, order('Pending'));
    expect(buttons(page)).toEqual(['Cancel the order', 'Confirm']);
    await page.press('Confirm');

    const patch = page.request('/orders/5/status');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ status: 'Confirmed' });
    patch.flush(order('Confirmed'));
    await page.settle();
    expect(buttons(page)).toEqual(['Cancel the order', 'Dispatch']);
  });

  it('can no longer be cancelled once it is on its way', async () => {
    const page = await open('Admin', {}, order('Dispatched'));
    expect(buttons(page)).toEqual(['Mark delivered']);
  });

  it("offers nothing to another store's manager", async () => {
    const page = await open('StoreManager', { storeId: 99 }, order('Pending'));
    expect(buttons(page)).toEqual([]);
  });

  it('lets the owner cancel a pending order, after confirming', async () => {
    const page = await open('PetOwner', owner, order('Pending'));
    expect(buttons(page)).toEqual(['Cancel the order']);
    await page.press('Cancel the order');
    const dialog = page.screen.querySelector('[role=alertdialog]')!;
    expect(dialog.textContent).toContain('goes back to your wallet');
    await page.press('Cancel the order', dialog);

    const patch = page.request('/orders/5/status');
    expect(patch.request.body).toEqual({ status: 'Cancelled' });
    const payment = { ...order('Pending').payment!, refundedAt: '2026-12-21T10:00:00Z' };
    patch.flush(order('Cancelled', { payment }));
    await page.settle();
    expect(page.text).toContain(
      'This order was cancelled, and the money went back to your wallet.',
    );
    expect(page.all('app-order-progress')).toEqual([]);
  });

  it('offers the owner nothing once the store has confirmed the order', async () => {
    const page = await open('PetOwner', owner, order('Confirmed'));
    expect(buttons(page)).toEqual([]);
  });

  it("offers nothing to an owner looking at someone else's order", async () => {
    const page = await open('PetOwner', { petOwnerId: 9 }, order('Pending'));
    expect(buttons(page)).toEqual([]);
  });

  it('asks the owner how it was, once it has arrived', async () => {
    const page = await open('PetOwner', owner, order('Delivered'));
    expect(page.text).toContain('How was it?');
  });
});
