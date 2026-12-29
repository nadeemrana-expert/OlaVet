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
        <h3>{{ title() }}</h3>
        <p>{{ message() }}</p>
        <div class="dialog-actions">
          <button type="button" class="btn-cancel" (click)="cancelled.emit()">Cancel</button>
          <button
            type="button"
            class="btn-confirm"
            [class]="'btn-' + type()"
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
        background: rgba(0, 0, 0, 0.5);
        z-index: 10000;
        border: 0;
        padding: 0;
        cursor: default;
      }
      .dialog {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        z-index: 10001;
        background: #fff;
        border-radius: 12px;
        padding: 1.75rem;
        max-width: 440px;
        width: 90%;
        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.2);
        h3 {
          margin: 0 0 0.5rem;
        }
        p {
          color: #444;
          white-space: pre-line; /* a message may have paragraphs */
          margin: 0 0 1.5rem;
          font-size: 0.9rem;
        }
      }
      .dialog-actions {
        display: flex;
        gap: 0.75rem;
        justify-content: flex-end;
      }
      .btn-cancel {
        padding: 0.5rem 1.25rem;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        background: #fff;
        cursor: pointer;
      }
      .btn-confirm {
        padding: 0.5rem 1.25rem;
        border: none;
        border-radius: 8px;
        color: #fff;
        cursor: pointer;
      }
      .btn-danger {
        background: #e53e3e;
      }
      .btn-warning {
        background: #dd6b20;
      }
      .btn-primary {
        background: #667eea;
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
