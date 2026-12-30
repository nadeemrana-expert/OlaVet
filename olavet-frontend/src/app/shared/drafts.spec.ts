import { plain } from '../../testing';
import { amountText, changesText, parseAmount, priceProblem } from './drafts';

describe('parseAmount', () => {
  it('reads amounts as people write them', () => {
    expect(['1500', '1,500', ' Rs 1 500 ', '1,50,000', '10.50', '.5'].map(parseAmount)).toEqual([
      1500, 1500, 1500, 150000, 10.5, 0.5,
    ]);
    expect(parseAmount('  ')).toBeNull();
  });

  it('takes nothing else for a number', () => {
    for (const text of ['abc', '-1', '1.2.3', '1e3', '12 kg']) expect(parseAmount(text)).toBeNaN();
  });
});

describe('priceProblem', () => {
  it('accepts nothing, and up to a million with two decimals', () => {
    for (const price of [null, 1.15, 0.01, 1_000_000]) expect(priceProblem(price)).toBe('');
  });

  it('refuses what the API would', () => {
    for (const price of [0, NaN, 1_000_001]) expect(priceProblem(price)).toContain('Enter 1 to');
    expect(priceProblem(10.005)).toContain('two decimals');
  });
});

it('shows amounts without the "Rs" that the label has', () => {
  expect([1500, 1234.5, null].map(amountText)).toEqual(['1,500', '1,234.50', '']);
});

it('counts the changes, and those to look at again', () => {
  const fine = { complaint: '' };
  const wrong = { complaint: 'Enter a whole number' };
  const texts = [[], [fine], [fine, wrong, fine], [wrong]].map(changesText).map(plain);
  expect(texts).toEqual(['', '1 change', '3 changes, 1 to check', 'Check 1 change']);
});
