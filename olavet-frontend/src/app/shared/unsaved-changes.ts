import { DestroyRef, Injectable, Signal, computed, effect, inject, signal } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { AuthService } from '../core/services/auth.service';

/**
 * Leaving a page asks first while something on it isn't saved. An editor with a Save button says when that is,
 * wherever it is placed, and the route of the page has the guard:
 *
 *   constructor() { inject(UnsavedChanges).watch(this.changed); }
 *   { path: ':id/hours', canDeactivate: [unsavedChangesGuard], … }
 */
@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  private readonly editors = new Set<Signal<boolean>>();
  private readonly waiting = signal<((leave: boolean) => void) | null>(null);

  /** The question is open. The shell shows it. */
  readonly asking = computed(() => this.waiting() !== null);

  /** Call it while the editor is being constructed. */
  watch(changed: Signal<boolean>): void {
    this.editors.add(changed);
    inject(DestroyRef).onDestroy(() => this.editors.delete(changed));
    // Closing or reloading the tab: here the browser asks, in words of its own.
    effect((onCleanup) => {
      if (!changed()) return;
      addEventListener('beforeunload', keepOpen);
      onCleanup(() => removeEventListener('beforeunload', keepOpen));
    });
  }

  /** At once when there is nothing to lose, otherwise when the question is answered. */
  mayLeave(): boolean | Promise<boolean> {
    if (![...this.editors].some((changed) => changed())) return true;
    this.answer(false); // an earlier question nobody answered
    return new Promise((resolve) => this.waiting.set(resolve));
  }

  answer(leave: boolean): void {
    this.waiting()?.(leave);
    this.waiting.set(null);
  }
}

const keepOpen = (event: BeforeUnloadEvent) => event.preventDefault();

/** Once the session is over there is nothing left to save with, so the way to the login page is free. */
export const unsavedChangesGuard: CanDeactivateFn<unknown> = () =>
  !inject(AuthService).isAuthenticated() || inject(UnsavedChanges).mayLeave();
