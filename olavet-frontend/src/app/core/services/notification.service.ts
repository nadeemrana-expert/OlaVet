import { Injectable, signal } from '@angular/core';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
  duration?: number;
}

/** Toasts shown by the app-toast host. A signal, so the host re-renders when one is added or dismissed. */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private counter = 0;
  private readonly state = signal<ToastMessage[]>([]);
  readonly toasts = this.state.asReadonly();

  /** A new success replaces the last one, so saving row after row doesn't pile toasts over the page. */
  success(title: string, message = ''): void {
    this.state.update((toasts) => toasts.filter((t) => t.type !== 'success'));
    this.show({ type: 'success', title, message });
  }

  error(title: string, message = ''): void {
    this.show({ type: 'error', title, message, duration: 8000 });
  }

  warning(title: string, message = ''): void {
    this.show({ type: 'warning', title, message });
  }

  info(title: string, message = ''): void {
    this.show({ type: 'info', title, message });
  }

  dismiss(id: number): void {
    this.state.update((toasts) => toasts.filter((t) => t.id !== id));
  }

  /** Saying the same thing again replaces it: a page that loads five things offline says "No connection" once. */
  private show(toast: Omit<ToastMessage, 'id'>): void {
    const id = ++this.counter;
    const others = this.state().filter(
      (t) => t.title !== toast.title || t.message !== toast.message,
    );
    this.state.set([...others, { ...toast, id }]);
    setTimeout(() => this.dismiss(id), toast.duration ?? 5000);
  }
}
