import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandComponent } from '../../shared/components/brand/brand.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

/** The top bar on phones and small tablets; larger screens have the menu beside the page. */
@Component({
  selector: 'app-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, BrandComponent, IconComponent],
  template: `
    <header>
      <button
        type="button"
        aria-label="Menu"
        [attr.aria-expanded]="menuOpen()"
        (click)="toggleSidebar.emit()"
      >
        <app-icon name="menu" [size]="24" />
      </button>
      <a routerLink="/dashboard" aria-label="OlaVet, dashboard"><app-brand /></a>
    </header>
  `,
  styles: [
    `
      header {
        display: none;
        position: sticky;
        top: 0;
        z-index: 50;
        align-items: center;
        gap: 0.5rem;
        height: 56px;
        padding: 0 0.5rem;
        background: var(--petrol-deep);
        color: #fff;
      }
      button {
        display: grid;
        place-items: center;
        width: 44px;
        height: 44px;
        border: 0;
        background: none;
        color: inherit;
      }
      a {
        color: inherit;
        font-size: 1.25rem;
        text-decoration: none;
      }
      @media (max-width: 860px) {
        header {
          display: flex;
        }
      }
    `,
  ],
})
export class HeaderComponent {
  /** Whether the menu is showing (the shell owns it). */
  readonly menuOpen = input(false);
  readonly toggleSidebar = output<void>();
}
