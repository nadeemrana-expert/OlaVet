import { hoursProblems, visitsIn, withBreak } from './hours';

const hours = (text: string) =>
  text.split(', ').map((h) => {
    const [startTime, endTime] = h.split('-');
    return { startTime, endTime };
  });
const written = (day: ReturnType<typeof hours> | undefined) =>
  day?.map((h) => `${h.startTime}-${h.endTime}`).join(', ');

describe('visitsIn', () => {
  it('counts the whole visits that fit, in all of the hours', () => {
    expect(visitsIn(hours('10:00-14:00, 17:00-20:00'), 30)).toBe(14);
    expect(visitsIn(hours('10:00-11:10'), 20)).toBe(3);
    expect(visitsIn(hours('-11:10, 12:00-11:00'), 20)).toBe(0);
  });
});

describe('hoursProblems', () => {
  it('mirrors the API: both times, the end after the start, room for a visit', () => {
    expect(hoursProblems(hours('-12:00, 12:00-12:00, 15:00-15:20, 16:00-17:00'), 30)).toEqual([
      'Enter both times',
      'The end must be later than the start',
      'Too short for a visit of 30 minutes',
      '',
    ]);
  });

  it('says that a night ends at midnight', () => {
    expect(hoursProblems(hours('20:00-01:00'), 30)).toEqual(['Hours have to end before midnight']);
    expect(hoursProblems(hours('20:00-00:00'), 30)).toEqual(['Hours have to end before midnight']);
  });

  it('finds an overlap on both sides, and lets one end where the next begins', () => {
    expect(hoursProblems(hours('09:00-12:00, 11:00-14:00, 14:00-15:00'), 30)).toEqual([
      'These hours overlap',
      'These hours overlap',
      '',
    ]);
  });
});

describe('withBreak', () => {
  it('is at one o’clock, or in the middle when a visit would not fit after it', () => {
    expect(written(withBreak(hours('09:00-17:00'), 30))).toBe('09:00-13:00, 14:00-17:00');
    expect(written(withBreak(hours('14:00-20:00'), 40))).toBe('14:00-16:30, 17:30-20:00');
    expect(written(withBreak(hours('10:15-13:15'), 60))).toBe('10:15-11:15, 12:15-13:15');
  });

  it('divides the longest hours of the day', () => {
    expect(written(withBreak(hours('08:00-09:00, 10:00-16:00, 18:00-20:00'), 30))).toBe(
      '08:00-09:00, 10:00-13:00, 14:00-16:00, 18:00-20:00',
    );
  });

  it('needs room for a visit before and after', () => {
    expect(withBreak(hours('10:00-11:45'), 30)).toBeUndefined();
    expect(withBreak(hours('-11:45'), 30)).toBeUndefined();
    expect(withBreak([], 30)).toBeUndefined();
  });
});
