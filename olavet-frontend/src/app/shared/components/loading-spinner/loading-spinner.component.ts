import { ChangeDetectionStrategy, Component, input } from '@angular/core';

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
}
