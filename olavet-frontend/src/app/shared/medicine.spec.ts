import { plain } from '../../testing';
import { OrderItem } from '../core/models';
import { medicineLabel, orderLines, orderSummary } from './medicine';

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
    expect(orderLines([b, a, c]).map(plain)).toEqual([
      'Omeprazole 20 mg',
      '2 × Meloxicam 1 mg',
      'Bandage',
    ]);
  });
});
