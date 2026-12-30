import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AppointmentStatus, OrderStatus } from '../../../core/models';

/** An appointment's status, or what a list makes of it once its time has come and gone. */
type VisitStatus = AppointmentStatus | 'Unconfirmed' | 'NotClosed' | 'NeverAnswered';
/** `ask` waits for an answer, `on` is under way, `done` went well, `off` didn't go ahead. */
type Tone = 'ask' | 'on' | 'done' | 'off';
interface Look {
  label: string;
  tone: Tone;
}

const VISITS: Record<VisitStatus, Look> = {
  Pending: { label: 'Pending', tone: 'ask' },
  /** Pending, as its owner sees it. */
  Unconfirmed: { label: 'Unconfirmed', tone: 'ask' },
  Confirmed: { label: 'Confirmed', tone: 'on' },
  Completed: { label: 'Completed', tone: 'done' },
  Cancelled: { label: 'Cancelled', tone: 'off' },
  Rejected: { label: 'Rejected', tone: 'off' },
  NoShow: { label: 'No-show', tone: 'off' },
  /** Confirmed, and its time has passed: someone has to say whether the pet came. */
  NotClosed: { label: 'Not closed', tone: 'ask' },
  /** Pending, and its time has passed. */
  NeverAnswered: { label: 'Never answered', tone: 'ask' },
};
/** What each one means to someone waiting for a parcel. */
const ORDERS: Record<OrderStatus, Look> = {
  Pending: { label: 'Waiting', tone: 'ask' },
  Confirmed: { label: 'Being packed', tone: 'on' },
  Dispatched: { label: 'On its way', tone: 'on' },
  Delivered: { label: 'Delivered', tone: 'done' },
  Cancelled: { label: 'Cancelled', tone: 'off' },
};

export type StatusOf = 'visit' | 'order';

const lookOf = (status: string, of: StatusOf): Look =>
  (of === 'order' ? ORDERS[status as OrderStatus] : VISITS[status as VisitStatus]) ?? {
    label: status,
    tone: 'off',
  };

/** A status in people's words, e.g. for a filter. */
export const statusLabel = (status: string, of: StatusOf = 'visit'): string =>
  lookOf(status, of).label;

/**
 * Where an appointment or an order stands. Only what waits for an answer is set in colour; the rest is a dot and a
 * word, so a list of them stays calm and the open requests stand out.
 */
@Component({
  selector: 'app-status',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="look().tone">{{ look().label }}</span>`,
  styles: [
    `
      span {
        display: inline-flex;
        align-items: center;
        gap: 0.45rem;
        font-size: var(--text-m);
        white-space: nowrap;

        &::before {
          content: '';
          width: 0.5rem;
          height: 0.5rem;
          border-radius: 50%;
          background: var(--dot);
        }
      }
      .ask {
        /* A label no taller than the line it stands in. */
        padding: 0 0.5rem;
        border-radius: 4px;
        line-height: 1.3rem;
        background: var(--marigold-wash);
        color: var(--warn);
        font-weight: 600;

        &::before {
          display: none;
        }
      }
      .on {
        --dot: var(--petrol);
      }
      .done {
        --dot: #4f9a6c;
        color: var(--ink-soft);
      }
      .off {
        color: var(--ink-soft);

        &::before {
          border: 1.5px solid var(--ink-soft);
          background: none;
        }
      }
    `,
  ],
})
export class StatusComponent {
  readonly value = input.required<string>();
  readonly of = input<StatusOf>('visit');
  protected readonly look = computed(() => lookOf(this.value(), this.of()));
}
