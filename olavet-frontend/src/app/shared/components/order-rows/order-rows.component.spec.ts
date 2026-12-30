import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MedicineOrderSummary } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { textOf } from '../../../../testing';
import { OrderRowsComponent } from './order-rows.component';

const order = {
  medicineOrderId: 12,
  orderDateTime: '2026-12-30T03:00:00Z',
  totalAmount: 1250,
  status: 'Delivered',
  deliveryAddress: 'House 12, Street 4',
  store: { storeId: 1, storeName: 'PetCare Pharmacy' },
  owner: { petOwnerId: 2, ownerName: 'Ann Owner' },
  items: [
    { medicineName: 'Meloxicam', mg: 1, quantity: 2 },
    { medicineName: 'Omeprazole', mg: 20, quantity: 1 },
  ],
} as MedicineOrderSummary;

describe('OrderRowsComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  function show(role: string, orders = [order], inFull = false) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { hasRole: (r: string) => r === role } },
      ],
    });
    const fixture = TestBed.createComponent(OrderRowsComponent);
    fixture.componentRef.setInput('orders', orders);
    fixture.componentRef.setInput('inFull', inFull);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('says what was ordered, for how much, when, and how far it is', () => {
    const row = show('PetOwner').querySelector('li')!;
    expect(textOf(row.querySelector('.row-title'))).toBe('2 × Meloxicam 1 mg + Omeprazole 20 mg');
    expect(textOf(row.querySelector('.price'))).toBe('Rs 1,250');
    expect(textOf(row.querySelector('.at'))).toBe('Today 8:00 AM');
    expect(textOf(row.querySelector('.end'))).toBe('Delivered');
    expect(row.querySelector('a')!.getAttribute('href')).toBe('/orders/12');
  });

  it('is a packing slip where they are packed: a line for each medicine, always with its number', () => {
    const row = show('StoreManager', [order], true);
    const lines = [...row.querySelectorAll('.item')].map(textOf);
    expect(lines).toEqual(['2 × Meloxicam 1 mg', '1 × Omeprazole 20 mg']);
  });

  it('names the other side: the pharmacy to its customer, the customer and the address to it, both to an admin', () => {
    const line = (role: string) => textOf(show(role).querySelector('.line'));
    expect(line('PetOwner')).toBe('#12, PetCare Pharmacy');
    expect(line('StoreManager')).toBe('#12, Ann Owner House 12, Street 4');
    expect(line('Admin')).toBe('#12, Ann Owner PetCare Pharmacy');
  });

  it('says how long an open order has waited once that is more than two days', () => {
    const since = (day: string, status: MedicineOrderSummary['status']) => ({
      ...order,
      medicineOrderId: +day,
      orderDateTime: `2026-12-${day}T05:00:00Z`,
      status,
    });
    const element = show('StoreManager', [
      since('28', 'Pending'),
      since('27', 'Dispatched'),
      since('26', 'Delivered'),
    ]);
    expect([...element.querySelectorAll('.at')].map(textOf)).toEqual([
      'Mon 28 Dec 10:00 AM',
      'Sun 27 Dec 3 days ago',
      'Sat 26 Dec 10:00 AM',
    ]);
  });
});
