import { Availability } from '../../../core/models';

/** A stretch of a day in which visits can be booked: "09:00" to "13:00". */
export type Hours = Pick<Availability, 'startTime' | 'endTime'>;

/** Minutes since midnight; NaN while a time is missing. */
const minutes = (time: string): number => {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
};
const timeAt = (minutes: number): string =>
  [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, '0')).join(':');

const NOON = 12 * 60;

/** How many visits fit into some hours, one after the other. */
export const visitsIn = (hours: readonly Hours[], length: number): number =>
  hours.reduce((sum, { startTime, endTime }) => {
    const fit = Math.floor((minutes(endTime) - minutes(startTime)) / length);
    return fit > 0 ? sum + fit : sum;
  }, 0);

/** What is wrong with each of a day's hours, or '': the API refuses the same (ReplaceAvailabilityValidator). */
export function hoursProblems(day: readonly Hours[], length: number): string[] {
  const spans = day.map((h) => ({ start: minutes(h.startTime), end: minutes(h.endTime) }));
  return spans.map((span) => {
    const { start, end } = span;
    if (Number.isNaN(end - start)) return 'Enter both times';
    if (end <= start) {
      const night = start >= NOON && end < 6 * 60;
      return night ? 'Hours have to end before midnight' : 'The end must be later than the start';
    }
    if (end - start < length) return `Too short for a visit of ${length} minutes`;
    const overlaps = spans.some(
      (other) =>
        other !== span && other.start < other.end && other.start < end && start < other.end,
    );
    return overlaps ? 'These hours overlap' : '';
  });
}

const BREAK = 60;

/**
 * The day with an hour off in its longest hours: at one o'clock, or else in the middle, wherever a visit still fits
 * before and after it. Undefined when there is no room.
 */
export function withBreak(day: readonly Hours[], length: number): Hours[] | undefined {
  const spans = day.map((h) => minutes(h.endTime) - minutes(h.startTime));
  const longest = spans.indexOf(Math.max(...spans));
  if (longest < 0) return undefined;
  const { startTime, endTime } = day[longest];
  const [start, end] = [minutes(startTime), minutes(endTime)];
  const middle = (start + end - BREAK) / 2;
  const at = [NOON + 60, Math.round(middle / 30) * 30, Math.floor(middle)].find(
    (at) => at - start >= length && end - at - BREAK >= length,
  );
  if (at === undefined) return undefined;
  const halves = [
    { startTime, endTime: timeAt(at) },
    { startTime: timeAt(at + BREAK), endTime },
  ];
  return [...day.slice(0, longest), ...halves, ...day.slice(longest + 1)];
}
