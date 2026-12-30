import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { navItemsFor } from '../sidebar/nav-items';

/** Phones: the pages a role uses most, under the thumb, and the whole menu behind the last button. */
@Component({
  selector: 'app-tab-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, IconComponent],
  template: `
    <nav aria-label="Most used">
      @for (item of tabs(); track item.route) {
        <a [routerLink]="item.route" routerLinkActive="active" ariaCurrentWhenActive="page">
          <app-icon [name]="item.icon" [size]="22" />
          {{ item.tab }}
        </a>
      }
      <button
        type="button"
        aria-haspopup="true"
        [attr.aria-expanded]="menuOpen()"
        (click)="menu.emit()"
      >
        <app-icon name="menu" [size]="22" />
        Menu
      </button>
    </nav>
  `,
  styles: [
    `
      nav {
        display: none;
        position: fixed;
        inset: auto 0 0;
        z-index: 60;
        height: var(--tab-bar);
        padding: 0 0.25rem;
        border-top: 1px solid var(--line);
        background: var(--surface);
      }
      a,
      button {
        position: relative;
        display: grid;
        flex: 1 1 0;
        align-content: center;
        justify-items: center;
        gap: 0.15rem;
        min-width: 0;
        border: 0;
        background: none;
        color: var(--ink-soft);
        font-size: var(--text-s);
        font-weight: 550;
        line-height: 1.2;
        text-decoration: none;
        white-space: nowrap;

        &:focus-visible {
          outline-offset: -4px; /* they reach to the edge of the screen */
        }
      }
      .active {
        color: var(--petrol);
        font-weight: 650;

        &::before {
          content: '';
          position: absolute;
          inset: -1px 22% auto;
          height: 3px;
          border-radius: 0 0 3px 3px;
          background: var(--marigold);
        }
      }
      @media (max-width: 860px) {
        nav {
          display: flex;
        }
      }
    `,
  ],
})
export class TabBarComponent {
  private readonly auth = inject(AuthService);

  /** Whether the menu is showing (the shell owns it). */
  readonly menuOpen = input(false);
  readonly menu = output<void>();

  protected readonly tabs = computed(() =>
    navItemsFor(this.auth.currentUser()).filter((item) => item.tab),
  );
}
