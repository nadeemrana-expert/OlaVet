import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { BrandComponent } from '../../shared/components/brand/brand.component';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog/confirm-dialog.component';
import { UnsavedChanges } from '../../shared/unsaved-changes';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { TabBarComponent } from '../tab-bar/tab-bar.component';

/** The frame around every signed-in page: the menu beside it, or under it on phones. */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RouterOutlet,
    BrandComponent,
    ConfirmDialogComponent,
    SidebarComponent,
    TabBarComponent,
  ],
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
  template: `
    <a class="skip" href="#content" (click)="skip($event, content)">Skip to content</a>
    <app-sidebar [open]="menuOpen()" (navigated)="menuOpen.set(false)" />
    @if (menuOpen()) {
      <button
        type="button"
        class="backdrop"
        aria-label="Close menu"
        (click)="menuOpen.set(false)"
      ></button>
    }
    <div class="page">
      <header>
        <a routerLink="/dashboard" aria-label="OlaVet, home"><app-brand /></a>
      </header>
      <main id="content" #content tabindex="-1">
        <router-outlet />
      </main>
    </div>
    <app-tab-bar [menuOpen]="menuOpen()" (menu)="menuOpen.set(true)" />
    <app-confirm-dialog
      [isOpen]="unsaved.asking()"
      title="Leave without saving?"
      message="Your changes on this page haven't been saved yet."
      confirmText="Leave"
      cancelText="Stay"
      (confirmed)="unsaved.answer(true)"
      (cancelled)="unsaved.answer(false)"
    />
  `,
  styles: [
    `
      .page {
        min-width: 0;
        margin-left: 248px;
      }
      header {
        display: none;
      }
      main {
        max-width: 1180px;
        padding: 2rem var(--page-pad) 4rem;
        outline: none;
      }
      .skip {
        --focus: var(--ink);
        position: fixed;
        top: 0.5rem;
        left: 0.5rem;
        z-index: 200;
        padding: 0.6rem 1rem;
        border-radius: var(--radius);
        background: var(--marigold);
        color: var(--ink);
        font-weight: 600;
        outline-offset: -5px;
        transform: translateY(-200%);

        &:focus {
          transform: none;
        }
      }
      .backdrop {
        display: none;
      }
      @media (max-width: 860px) {
        .page {
          margin-left: 0;
        }
        /* Scrolls away with the page: a phone's screen is for the page itself. */
        header {
          --focus: var(--marigold);
          display: grid;
          place-items: center;
          height: 50px;
          background: var(--petrol-deep);
          color: #fff;

          a {
            display: flex;
            align-items: center;
            height: 100%;
            color: inherit;
            font-size: 1.2rem;
            text-decoration: none;
          }
        }
        main {
          padding: 1.25rem var(--page-pad) calc(var(--tab-bar) + 2.5rem);
        }
        .backdrop {
          display: block;
          position: fixed;
          inset: 0;
          z-index: 90;
          border: 0;
          background: rgb(8 30 32 / 55%);
        }
      }
    `,
  ],
})
export class ShellComponent {
  protected readonly unsaved = inject(UnsavedChanges);

  /** Phones only: the whole menu slides in over the page. */
  protected readonly menuOpen = signal(false);

  /** With a base href, "#content" alone would navigate to the home page. */
  protected skip(event: Event, content: HTMLElement): void {
    event.preventDefault();
    content.focus();
  }
}
