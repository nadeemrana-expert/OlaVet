import { AuthResponse } from '../../core/models';
import { RoleNames } from '../../core/constants/permissions';
import { IconName } from '../../shared/components/icon/icons';

export interface NavItem {
  label: string;
  icon: IconName;
  route: string;
  /** Starts a new section of the menu with this heading. */
  section?: string;
  /** Also in the tab bar on phones, under this (short) name. Four at most: the fifth is the menu itself. */
  tab?: string;
}

const home = (label: string): NavItem => ({ label, icon: 'home', route: '/dashboard', tab: label });

type Session = Pick<AuthResponse, 'roles' | 'vetId' | 'labId' | 'storeId'>;

/**
 * The menu for a role, in that role's words and order: an owner looks for a vet, a vet opens their own profile.
 * It only decides what is offered; the route guards and the API decide what is allowed. Staff whose account isn't
 * linked to a vet, lab or pharmacy have no page of their own to link to, so that entry is left out.
 */
export function navItemsFor(user: Session | null): NavItem[] {
  const is = (role: string) => user?.roles.includes(role) ?? false;
  const appointments: NavItem = {
    label: 'Appointments',
    icon: 'calendar',
    route: '/appointments',
    tab: 'Visits',
  };

  if (is(RoleNames.Admin)) {
    return [
      home('Overview'),
      { ...appointments, section: 'Care' },
      { label: 'Pets', icon: 'paw', route: '/pets' },
      { label: 'Pet owners', icon: 'users', route: '/pet-owners', tab: 'Owners' },
      { label: 'Medical records', icon: 'records', route: '/medical-records' },
      { label: 'Vets', icon: 'vet', route: '/vets', section: 'Partners' },
      { label: 'Labs', icon: 'lab', route: '/labs' },
      { label: 'Pharmacies', icon: 'pill', route: '/stores' },
      { label: 'Orders', icon: 'receipt', route: '/orders', tab: 'Orders' },
      { label: 'Reviews', icon: 'star', route: '/reviews' },
      { label: 'Catalogue', icon: 'catalogue', route: '/catalogue', section: 'Set up' },
      { label: 'Staff accounts', icon: 'staff', route: '/staff' },
    ];
  }

  if (is(RoleNames.Vet)) {
    return [
      home('Today'),
      appointments,
      { label: 'Patients', icon: 'paw', route: '/pets', tab: 'Patients' },
      { label: 'Clients', icon: 'users', route: '/pet-owners' },
      { label: 'Medical records', icon: 'records', route: '/medical-records', tab: 'Records' },
      { label: 'Reviews', icon: 'star', route: '/reviews' },
      ...own(user?.vetId, { label: 'Profile and hours', icon: 'vet', route: '/vets' }),
    ];
  }

  if (is(RoleNames.LabTechnician)) {
    return [
      home('Today'),
      appointments,
      ...own(user?.labId, { label: 'Tests and fees', icon: 'lab', route: '/labs', tab: 'Tests' }),
      { label: 'Reviews', icon: 'star', route: '/reviews', tab: 'Reviews' },
    ];
  }

  if (is(RoleNames.StoreManager)) {
    return [
      home('Today'),
      { label: 'Orders', icon: 'receipt', route: '/orders', tab: 'Orders' },
      ...own(user?.storeId, {
        label: 'Stock and prices',
        icon: 'pill',
        route: '/stores',
        tab: 'Stock',
      }),
      { label: 'Reviews', icon: 'star', route: '/reviews', tab: 'Reviews' },
    ];
  }

  if (is(RoleNames.PetOwner)) {
    return [
      home('Home'),
      { label: 'Pets', icon: 'paw', route: '/pets', tab: 'Pets' },
      appointments,
      { label: 'Medical records', icon: 'records', route: '/medical-records' },
      { label: 'Find a vet', icon: 'vet', route: '/vets', section: 'Book and buy' },
      { label: 'Labs', icon: 'lab', route: '/labs' },
      { label: 'Pharmacies', icon: 'pill', route: '/stores' },
      { label: 'Orders', icon: 'receipt', route: '/orders', section: 'Account', tab: 'Orders' },
      { label: 'Wallet', icon: 'wallet', route: '/wallet' },
      { label: 'Your reviews', icon: 'star', route: '/reviews' },
    ];
  }

  return [home('Home')];
}

/** The entry for the user's own profile page, or nothing when the account isn't linked to one. */
function own(id: number | null | undefined, item: NavItem): NavItem[] {
  return id == null ? [] : [{ ...item, route: `${item.route}/${id}` }];
}
