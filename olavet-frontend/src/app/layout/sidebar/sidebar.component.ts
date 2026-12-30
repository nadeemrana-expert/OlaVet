import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ROLE_LABELS } from '../../core/constants/permissions';
import { AvatarComponent } from '../../shared/components/avatar/avatar.component';
import { BrandComponent } from '../../shared/components/brand/brand.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { UnsavedChanges } from '../../shared/unsaved-changes';
import { navItemsFor } from './nav-items';

/** The menu for the signed-in role, with the account at its foot. On phones it slides in over the page. */
@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, AvatarComponent, BrandComponent, IconComponent],
  host: { '(document:keydown.escape)': 'userMenuOpen.set(false)' },
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
})
export class SidebarComponent {
  private readonly auth = inject(AuthService);
  private readonly unsaved = inject(UnsavedChanges);

  /** On phones the menu is hidden until opened from the top bar. */
  readonly open = input(false);
  /** A menu entry was chosen (so a phone can close the menu). */
  readonly navigated = output<void>();

  protected readonly userMenuOpen = signal(false);
  /** Recomputed when the user (and so their role) changes. */
  protected readonly visibleItems = computed(() => navItemsFor(this.auth.currentUser()));
  protected readonly name = computed(() => {
    const u = this.auth.currentUser();
    return u ? `${u.firstName ?? ''} ${u.lastName ?? ''}`.trim() : '';
  });
  protected readonly role = computed(() => {
    const role = this.auth.roles()[0];
    return role ? (ROLE_LABELS[role] ?? role) : '';
  });

  protected chosen(): void {
    this.userMenuOpen.set(false);
    this.navigated.emit();
  }

  protected async logout(): Promise<void> {
    this.userMenuOpen.set(false);
    if (await this.unsaved.mayLeave()) this.auth.logout();
  }
}
