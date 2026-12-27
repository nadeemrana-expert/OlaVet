import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from '../../../core/services/notification.service';

@Component({
  selector: 'app-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-container" aria-live="polite">
      @for (toast of notify.toasts(); track toast.id) {
        <div
          class="toast"
          [class]="'toast-' + toast.type"
          [attr.role]="toast.type === 'error' ? 'alert' : 'status'"
        >
          <span class="toast-icon" aria-hidden="true">{{ icon(toast.type) }}</span>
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
            ✕
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toast-container {
        position: fixed;
        bottom: 1rem;
        right: 1rem;
        z-index: 9999;
        display: flex;
        flex-direction: column;
        gap: 0.5rem;
        max-width: 380px;
      }
      .toast {
        display: flex;
        align-items: flex-start;
        gap: 0.75rem;
        padding: 0.85rem 1rem;
        border-radius: 10px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
        animation: slideIn 0.3s ease;
        color: #fff;
      }
      .toast-success {
        background: #38a169;
      }
      .toast-error {
        background: #e53e3e;
      }
      .toast-warning {
        background: #dd6b20;
      }
      .toast-info {
        background: #3182ce;
      }
      .toast-icon {
        font-size: 1.25rem;
      }
      .toast-body {
        flex: 1;
        strong {
          display: block;
        }
        p {
          margin: 0.2rem 0 0;
          font-size: 0.85rem;
          opacity: 0.9;
        }
      }
      .toast-close {
        background: none;
        border: none;
        color: #fff;
        cursor: pointer;
        opacity: 0.7;
        font-size: 0.85rem;
      }
      @keyframes slideIn {
        from {
          transform: translateX(100%);
          opacity: 0;
        }
        to {
          transform: translateX(0);
          opacity: 1;
        }
      }
    `,
  ],
})
export class ToastComponent {
  protected readonly notify = inject(NotificationService);

  icon(type: string): string {
    const icons: Record<string, string> = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    return icons[type] ?? 'ℹ️';
  }
}
