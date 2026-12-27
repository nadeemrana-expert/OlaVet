import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { RoleNames } from '../../core/constants/permissions';

interface NavItem {
  label: string;
  icon: string;
  route: string;
  roles?: string[];
}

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
  readonly collapseToggle = output<void>();

  private readonly navItems: NavItem[] = [
    { label: 'Dashboard', icon: '📊', route: '/dashboard' },
    {
      label: 'Appointments',
      icon: '📅',
      route: '/appointments',
      roles: [RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner, RoleNames.LabTechnician],
    },
    {
      label: 'Pets',
      icon: '🐾',
      route: '/pets',
      roles: [RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner],
    },
    {
      label: 'Veterinarians',
      icon: '👨‍⚕️',
      route: '/vets',
      roles: [RoleNames.Admin, RoleNames.PetOwner, RoleNames.Vet],
    },
    {
      label: 'Pet Owners',
      icon: '👤',
      route: '/pet-owners',
      roles: [RoleNames.Admin, RoleNames.Vet],
    },
    {
      label: 'Labs',
      icon: '🔬',
      route: '/labs',
      roles: [RoleNames.Admin, RoleNames.PetOwner, RoleNames.LabTechnician],
    },
    {
      label: 'Pharmacy',
      icon: '💊',
      route: '/stores',
      roles: [RoleNames.Admin, RoleNames.PetOwner, RoleNames.StoreManager],
    },
    {
      label: 'Orders',
      icon: '🧾',
      route: '/orders',
      roles: [RoleNames.Admin, RoleNames.PetOwner, RoleNames.StoreManager],
    },
    {
      label: 'Reviews',
      icon: '⭐',
      route: '/reviews',
      roles: [RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner],
    },
    {
      label: 'Medical Records',
      icon: '📋',
      route: '/medical-records',
      roles: [RoleNames.Admin, RoleNames.Vet, RoleNames.PetOwner],
    },
  ];

  /** Recomputed when the user (and so their roles) changes. */
  protected readonly visibleItems = computed(() => {
    const roles = this.auth.roles();
    return this.navItems.filter((item) => !item.roles || item.roles.some((r) => roles.includes(r)));
  });
}
