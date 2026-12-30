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
    expect(labels(['Vet'], { vetId: null })).not.toContain('Profile and hours');
  });

  it('keeps the shopping and wallet pages to pet owners', () => {
    expect(labels(['PetOwner'])).toEqual(
      expect.arrayContaining(['Find a vet', 'Pharmacies', 'Wallet']),
    );
    for (const role of ['Vet', 'LabTechnician', 'StoreManager', 'Admin']) {
      expect(labels([role])).not.toContain('Wallet');
    }
  });

  it("fits a phone's tab bar: four short names at most, the home page first", () => {
    const ids = { vetId: 4, labId: 2, storeId: 3 };
    for (const role of ['Admin', 'Vet', 'LabTechnician', 'StoreManager', 'PetOwner']) {
      const tabs = navItemsFor({ roles: [role], ...ids }).filter((i) => i.tab);
      expect(tabs.length).toBeGreaterThan(2);
      expect(tabs.length).toBeLessThanOrEqual(4);
      expect(tabs[0].route).toBe('/dashboard');
    }
  });

  it('shows only the home page when signed out', () => {
    expect(navItemsFor(null).map((i) => i.route)).toEqual(['/dashboard']);
  });
});
