import { plain } from '../../../testing';
import { MoneyPipe } from './money.pipe';

describe('MoneyPipe', () => {
  const money = (v: number | null) => plain(new MoneyPipe().transform(v));

  it('groups thousands and shows decimals only when there are any', () => {
    expect(money(10300)).toBe('PKR 10,300');
    expect(money(1234.5)).toBe('PKR 1,234.50');
    expect(money(0)).toBe('PKR 0');
  });

  it('puts the minus first and leaves a missing amount empty', () => {
    expect(money(-2500)).toBe('−PKR 2,500');
    expect(money(null)).toBe('');
  });
});
