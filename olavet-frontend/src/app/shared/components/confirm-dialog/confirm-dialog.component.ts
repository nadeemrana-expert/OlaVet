import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  input,
  output,
  viewChild,
} from '@angular/core';

/**
 * A question over the page, answered with yes or no; Escape and a press outside mean no. The browser's own modal
 * keeps the keyboard inside, and gives the focus back afterwards. Project a field to ask for more:
 *
 *   <app-confirm-dialog title="Reject this request?" …><label>Why (optional) <textarea …></label></app-confirm-dialog>
 */
@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      role="alertdialog"
      [attr.aria-label]="title()"
      (cancel)="$event.preventDefault(); cancelled.emit()"
      (mousedown)="$event.target === dialog && cancelled.emit()"
    >
      @if (isOpen()) {
        <div class="content">
          <h2>{{ title() }}</h2>
          <p>{{ message() }}</p>
          <ng-content />
          <div class="buttons">
            <button type="button" class="btn btn-cancel" (click)="cancelled.emit()">
              {{ cancelText() }}
            </button>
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
    </dialog>
  `,
  styles: [
    `
      /* It takes no room, nor a gap, among the buttons it stands with. */
      :host {
        display: contents;
      }
      dialog {
        width: min(460px, calc(100vw - 2rem));
        max-height: calc(100dvh - 2rem);
        margin: auto;
        border: 0;
        border-radius: var(--radius-lg);
        background: var(--surface);
        color: var(--ink);
        box-shadow: var(--float);

        &::backdrop {
          background: rgb(8 30 32 / 55%);
        }
      }
      .content {
        padding: 1.6rem;
      }
      p {
        margin: 0.6rem 0 0;
        white-space: pre-line; /* a message may have paragraphs */
      }
      .buttons {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: 0.75rem;
        margin-top: 1.5rem;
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
  /** Where "Cancel" would be read as the answer yes, as in "Cancel this appointment?": "Keep it". */
  readonly cancelText = input('Cancel');
  readonly type = input<'danger' | 'warning' | 'primary'>('danger');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterRenderEffect(() => {
      const dialog = this.dialog().nativeElement;
      if (this.isOpen()) dialog.showModal();
      else dialog.close();
    });
  }
}
