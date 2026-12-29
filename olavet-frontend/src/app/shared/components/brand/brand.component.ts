import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The wordmark: a marigold paw and the name, in the surrounding text's size and colour. */
@Component({
  selector: 'app-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <circle cx="11" cy="4" r="2.7" />
      <circle cx="18" cy="8" r="2.7" />
      <circle cx="20" cy="16" r="2.7" />
      <path
        d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045q-.64-2.065-2.7-2.705A3.5 3.5 0 0 1 5.5 10Z"
      />
    </svg>
    <span>OlaVet</span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        gap: 0.45em;
        font-weight: 700;
        letter-spacing: -0.02em;
        line-height: 1;
      }
      svg {
        width: 1.15em;
        height: 1.15em;
        color: var(--marigold);
      }
    `,
  ],
})
export class BrandComponent {}
