import { plain } from '../../testing';
import {
  addDays,
  clinicDay,
  clinicInstant,
  clinicTime,
  daysUntil,
  formatClock,
  formatDate,
  formatDay,
  formatOpening,
  formatWhen,
} from './clinic-time';

// 30 December 2026, 11:00 PM in Karachi (UTC+5): still the 30th there, whatever this computer's zone is.
const now = '2026-12-30T18:00:00Z';

describe('clinic time', () => {
  it('uses the clinic day, not the UTC one', () => {
    expect(clinicDay('2026-12-30T18:59:00Z')).toBe('2026-12-30');
    expect(clinicDay('2026-12-30T19:00:00Z')).toBe('2026-12-31'); // midnight in Karachi
    expect(daysUntil('2026-12-30T19:00:00Z', now)).toBe(1);
  });

  it('leaves a plain date as it is', () => {
    expect(clinicDay('2026-01-05')).toBe('2026-01-05');
    expect(formatDate('2026-01-05')).toBe('5 Jan 2026');
  });

  it('names the days around today, and adds the year half a year away', () => {
    expect(plain(formatWhen('2026-12-30T04:00:00Z', now))).toBe('Today, 9:00 AM');
    expect(plain(formatWhen('2026-12-31T07:30:00Z', now))).toBe('Tomorrow, 12:30 PM');
    expect(formatDay('2026-12-29T07:30:00Z', now)).toBe('Yesterday');
    expect(plain(formatDay('2027-01-01T07:30:00Z', now))).toBe('Fri 1 Jan');
    expect(plain(formatDay('2026-05-04T07:30:00Z', now))).toBe('Mon 4 May');
    expect(formatDay('2025-05-04T07:30:00Z', now)).toBe('4 May 2025');
  });

  it('counts days across months and years', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2027-01-02', -3)).toBe('2026-12-30');
  });

  it('turns the time on the wall into an instant, and back', () => {
    expect(clinicInstant('2026-12-30', '09:30')).toBe('2026-12-30T04:30:00.000Z');
    expect(clinicInstant('2027-01-01', '00:15')).toBe('2026-12-31T19:15:00.000Z');
    expect(clinicTime('2026-12-31T19:15:00Z')).toBe('00:15');
  });

  it('says whether a pharmacy is open', () => {
    const says = (openingTime: string, closingTime: string) =>
      plain(formatOpening({ openingTime, closingTime }, now)); // 11:00 PM
    expect(says('09:00', '23:30')).toBe('Open until 11:30 PM');
    expect(says('09:00', '23:00')).toBe('Closed, opens at 9:00 AM');
    expect(says('20:00', '02:00')).toBe('Open until 2:00 AM');
    expect(says('01:00', '00:30')).toBe('Open until 12:30 AM');
    expect(formatOpening({}, now)).toBe('');
  });

  it('writes opening hours on a 12-hour clock', () => {
    expect(['00:15', '09:00', '12:00', '17:30'].map(formatClock).map(plain)).toEqual([
      '12:15 AM',
      '9:00 AM',
      '12:00 PM',
      '5:30 PM',
    ]);
  });
});
