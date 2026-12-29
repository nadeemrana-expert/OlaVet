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
    <div class="app-shell" [class.sidebar-collapsed]="collapsed()">
      <app-sidebar
        [collapsed]="collapsed()"
        [open]="menuOpen()"
        (collapseToggle)="toggle()"
        (navigated)="menuOpen.set(false)"
      />
      @if (menuOpen()) {
        <button
          type="button"
          class="backdrop"
          aria-label="Close menu"
          (click)="menuOpen.set(false)"
        ></button>
      }
      <div class="main-area">
        <app-header [menuOpen]="menuOpen()" (toggleSidebar)="menuOpen.set(!menuOpen())" />
        <main class="content">
          <router-outlet />
        </main>
      </div>
    </div>
  `,
  styles: [
    `
      .app-shell {
        display: flex;
        min-height: 100vh;
        background: #f5f7fb;
      }
      .main-area {
        flex: 1;
        display: flex;
        flex-direction: column;
        margin-left: 260px;
        transition: margin-left 0.3s ease;
      }
      .sidebar-collapsed .main-area {
        margin-left: 72px;
      }
      .main-area {
        min-width: 0;
      }
      .backdrop {
        display: none;
      }
      .content {
        flex: 1;
        padding: 1.5rem 2rem;
        overflow-y: auto;
      }

      @media (max-width: 768px) {
        .main-area {
          margin-left: 0 !important;
        }
        .content {
          padding: 1rem;
        }
        .backdrop {
          display: block;
          position: fixed;
          inset: 0;
          z-index: 90;
          border: none;
          background: rgba(0, 0, 0, 0.45);
        }
      }
    `,
  ],
})
export class ShellComponent {
  protected readonly collapsed = signal(false);
  /** Phones only: the menu slides in over the page. */
  protected readonly menuOpen = signal(false);

  protected toggle(): void {
    this.collapsed.update((c) => !c);
  }
}
