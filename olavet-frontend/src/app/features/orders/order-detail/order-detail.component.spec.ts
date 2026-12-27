import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { OrderDetailComponent } from './order-detail.component';
import { AuthResponse, MedicineOrder, OrderStatus } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';

const order = (status: OrderStatus): MedicineOrder => ({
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
      quantity: 2,
      unitPrice: 600,
      subtotal: 1200,
    },
  ],
  payment: { amount: 1200, paidAt: '2026-12-20T10:00:00Z', paymentMethod: 'Wallet' },
});

describe('OrderDetailComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'orders/:id', component: OrderDetailComponent }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const signIn = (session: Partial<AuthResponse>) => {
    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush({ accessToken: 't', permissions: [], ...session });
  };

  const open = async (status: OrderStatus) => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/orders/5', OrderDetailComponent);
    http.expectOne('/api/orders/5').flush(order(status));
    await harness.fixture.whenStable();
    const el = harness.routeNativeElement as HTMLElement;
    const buttons = () =>
      [...el.querySelectorAll<HTMLButtonElement>('.actions button')].map((b) =>
        b.textContent?.trim(),
      );
    return { harness, el, buttons };
  };

  it("lets the store's manager confirm a pending order", async () => {
    signIn({ roles: ['StoreManager'], storeId: 3 });
    const { harness, el, buttons } = await open('Pending');

    expect(buttons()).toEqual(['Confirm order', 'Cancel order']);
    el.querySelector<HTMLButtonElement>('.actions .btn-primary')!.click();

    const patch = http.expectOne('/api/orders/5/status');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ status: 'Confirmed' });
    patch.flush(order('Confirmed'));
    await harness.fixture.whenStable();
    expect(buttons()).toEqual(['Mark dispatched', 'Cancel order']);
  });

  it("offers nothing to another store's manager", async () => {
    signIn({ roles: ['StoreManager'], storeId: 99 });
    const { buttons } = await open('Pending');
    expect(buttons()).toEqual([]);
  });

  it('lets the owner cancel a pending order, after confirming', async () => {
    signIn({ roles: ['PetOwner'], petOwnerId: 8 });
    const { harness, el, buttons } = await open('Pending');
    expect(buttons()).toEqual(['Cancel order']);

    el.querySelector<HTMLButtonElement>('.actions .btn-danger')!.click();
    await harness.fixture.whenStable();
    expect(el.querySelector('[role="alertdialog"]')?.textContent).toContain(
      'goes back to the wallet',
    );
    el.querySelector<HTMLButtonElement>('.btn-confirm')!.click();

    const patch = http.expectOne('/api/orders/5/status');
    expect(patch.request.body).toEqual({ status: 'Cancelled' });
    patch.flush(order('Cancelled'));
  });

  it('offers the owner nothing once the store has confirmed the order', async () => {
    signIn({ roles: ['PetOwner'], petOwnerId: 8 });
    const { buttons } = await open('Confirmed');
    expect(buttons()).toEqual([]);
  });

  it('offers nothing to an owner looking at someone else’s order', async () => {
    signIn({ roles: ['PetOwner'], petOwnerId: 9 });
    const { buttons } = await open('Pending');
    expect(buttons()).toEqual([]);
  });
});
