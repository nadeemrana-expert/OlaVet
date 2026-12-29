import { TestBed } from '@angular/core/testing';
import { ToastComponent } from './toast.component';
import { NotificationService } from '../../../core/services/notification.service';

describe('ToastComponent', () => {
  afterEach(() => vi.useRealTimers());

  it('shows a toast as soon as it is raised and hides it once dismissed', async () => {
    const fixture = TestBed.createComponent(ToastComponent);
    const notify = TestBed.inject(NotificationService);
    const el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();

    // Raised from outside any template event, as the HTTP error interceptor does.
    notify.error('Server Error', 'Something went wrong.');
    await fixture.whenStable();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain('Something went wrong.');

    (el.querySelector('.toast-close') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelector('.toast')).toBeNull();
  });

  it('replaces the last success but keeps an error on screen', () => {
    vi.useFakeTimers();
    const notify = TestBed.inject(NotificationService);

    notify.error('Not saved');
    notify.success('First saved');
    notify.success('Second saved');

    expect(notify.toasts().map((t) => t.title)).toEqual(['Not saved', 'Second saved']);
  });

  it('dismisses a toast by itself after its duration', () => {
    vi.useFakeTimers();
    const notify = TestBed.inject(NotificationService);

    notify.success('Saved');
    expect(notify.toasts().length).toBe(1);
    vi.advanceTimersByTime(5000);
    expect(notify.toasts()).toEqual([]);
  });
});
