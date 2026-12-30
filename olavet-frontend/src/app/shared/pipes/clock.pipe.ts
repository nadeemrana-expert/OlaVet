import { Pipe, PipeTransform } from '@angular/core';
import { formatClock } from '../clinic-time';

/** Hours the API sends as "09:00", as people write them: "9:00 AM". */
@Pipe({ name: 'clock' })
export class ClockPipe implements PipeTransform {
  transform(time: string | null | undefined): string {
    return time ? formatClock(time) : '';
  }
}
