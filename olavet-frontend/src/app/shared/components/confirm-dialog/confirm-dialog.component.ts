import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** A modal yes/no question. Escape or a click on the backdrop cancels. */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'isOpen() && cancelled.emit()' },
  template: `
    @if (isOpen()) {
      <!-- A click outside cancels; keyboard users have Escape and the Cancel button, so it isn't a tab stop. -->
      <button
        type="button"
        class="backdrop"
        tabindex="-1"
        aria-label="Cancel"
        (click)="cancelled.emit()"
      ></button>
      <div class="dialog" role="alertdialog" aria-modal="true" [attr.aria-label]="title()">
        <h2>{{ title() }}</h2>
        <p>{{ message() }}</p>
        <div class="dialog-actions">
          <button type="button" class="btn btn-cancel" (click)="cancelled.emit()">Cancel</button>
          <button
            type="button"
            class="btn confirm"
            [class.plain]="type() === 'primary'"
            (click)="confirmed.emit()"
          >
            {{ confirmText() }}
          </button>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .backdrop {
        position: fixed;
        inset: 0;
        z-index: 10000;
        border: 0;
        background: rgb(8 30 32 / 55%);
        cursor: default;
      }
      .dialog {
        position: fixed;
        top: 50%;
        left: 50%;
        z-index: 10001;
        width: min(460px, calc(100vw - 2rem));
        max-height: calc(100vh - 2rem);
        overflow-y: auto;
        padding: 1.6rem;
        border-radius: var(--radius-lg);
        background: var(--surface);
        box-shadow: var(--float);
        transform: translate(-50%, -50%);

        p {
          margin: 0.6rem 0 1.5rem;
          white-space: pre-line; /* a message may have paragraphs */
        }
      }
      .dialog-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.75rem;
      }
      .confirm {
        background: var(--bad);
        color: #fff;

        &:hover {
          background: #8f1812;
        }
        &.plain {
          background: var(--petrol);
        }
      }
    `,
  ],
})
export class ConfirmDialogComponent {
  readonly isOpen = input(false);
  readonly title = input('Confirm');
  readonly message = input('Are you sure?');
  readonly confirmText = input('Confirm');
  readonly type = input<'danger' | 'warning' | 'primary'>('danger');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
