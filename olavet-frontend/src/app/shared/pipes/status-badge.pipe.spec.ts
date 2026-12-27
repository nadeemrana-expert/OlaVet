import { StatusBadgePipe } from './status-badge.pipe';

describe('StatusBadgePipe', () => {
  const pipe = new StatusBadgePipe();

  it('gives the pill shape and a colour for every status the API sends', () => {
    for (const status of ['Pending', 'Confirmed', 'Completed', 'Cancelled', 'Rejected', 'NoShow']) {
      expect(pipe.transform(status)).toMatch(/^badge badge-\w+$/);
    }
    expect(pipe.transform('Confirmed')).toBe('badge badge-primary');
  });

  it('falls back to the neutral colour for anything else', () => {
    expect(pipe.transform('Unknown')).toBe('badge badge-default');
  });
});
