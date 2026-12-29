import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { navItemsFor } from './nav-items';

@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  private readonly auth = inject(AuthService);

  readonly collapsed = input(false);
  /** On phones the menu is hidden until opened from the header. */
  readonly open = input(false);
  readonly collapseToggle = output<void>();
  /** A menu entry was chosen (so a phone can close the menu). */
  readonly navigated = output<void>();

  /** Recomputed when the user (and so their role) changes. */
  protected readonly visibleItems = computed(() => navItemsFor(this.auth.currentUser()));
}
