import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SidebarComponent, HeaderComponent],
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
      <app-header [menuOpen]="menuOpen()" (toggleSidebar)="menuOpen.set(!menuOpen())" />
      <main id="content" #content tabindex="-1">
        <router-outlet />
      </main>
    </div>
  `,
  styles: [
    `
      .page {
        min-width: 0;
        margin-left: 248px;
      }
      main {
        max-width: 1180px;
        padding: 2rem 2.5rem 4rem;
        outline: none;
      }
      .skip {
        position: fixed;
        top: 0.5rem;
        left: 0.5rem;
        z-index: 200;
        padding: 0.6rem 1rem;
        border-radius: var(--radius);
        background: var(--marigold);
        color: var(--ink);
        font-weight: 600;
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
        main {
          padding: 1.25rem 1rem 3rem;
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
  /** Phones only: the menu slides in over the page. */
  protected readonly menuOpen = signal(false);

  /** With a base href, "#content" alone would navigate to the home page. */
  protected skip(event: Event, content: HTMLElement): void {
    event.preventDefault();
    content.focus();
  }
}
