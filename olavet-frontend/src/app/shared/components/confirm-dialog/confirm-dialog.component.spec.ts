import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { press, textOf } from '../../../../testing';
import { ConfirmDialogComponent } from './confirm-dialog.component';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmDialogComponent],
  template: `
    <app-confirm-dialog
      [isOpen]="open()"
      title="Cancel this visit?"
      message="The fee goes back to the wallet."
      confirmText="Cancel visit"
      cancelText="Keep it"
      (confirmed)="answers.push('yes')"
      (cancelled)="answers.push('no')"
    >
      <label>Why (optional) <textarea></textarea></label>
    </app-confirm-dialog>
  `,
})
class HostComponent {
  readonly open = signal(true);
  readonly answers: string[] = [];
}

describe('ConfirmDialogComponent', () => {
  const show = async () => {
    const fixture = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const dialog = (fixture.nativeElement as HTMLElement).querySelector('dialog')!;
    return { fixture, dialog, answers: fixture.componentInstance.answers };
  };

  it('asks its question in a modal named by its title, with the fields put into it', async () => {
    const { dialog } = await show();
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('role')).toBe('alertdialog');
    expect(dialog.getAttribute('aria-label')).toBe('Cancel this visit?');
    expect(textOf(dialog)).toBe(
      'Cancel this visit? The fee goes back to the wallet. Why (optional) Keep it Cancel visit',
    );
  });

  it('is empty and closed until it is needed', async () => {
    const { fixture, dialog } = await show();
    fixture.componentInstance.open.set(false);
    await fixture.whenStable();
    expect(dialog.open).toBe(false);
    expect(textOf(dialog)).toBe('');
  });

  it('means yes only by its own button', async () => {
    const { dialog, answers } = await show();
    press(dialog, 'Cancel visit');
    expect(answers).toEqual(['yes']);
  });

  it('means no by the other button, a press outside and Escape, and leaves closing to its page', async () => {
    const { dialog, answers } = await show();
    press(dialog, 'Keep it');
    dialog.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    const escape = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escape);
    expect(answers).toEqual(['no', 'no', 'no']);
    expect(escape.defaultPrevented).toBe(true);

    dialog.querySelector('textarea')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(answers).toHaveLength(3); // inside is not outside
  });
});
