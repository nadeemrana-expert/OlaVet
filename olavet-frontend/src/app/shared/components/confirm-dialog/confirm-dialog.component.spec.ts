import { TestBed } from '@angular/core/testing';
import { ConfirmDialogComponent } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  const open = async () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('title', 'Delete pet?');
    await fixture.whenStable();
    const events: string[] = [];
    fixture.componentInstance.confirmed.subscribe(() => events.push('confirmed'));
    fixture.componentInstance.cancelled.subscribe(() => events.push('cancelled'));
    return { fixture, events, el: fixture.nativeElement as HTMLElement };
  };

  it('is hidden until opened', async () => {
    const fixture = TestBed.createComponent(ConfirmDialogComponent);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('is an accessible modal named by its title', async () => {
    const { el } = await open();
    const dialog = el.querySelector('[role="alertdialog"]');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('aria-label')).toBe('Delete pet?');
  });

  it('confirms only from the confirm button', async () => {
    const { el, events } = await open();
    (el.querySelector('.btn-confirm') as HTMLButtonElement).click();
    expect(events).toEqual(['confirmed']);
  });

  it('cancels from the cancel button, the backdrop and Escape', async () => {
    const { el, events } = await open();
    (el.querySelector('.btn-cancel') as HTMLButtonElement).click();
    (el.querySelector('.backdrop') as HTMLButtonElement).click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(events).toEqual(['cancelled', 'cancelled', 'cancelled']);
  });
});
