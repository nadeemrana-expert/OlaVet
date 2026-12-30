import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../core/services/auth.service';
import { ShellComponent } from '../layout/shell/shell.component';
import { press, signIn, textOf } from '../../testing';
import { UnsavedChanges, unsavedChangesGuard } from './unsaved-changes';

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: `<h1>Hours</h1>` })
class EditorComponent {
  readonly changed = signal(false);
  constructor() {
    inject(UnsavedChanges).watch(this.changed);
  }
}

describe('leaving a page with unsaved changes', () => {
  let harness: RouterTestingHarness;
  let changed: EditorComponent['changed'];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          {
            path: '',
            component: ShellComponent,
            children: [
              { path: 'hours', component: EditorComponent, canDeactivate: [unsavedChangesGuard] },
              { path: '**', children: [] },
            ],
          },
          { path: 'auth/login', children: [] },
        ]),
      ],
    });
    signIn('Vet');
    harness = await RouterTestingHarness.create('/hours');
    changed = (
      harness.routeDebugElement!.query((e) => e.componentInstance instanceof EditorComponent)
        .componentInstance as EditorComponent
    ).changed;
  });

  const dialog = () =>
    (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLDialogElement>(
      'dialog[aria-label="Leave without saving?"]',
    )!;
  const url = () => TestBed.inject(Router).url;
  const leave = async () => {
    const left = TestBed.inject(Router).navigateByUrl('/vets/4');
    await new Promise((done) => setTimeout(done)); // the guard has run, and may be waiting for an answer
    await harness.fixture.whenStable();
    return left;
  };

  it('is free while there is nothing to lose', async () => {
    await leave();
    expect(url()).toBe('/vets/4');
  });

  it('asks, and stays or goes as answered', async () => {
    changed.set(true);

    void leave();
    await vi.waitFor(() => expect(dialog().open).toBe(true));
    expect(textOf(dialog())).toContain("Your changes on this page haven't been saved yet.");
    press(dialog(), 'Stay');
    await harness.fixture.whenStable();
    expect(url()).toBe('/hours');
    expect(dialog().open).toBe(false);

    void leave();
    await vi.waitFor(() => expect(dialog().open).toBe(true));
    press(dialog(), 'Leave');
    await vi.waitFor(() => expect(url()).toBe('/vets/4'));
  });

  it("doesn't stand in the way when the session is over", async () => {
    changed.set(true);
    TestBed.inject(AuthService).endSession();
    await vi.waitFor(() => expect(url()).toBe('/auth/login'));
  });

  it('lets the browser ask before the tab closes, only while something would be lost', async () => {
    const closing = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(closing()).toBe(false);

    changed.set(true);
    await harness.fixture.whenStable();
    expect(closing()).toBe(true);

    changed.set(false);
    await harness.fixture.whenStable();
    expect(closing()).toBe(false);
  });
});
