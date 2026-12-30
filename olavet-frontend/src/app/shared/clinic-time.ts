/**
 * Dates and times as the clinic keeps them. Every visit takes place in one time zone (ClinicSettings in the API), so
 * times show in it wherever the reader is: a 9:00 AM slot reads 9:00 AM from London too.
 */
export const CLINIC_ZONE = 'Asia/Karachi';

/** An instant (ISO-8601 with an offset, or a Date), or a plain date (yyyy-MM-dd), which has no time zone. */
export type Moment = string | Date;

const FIELDS = {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
} as const;
const inClinic = new Intl.DateTimeFormat('en-US', { ...FIELDS, timeZone: CLINIC_ZONE });
const asWritten = new Intl.DateTimeFormat('en-US', { ...FIELDS, timeZone: 'UTC' });
const monthNumber = new Intl.DateTimeFormat('en-US', { month: '2-digit', timeZone: CLINIC_ZONE });
/** "2026-12-30 09:30": what the clock on the clinic's wall says, in an order that can be cut up and compared. */
const wallClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: CLINIC_ZONE,
  dateStyle: 'short',
  timeStyle: 'short',
});

const isPlainDate = (value: Moment): value is string =>
  typeof value === 'string' && value.length === 10;

function parts(value: Moment): Record<Intl.DateTimeFormatPartTypes, string> {
  const formatter = isPlainDate(value) ? asWritten : inClinic;
  return Object.fromEntries(
    formatter.formatToParts(new Date(value)).map((p) => [p.type, p.value]),
  ) as Record<Intl.DateTimeFormatPartTypes, string>;
}

/** The clinic's calendar day, yyyy-MM-dd: what the API takes as a date. */
export function clinicDay(value: Moment = new Date()): string {
  if (isPlainDate(value)) return value;
  const { year, day } = parts(value);
  return `${year}-${monthNumber.format(new Date(value))}-${day.padStart(2, '0')}`;
}

/** A calendar day some days before or after another. */
export function addDays(day: string, days: number): string {
  const date = new Date(day);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The time of an instant on the clinic's clock, "HH:mm", as the API writes opening hours. */
export const clinicTime = (value: Moment = new Date()): string =>
  wallClock.format(new Date(value)).slice(-5);

/** The instant when the clinic's clock shows a day and time: ('2026-12-30', '09:30') is 04:30 UTC. */
export function clinicInstant(day: string, time: string): string {
  const wanted = Date.parse(`${day}T${time}Z`);
  const shown = Date.parse(`${wallClock.format(wanted).replace(' ', 'T')}Z`);
  return new Date(wanted - (shown - wanted)).toISOString();
}

/** Whole calendar days from now until a moment, in the clinic: 0 is today, negative is past. */
export function daysUntil(value: Moment, now: Moment = new Date()): number {
  return (Date.parse(clinicDay(value)) - Date.parse(clinicDay(now))) / 86_400_000;
}

/** "6:30 PM" */
export function formatTime(value: Moment): string {
  const { hour, minute, dayPeriod } = parts(value);
  return `${hour}:${minute}\u00a0${dayPeriod}`;
}

/** "30 Dec 2026" */
export function formatDate(value: Moment): string {
  const { day, month, year } = parts(value);
  return `${day} ${month} ${year}`;
}

/** "Wed 30 Dec" */
export function formatWeekday(value: Moment): string {
  const { weekday, day, month } = parts(value);
  return `${weekday}\u00a0${day}\u00a0${month}`;
}

/** "Today", "Tomorrow", "Yesterday", "Fri 1 Jan"; "12 Nov 2025" when the year isn't the one people would assume. */
export function formatDay(value: Moment, now: Moment = new Date()): string {
  const distance = daysUntil(value, now);
  if (distance === 0) return 'Today';
  if (distance === 1) return 'Tomorrow';
  if (distance === -1) return 'Yesterday';
  const obvious =
    Math.abs(distance) < 90 || clinicDay(value).slice(0, 4) === clinicDay(now).slice(0, 4);
  return obvious ? formatWeekday(value) : formatDate(value);
}

/** "Today, 6:30 PM" */
export function formatWhen(value: Moment, now: Moment = new Date()): string {
  return `${formatDay(value, now)}, ${formatTime(value)}`;
}

/** Opening hours and the like, which the API sends as "09:00": "9:00 AM". */
export function formatClock(time: string): string {
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')}\u00a0${hour < 12 ? 'AM' : 'PM'}`;
}

/** "Open until 10:00 PM" or "Closed, opens at 9:00 AM"; empty when a pharmacy didn't say. */
export function formatOpening(
  { openingTime, closingTime }: { openingTime?: string; closingTime?: string },
  now: Moment = new Date(),
): string {
  if (!openingTime || !closingTime) return '';
  const time = clinicTime(now);
  const open =
    openingTime < closingTime
      ? openingTime <= time && time < closingTime
      : openingTime <= time || time < closingTime; // past midnight
  return open
    ? `Open until ${formatClock(closingTime)}`
    : `Closed, opens at ${formatClock(openingTime)}`;
}
