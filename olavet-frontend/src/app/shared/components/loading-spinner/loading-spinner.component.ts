import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, timer } from 'rxjs';

/** Placeholder lines while a page loads, so it doesn't jump from a spinner to a full screen. */
@Component({
  selector: 'app-loading-spinner',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div role="status">
      <span class="sr-only">{{ message() || 'Loading…' }}</span>
      @for (width of [38, 92, 78, 86, 64]; track width) {
        <span class="line" [style.width.%]="width" aria-hidden="true"></span>
      }
      @if (late()) {
        <p>
          This takes longer than usual: after a quiet while, OlaVet needs up to a minute to wake up.
        </p>
      }
    </div>
  `,
  styles: [
    `
      div {
        padding: 0.5rem 0 2rem;
      }
      .line {
        display: block;
        height: 1rem;
        margin-bottom: 1.1rem;
        border-radius: 4px;
        background: var(--quiet-wash);
        /* Nothing flashes when the answer is quick. */
        animation:
          appear 0.2s 0.15s backwards,
          breathe 1.4s ease-in-out infinite alternate;

        &:nth-of-type(2) {
          height: 1.6rem;
        }
      }
      p {
        color: var(--ink-soft);
      }
      @keyframes appear {
        from {
          opacity: 0;
        }
      }
      @keyframes breathe {
        to {
          background: var(--wash);
        }
      }
    `,
  ],
})
export class LoadingSpinnerComponent {
  /** Read out to screen readers. */
  readonly message = input('');

  /** So late that it is the sleeping API, not the network (docs/deployment.md, "Cold starts"). */
  protected readonly late = toSignal(timer(6000).pipe(map(() => true)), { initialValue: false });
}
