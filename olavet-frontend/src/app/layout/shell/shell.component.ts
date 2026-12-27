import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SidebarComponent } from '../sidebar/sidebar.component';
import { HeaderComponent } from '../header/header.component';

@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SidebarComponent, HeaderComponent],
  template: `
    <div class="app-shell" [class.sidebar-collapsed]="collapsed()">
      <app-sidebar [collapsed]="collapsed()" (collapseToggle)="toggle()" />
      <div class="main-area">
        <app-header (toggleSidebar)="toggle()" />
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
      .content {
        flex: 1;
        padding: 1.5rem 2rem;
        overflow-y: auto;
      }

      @media (max-width: 768px) {
        .main-area {
          margin-left: 0 !important;
        }
      }
    `,
  ],
})
export class ShellComponent {
  protected readonly collapsed = signal(false);

  protected toggle(): void {
    this.collapsed.update((c) => !c);
  }
}
