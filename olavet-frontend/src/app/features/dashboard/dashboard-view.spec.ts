import { cardsFor, soonest, viewFor, visitItem } from './dashboard-view';
import { VetAppointment } from '../../core/models';

describe('dashboard view', () => {
  it('shows an owner their wallet as money, linking to the wallet page', () => {
    const wallet = cardsFor({ role: 'PetOwner', walletBalance: 10300 }).find(
      (c) => c.label === 'Wallet balance',
    );

    expect(wallet).toMatchObject({ value: 10300, money: true, link: '/wallet' });
  });

  it('keeps clinic-wide panels to the admin and appointment panels away from pharmacies', () => {
    expect(viewFor('Vet').species).toBe('Your patients by species');
    expect(viewFor('PetOwner').species).toBeUndefined();
    expect(viewFor('StoreManager').appointments).toBeUndefined();
  });

  it('lists the five soonest, whichever order they arrive in', () => {
    const item = (when: string) => ({ when, what: '', status: 'Pending', link: [when] });
    const days = ['06', '02', '05', '01', '04', '03'].map((d) => item(`2026-01-${d}T05:00:00Z`));

    expect(soonest(days).map((i) => i.when.slice(8, 10))).toEqual(['01', '02', '03', '04', '05']);
  });

  it('names the other side of the appointment', () => {
    const visit = { petName: 'Rex', vetName: 'Dr. Khan', ownerName: 'Ann' } as VetAppointment;

    expect(visitItem(visit, 'PetOwner').what).toBe('Rex · Dr. Khan');
    expect(visitItem(visit, 'Vet').what).toBe('Rex · Ann');
  });
});
