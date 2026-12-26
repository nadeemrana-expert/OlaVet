import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'statusBadge', standalone: true })
export class StatusBadgePipe implements PipeTransform {
  transform(status: string): string {
    // Appointment and order statuses as sent by the API (see OlaVet.Domain.Enums).
    const map: Record<string, string> = {
      Pending: 'badge-warning',
      Confirmed: 'badge-primary',
      Completed: 'badge-success',
      Cancelled: 'badge-danger',
      Rejected: 'badge-danger',
      NoShow: 'badge-default',
      Dispatched: 'badge-info',
      Delivered: 'badge-success',
    };
    return map[status] ?? 'badge-default';
  }
}
