import { MedicineOrderSummary, OrderItem } from '../core/models';
import { Moment, daysUntil } from './clinic-time';
import { unbroken } from './text';

/** Fewer than this many left is worth restocking, and worth telling an owner. */
export const LOW_STOCK = 10;

/** "Doxycycline 100 mg", to show. To search or sort by, take the name itself. */
export const medicineLabel = (m: { medicineName: string; mg?: number | null }): string =>
  unbroken(m.medicineName) + (m.mg ? ` ${m.mg}\u00a0mg` : '');

/** An order in a few words: "Doxycycline 100 mg", "2 × Meloxicam 1 mg + Omeprazole 20 mg", "Meloxicam 1 mg + 3 more". */
export function orderSummary(items: OrderItem[]): string {
  const names = items.map(
    (i) => (i.quantity > 1 ? `${i.quantity}\u00a0×\u00a0` : '') + medicineLabel(i),
  );
  return names.length > 2 ? `${names[0]} + ${names.length - 1} more` : names.join(' + ');
}

/** An order that is still open after this many days has waited too long. */
const PATIENCE = 2;

export function isLate({ status, orderDateTime }: MedicineOrderSummary, now: Moment): boolean {
  const open = status !== 'Delivered' && status !== 'Cancelled';
  return open && daysUntil(orderDateTime, now) < -PATIENCE;
}
