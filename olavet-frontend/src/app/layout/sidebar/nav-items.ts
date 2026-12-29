import { AuthResponse } from '../../core/models';
import { RoleNames } from '../../core/constants/permissions';
import { IconName } from '../../shared/components/icon/icons';

export interface NavItem {
  label: string;
  icon: IconName;
  route: string;
  /** Starts a new section of the menu with this heading. */
  section?: string;
}

const DASHBOARD: NavItem = { label: 'Dashboard', icon: 'home', route: '/dashboard' };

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
      { label: 'Appointments', icon: 'calendar', route: '/appointments', section: 'Care' },
      { label: 'Pets', icon: 'paw', route: '/pets' },
      { label: 'Pet Owners', icon: 'users', route: '/pet-owners' },
      { label: 'Medical Records', icon: 'records', route: '/medical-records' },
      { label: 'Veterinarians', icon: 'vet', route: '/vets', section: 'Partners' },
      { label: 'Labs', icon: 'lab', route: '/labs' },
      { label: 'Pharmacies', icon: 'pill', route: '/stores' },
      { label: 'Orders', icon: 'receipt', route: '/orders' },
      { label: 'Reviews', icon: 'star', route: '/reviews' },
      { label: 'Catalogue', icon: 'catalogue', route: '/catalogue', section: 'Set up' },
      { label: 'Staff Accounts', icon: 'staff', route: '/staff' },
    ];
  }

  if (is(RoleNames.Vet)) {
    return [
      DASHBOARD,
      { label: 'Appointments', icon: 'calendar', route: '/appointments' },
      { label: 'My Patients', icon: 'paw', route: '/pets' },
      { label: 'My Clients', icon: 'users', route: '/pet-owners' },
      { label: 'Medical Records', icon: 'records', route: '/medical-records' },
      { label: 'My Reviews', icon: 'star', route: '/reviews' },
      ...own(user?.vetId, { label: 'My Profile & Hours', icon: 'vet', route: '/vets' }),
    ];
  }

  if (is(RoleNames.LabTechnician)) {
    return [
      DASHBOARD,
      { label: 'Appointments', icon: 'calendar', route: '/appointments' },
      ...own(user?.labId, { label: 'My Lab', icon: 'lab', route: '/labs' }),
      { label: 'Lab Reviews', icon: 'star', route: '/reviews' },
    ];
  }

  if (is(RoleNames.StoreManager)) {
    return [
      DASHBOARD,
      { label: 'Orders', icon: 'receipt', route: '/orders' },
      ...own(user?.storeId, { label: 'My Pharmacy', icon: 'pill', route: '/stores' }),
      { label: 'Pharmacy Reviews', icon: 'star', route: '/reviews' },
    ];
  }

  if (is(RoleNames.PetOwner)) {
    return [
      DASHBOARD,
      { label: 'My Pets', icon: 'paw', route: '/pets', section: 'My pets' },
      { label: 'My Appointments', icon: 'calendar', route: '/appointments' },
      { label: 'Medical Records', icon: 'records', route: '/medical-records' },
      { label: 'Find a Vet', icon: 'vet', route: '/vets', section: 'Book and buy' },
      { label: 'Labs', icon: 'lab', route: '/labs' },
      { label: 'Pharmacies', icon: 'pill', route: '/stores' },
      { label: 'My Orders', icon: 'receipt', route: '/orders', section: 'My account' },
      { label: 'My Wallet', icon: 'wallet', route: '/wallet' },
      { label: 'My Reviews', icon: 'star', route: '/reviews' },
    ];
  }

  return [DASHBOARD];
}

/** The entry for the user's own profile page, or nothing when the account isn't linked to one. */
function own(id: number | null | undefined, item: NavItem): NavItem[] {
  return id == null ? [] : [{ ...item, route: `${item.route}/${id}` }];
}
