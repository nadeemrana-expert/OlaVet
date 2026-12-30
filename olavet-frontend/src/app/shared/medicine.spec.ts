import { plain } from '../../testing';
import { MedicineOrderSummary, OrderItem, OrderStatus } from '../core/models';
import { isLate, medicineLabel, orderSummary } from './medicine';

const item = (medicineName: string, mg: number | null, quantity = 1) =>
  ({ medicineName, mg, quantity }) as OrderItem;

describe('medicine names', () => {
  it('add the strength when there is one', () => {
    expect(plain(medicineLabel({ medicineName: 'Meloxicam', mg: 1 }))).toBe('Meloxicam 1 mg');
    expect(medicineLabel({ medicineName: 'Probiotic paste', mg: null })).toBe('Probiotic paste');
  });

  it('stay whole where a line could end', () => {
    expect(medicineLabel({ medicineName: 'Omega-3 fish oil' })).toBe('Omega-\u20603 fish oil');
  });

  it('sum up an order: two in full, more as a number', () => {
    const [a, b, c] = [item('Meloxicam', 1, 2), item('Omeprazole', 20), item('Bandage', null)];
    expect(plain(orderSummary([a, b]))).toBe('2 × Meloxicam 1 mg + Omeprazole 20 mg');
    expect(plain(orderSummary([b, a, c]))).toBe('Omeprazole 20 mg + 2 more');
  });
});

describe('a late order', () => {
  it('is still open after more than two days of the clinic', () => {
    const late = (orderDateTime: string, status: OrderStatus = 'Pending') =>
      isLate({ orderDateTime, status } as MedicineOrderSummary, '2026-12-30');
    expect(late('2026-12-27T18:59:00Z')).toBe(true); // 11:59 PM on the 27th
    expect(late('2026-12-27T19:00:00Z')).toBe(false); // midnight
    expect(late('2026-12-01T09:00:00Z', 'Dispatched')).toBe(true);
    expect(late('2026-12-01T09:00:00Z', 'Delivered')).toBe(false);
    expect(late('2026-12-01T09:00:00Z', 'Cancelled')).toBe(false);
  });
});
