import { plain } from '../../../testing';
import { plural } from './plural.pipe';

describe('plural', () => {
  it('fits the word to the count', () => {
    expect([0, 1, 2, 1200].map((n) => plain(plural(n, 'visit')))).toEqual([
      '0 visits',
      '1 visit',
      '2 visits',
      '1,200 visits',
    ]);
    expect(plain(plural(2, 'pharmacy', 'pharmacies'))).toBe('2 pharmacies');
  });
});
