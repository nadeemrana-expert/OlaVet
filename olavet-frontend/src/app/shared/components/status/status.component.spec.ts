import { TestBed } from '@angular/core/testing';
import { StatusComponent, statusLabel } from './status.component';

describe('StatusComponent', () => {
  const show = (value: string, of: 'visit' | 'order' = 'visit') => {
    const fixture = TestBed.createComponent(StatusComponent);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('of', of);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('span')!;
  };

  it('makes only what waits for an answer stand out', () => {
    expect(show('Pending').className).toBe('ask');
    expect(show('Confirmed').className).toBe('on');
    expect(show('Delivered', 'order').className).toBe('done');
  });

  it('writes statuses as people do, and shows one it does not know as it came', () => {
    expect(show('NoShow').textContent).toBe('No-show');
    expect(statusLabel('Archived')).toBe('Archived');
  });

  it('means something else by the same status of an order', () => {
    expect(['Pending', 'Confirmed'].map((s) => statusLabel(s, 'order'))).toEqual([
      'Unconfirmed',
      'Being packed',
    ]);
  });
});
