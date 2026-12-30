import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from '../../../core/services/notification.service';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <div class="toast-container" aria-live="polite">
      @for (toast of notify.toasts(); track toast.id) {
        <div
          class="toast"
          [class]="'toast-' + toast.type"
          [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
        >
          <app-icon [name]="toast.type" [size]="20" />
          <div class="toast-body">
            <strong>{{ toast.title }}</strong>
            @if (toast.message) {
              <p>{{ toast.message }}</p>
            }
          </div>
          <button
            type="button"
            class="toast-close"
            (click)="notify.dismiss(toast.id)"
            aria-label="Dismiss"
          >
            <app-icon name="close" [size]="16" />
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toast-container {
        position: fixed;
        right: 1.25rem;
        bottom: calc(var(--tab-bar) + 1.25rem);
        z-index: 9999;
        display: grid;
        gap: 0.6rem;
        width: min(380px, calc(100vw - 2rem));
      }
      .toast {
        --focus: #fff;
        display: flex;
        align-items: flex-start;
        gap: 0.7rem;
        padding: 0.8rem 0.5rem 0.8rem 1rem;
        border-radius: var(--radius-lg);
        background: var(--ink);
        color: #fff;
        box-shadow: var(--float);
        animation: rise 0.18s ease-out;

        > app-icon {
          margin-top: 0.12rem;
          color: #8fd6a9;
        }
      }
      .toast-error {
        background: var(--bad);

        > app-icon {
          color: #fff;
        }
      }
      .toast-warning > app-icon {
        color: var(--marigold);
      }
      .toast-info > app-icon {
        color: #a9cbf2;
      }
      .toast-body {
        flex: 1;

        strong {
          font-weight: 600;
        }
        p {
          font-size: var(--text-m);
          opacity: 0.92;
        }
      }
      .toast-close {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        margin: -0.2rem 0;
        border: 0;
        background: none;
        color: inherit;
      }
      @keyframes rise {
        from {
          transform: translateY(12px);
          opacity: 0;
        }
      }
    `,
  ],
})
export class ToastComponent {
  protected readonly notify = inject(NotificationService);
}
