import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { press, textOf } from '../../../../testing';
import { LoadStateComponent } from './load-state.component';

describe('LoadStateComponent', () => {
  it('says what is loading, and offers another try when it failed', () => {
    const list = {
      value: signal(undefined),
      loading: signal(true),
      failed: signal(false),
      reload: vi.fn(),
    };
    const fixture = TestBed.createComponent(LoadStateComponent);
    fixture.componentRef.setInput('of', list);
    fixture.componentRef.setInput('what', 'Your pets');
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(textOf(element.querySelector('[role=status]'))).toBe('Loading: Your pets');

    list.loading.set(false);
    list.failed.set(true);
    fixture.detectChanges();
    expect(textOf(element)).toBe('Your pets could not be loaded Try again');
    press(element, 'Try again');
    expect(list.reload).toHaveBeenCalledOnce();

    list.failed.set(false);
    fixture.detectChanges();
    expect(textOf(element)).toBe('');
  });
});
