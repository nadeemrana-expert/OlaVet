import { Pipe, PipeTransform } from '@angular/core';
import {
  Moment,
  formatDate,
  formatDay,
  formatTime,
  formatWeekday,
  formatWhen,
} from '../clinic-time';

const FORMATS = {
  when: formatWhen,
  day: formatDay,
  time: formatTime,
  weekday: formatWeekday,
  date: formatDate,
} as const;

/**
 * The one way the app shows dates and times, in the clinic's time zone:
 * `at | when` "Today, 6:30 PM", `at | when: 'day'` "Today" or "Fri 1 Jan", `at | when: 'time'` "6:30 PM",
 * `at | when: 'weekday'` "Wed 30 Dec", `at | when: 'date'` "30 Dec 2026".
 */
@Pipe({ name: 'when' })
export class WhenPipe implements PipeTransform {
  transform(value: Moment | null | undefined, format: keyof typeof FORMATS = 'when'): string {
    return value ? FORMATS[format](value) : '';
  }
}
