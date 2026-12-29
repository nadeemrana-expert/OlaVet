import { navItemsFor } from './nav-items';

const labels = (roles: string[], ids = {}) => navItemsFor({ roles, ...ids }).map((i) => i.label);
const routes = (roles: string[], ids = {}) => navItemsFor({ roles, ...ids }).map((i) => i.route);

describe('navItemsFor', () => {
  it('sends staff to their own page, not to the directory of everyone', () => {
    expect(routes(['Vet'], { vetId: 4 })).toContain('/vets/4');
    expect(routes(['Vet'], { vetId: 4 })).not.toContain('/vets');
    expect(routes(['LabTechnician'], { labId: 2 })).toContain('/labs/2');
    expect(routes(['LabTechnician'], { labId: 2 })).not.toContain('/labs');
    expect(routes(['StoreManager'], { storeId: 3 })).toContain('/stores/3');
    expect(routes(['StoreManager'], { storeId: 3 })).not.toContain('/stores');
  });

  it('leaves out the own page of an account that is not linked to one', () => {
    expect(labels(['Vet'], { vetId: null })).not.toContain('My Profile & Hours');
  });

  it('keeps the shopping and wallet pages to pet owners', () => {
    expect(labels(['PetOwner'])).toEqual(
      expect.arrayContaining(['Find a Vet', 'Pharmacies', 'My Wallet']),
    );
    for (const role of ['Vet', 'LabTechnician', 'StoreManager', 'Admin']) {
      expect(labels([role])).not.toContain('My Wallet');
    }
  });

  it('shows only the dashboard when signed out', () => {
    expect(navItemsFor(null).map((i) => i.route)).toEqual(['/dashboard']);
  });
});
