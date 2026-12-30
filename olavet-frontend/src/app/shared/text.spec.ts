import { addressLines } from './text';

describe('addressLines', () => {
  it('ends lines after commas only, but lets a very long part break', () => {
    expect(addressLines('5 Street 12, DHA Phase 2')).toBe(
      '5\u00a0Street\u00a012, DHA\u00a0Phase\u00a02',
    );
    const long = 'Al Hafeez Veterinary Hospital and Research Centre';
    expect(addressLines(long)).toBe(long);
    expect(addressLines(undefined)).toBe('');
  });
});
