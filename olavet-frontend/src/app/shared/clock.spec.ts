import { TestBed } from '@angular/core/testing';
import { Clock } from './clock';

describe('Clock', () => {
  afterEach(() => vi.useRealTimers());

  it('keeps up with the time, and stops with the app', () => {
    vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z') });
    const clock = TestBed.inject(Clock);
    vi.advanceTimersByTime(60_000);
    expect(clock.now().toISOString()).toBe('2026-12-30T05:01:00.000Z');
    TestBed.resetTestingModule();
    expect(vi.getTimerCount()).toBe(0);
  });
});
