import { AuthResponse } from '../../core/models';
import { RoleNames } from '../../core/constants/permissions';

export interface NavItem {
  label: string;
  icon: string;
  route: string;
}

const DASHBOARD: NavItem = { label: 'Dashboard', icon: '📊', route: '/dashboard' };

type Session = Pick<AuthResponse, 'roles' | 'vetId' | 'labId' | 'storeId'>;

/**
 * The menu for a role, in that role's words and order: an owner looks for a vet, a vet opens their own profile.
 * It only decides what is offered; the route guards and the API decide what is allowed. Staff whose account isn't
 * linked to a vet, lab or pharmacy have no page of their own to link to, so that entry is left out.
 */
export function navItemsFor(user: Session | null): NavItem[] {
  const is = (role: string) => user?.roles.includes(role) ?? false;

  if (is(RoleNames.Admin)) {
    return [
      DASHBOARD,
      { label: 'Appointments', icon: '📅', route: '/appointments' },
      { label: 'Pets', icon: '🐾', route: '/pets' },
      { label: 'Pet Owners', icon: '👤', route: '/pet-owners' },
      { label: 'Medical Records', icon: '📋', route: '/medical-records' },
      { label: 'Veterinarians', icon: '👨‍⚕️', route: '/vets' },
      { label: 'Labs', icon: '🔬', route: '/labs' },
      { label: 'Pharmacies', icon: '💊', route: '/stores' },
      { label: 'Orders', icon: '🧾', route: '/orders' },
      { label: 'Reviews', icon: '⭐', route: '/reviews' },
      { label: 'Catalogue', icon: '📚', route: '/catalogue' },
      { label: 'Staff Accounts', icon: '👥', route: '/staff' },
    ];
  }

  if (is(RoleNames.Vet)) {
    return [
      DASHBOARD,
      { label: 'Appointments', icon: '📅', route: '/appointments' },
      { label: 'My Patients', icon: '🐾', route: '/pets' },
      { label: 'My Clients', icon: '👤', route: '/pet-owners' },
      { label: 'Medical Records', icon: '📋', route: '/medical-records' },
      { label: 'My Reviews', icon: '⭐', route: '/reviews' },
      ...own(user?.vetId, { label: 'My Profile & Hours', icon: '👨‍⚕️', route: '/vets' }),
    ];
  }

  if (is(RoleNames.LabTechnician)) {
    return [
      DASHBOARD,
      { label: 'Appointments', icon: '📅', route: '/appointments' },
      ...own(user?.labId, { label: 'My Lab', icon: '🔬', route: '/labs' }),
      { label: 'Lab Reviews', icon: '⭐', route: '/reviews' },
    ];
  }

  if (is(RoleNames.StoreManager)) {
    return [
      DASHBOARD,
      { label: 'Orders', icon: '🧾', route: '/orders' },
      ...own(user?.storeId, { label: 'My Pharmacy', icon: '💊', route: '/stores' }),
      { label: 'Pharmacy Reviews', icon: '⭐', route: '/reviews' },
    ];
  }

  if (is(RoleNames.PetOwner)) {
    return [
      DASHBOARD,
      { label: 'My Pets', icon: '🐾', route: '/pets' },
      { label: 'My Appointments', icon: '📅', route: '/appointments' },
      { label: 'Medical Records', icon: '📋', route: '/medical-records' },
      { label: 'Find a Vet', icon: '👨‍⚕️', route: '/vets' },
      { label: 'Labs', icon: '🔬', route: '/labs' },
      { label: 'Pharmacies', icon: '💊', route: '/stores' },
      { label: 'My Orders', icon: '🧾', route: '/orders' },
      { label: 'My Wallet', icon: '💰', route: '/wallet' },
      { label: 'My Reviews', icon: '⭐', route: '/reviews' },
    ];
  }

  return [DASHBOARD];
}

/** The entry for the user's own profile page, or nothing when the account isn't linked to one. */
function own(id: number | null | undefined, item: NavItem): NavItem[] {
  return id == null ? [] : [{ ...item, route: `${item.route}/${id}` }];
}
