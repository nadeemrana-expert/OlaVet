import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';

/** The present as a signal, so "today" and "next" keep up on a screen that stays open all day. */
@Injectable({ providedIn: 'root' })
export class Clock {
  readonly now: Signal<Date>;

  constructor() {
    const now = signal(new Date());
    this.now = now.asReadonly();
    const timer = setInterval(() => now.set(new Date()), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
