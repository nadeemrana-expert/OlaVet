import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * The name: its O is a sleeping cat, with the text "laVet" right behind it, in the surrounding text's size (1.4rem at
 * least) and colour. The drawing stands a second time in index.html, for the start of the app: change both.
 */
@Component({
  selector: 'app-brand',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'img', 'aria-label': 'OlaVet' },
  template: `<svg viewBox="0 0 97.6 129.2" aria-hidden="true" focusable="false">
      <path
        fill="currentColor"
        d="M66.3 36.5A47.8 47.8 0 1 1 6.7 61.1Q8.4 57.8 10.5 60.8A33.7 33.7 0 0 0 22.0 70.2A30.2 30.2 0 1 0 60.3 53.0Z"
      />
      <path
        fill="currentColor"
        d="M30.5 18.1C33.2 17.3 35.9 16.8 38.5 16.7C41.7 9.4 46.6 3 51.5 0.5C54 -0.8 56.2 0.5 56.8 3.3C58.1 9.8 59.6 17.3 61.1 24.1C62.9 26.5 64.1 29.1 65.1 32.1C69.7 47.1 60.5 62.3 45.4 66.9C30.3 71.5 14.2 64.1 9.6 49C8.7 46 8.3 43.2 8.4 40.2C5.9 33.7 3 26.7 0.4 20.5C-0.7 17.9 0.4 15.6 3.3 15.2C8.7 14.6 16.4 17.2 23.1 21.4C25.3 20 27.8 18.9 30.5 18.1Z"
      />
      <path
        fill="var(--marigold)"
        d="M5.1 97.7A47.8 47.8 0 0 1 6.7 61.1Q8.4 57.8 10.5 60.8A33.7 33.7 0 0 0 22.0 70.2A30.2 30.2 0 0 0 21.6 91.7Z"
      /></svg
    >laVet`,
  styles: [
    `
      :host {
        display: inline-block;
        font-weight: 720;
        letter-spacing: -0.02em;
        line-height: 1;
        white-space: nowrap;
      }
      svg {
        width: 0.859em;
        height: 1.137em;
        margin-right: 0.05em;
        overflow: visible;
        vertical-align: -0.012em;
      }
    `,
  ],
})
export class BrandComponent {}
