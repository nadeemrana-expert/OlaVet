import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { OrderFormComponent } from './order-form.component';
import { AuthResponse, StoreWithInventory } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';

const store: StoreWithInventory = {
  storeId: 3,
  storeName: 'Care Pharmacy',
  contactNumber: '0300-0000000',
  isActive: true,
  averageRating: 0,
  reviewCount: 0,
  inventory: [
    {
      inventoryId: 1,
      medicineId: 4,
      medicineName: 'Amoxicillin',
      price: 600,
      listPrice: 600,
      quantity: 10,
      requiresPrescription: true,
    },
    {
      inventoryId: 2,
      medicineId: 6,
      medicineName: 'Flea shampoo',
      price: 250,
      listPrice: 250,
      quantity: 3,
      requiresPrescription: false,
    },
  ],
};

describe('OrderFormComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'stores/:id/order', component: OrderFormComponent }]),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const open = async (session: Partial<AuthResponse>) => {
    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush({ accessToken: 't', permissions: [], ...session });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/stores/3/order', OrderFormComponent);
    http.expectOne('/api/stores/3/inventory').flush(store);
    await harness.fixture.whenStable();
    const el = harness.routeNativeElement as HTMLElement;
    const setQuantity = async (medicine: string, value: number) => {
      const input = el.querySelector<HTMLInputElement>(
        `input[aria-label="Quantity of ${medicine}"]`,
      )!;
      input.value = String(value);
      input.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    };
    const submit = async () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit'));
      await harness.fixture.whenStable();
    };
    return { harness, el, setQuantity, submit };
  };

  it("adds up the order, and sends the owner's own id with the chosen lines", async () => {
    const { el, setQuantity, submit } = await open({ roles: ['PetOwner'], petOwnerId: 8 });
    expect(el.querySelector('#petOwnerId')).toBeNull();
    expect(el.textContent).toContain('Prescription required');

    await setQuantity('Amoxicillin', 2);
    await setQuantity('Flea shampoo', 1);
    expect(el.querySelector('button[type=submit]')?.textContent).toContain('1,450');

    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await submit();
    const post = http.expectOne('/api/orders');
    expect(post.request.body).toEqual({
      petOwnerId: 8,
      storeId: 3,
      items: [
        { medicineId: 4, quantity: 2 },
        { medicineId: 6, quantity: 1 },
      ],
      deliveryAddress: undefined,
    });
    post.flush({ ...store, medicineOrderId: 42 });
    expect(navigate).toHaveBeenCalledWith(['/orders', 42]);
  });

  it('sends nothing until a medicine is chosen', async () => {
    const { el, submit } = await open({ roles: ['PetOwner'], petOwnerId: 8 });
    await submit();
    expect(el.textContent).toContain('Choose at least one medicine.');
  });

  it('asks an admin whose order it is', async () => {
    const { el, setQuantity, submit } = await open({ roles: ['Admin'] });
    await setQuantity('Flea shampoo', 1);
    await submit();
    expect(el.textContent).toContain('Whose order is it?');
  });
});
