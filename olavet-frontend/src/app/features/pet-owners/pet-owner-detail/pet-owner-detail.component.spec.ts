import { TestPage, pageOf } from '../../../../testing';
import { PetOwnerDetailComponent } from './pet-owner-detail.component';

const OWNER = {
  petOwnerId: 3,
  ownerName: 'Mahnoor Khan',
  email: 'mahnoor@example.test',
  contactNumber: '+92 300 0000101',
  homeAddress: 'House 42, Lahore',
  wallet: 1000,
};
const PETS = [
  { petId: 1, name: 'Bruno', species: 'Dog', nextVisitAt: '2026-12-31T05:00:00Z' },
  { petId: 2, name: 'Mano', species: 'Cat' },
];
const visit = (vetAppointmentId: number, appointmentDateTime: string, reason: string) => ({
  vetAppointmentId,
  appointmentDateTime,
  appointmentType: 'Clinic',
  status: appointmentDateTime > '2026-12-30' ? 'Confirmed' : 'Completed',
  reason,
  petName: 'Bruno',
  petSpecies: 'Dog',
  ownerName: 'Mahnoor Khan',
  vetName: 'Dr. Ayesha Khan',
});
const movement = {
  walletTransactionId: 1,
  type: 'TopUp',
  amount: 1000,
  balanceAfter: 1000,
  reference: 'Top-up: bank transfer',
  createdAt: '2026-12-29T08:00:00Z',
};
const MOVEMENTS = '/petowners/3/wallet-transactions';

describe('PetOwnerDetailComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(role: string, visits: object[] = []) {
    const page = await TestPage.open(PetOwnerDetailComponent, {
      role,
      session: {
        permissions:
          role === 'Admin' ? ['petowners.update', 'pets.create', 'appointments.create'] : [],
      },
      at: '/pet-owners/3',
      path: 'pet-owners/:id',
    });
    await page.answer('/petowners/3', role === 'Admin' ? OWNER : { ...OWNER, wallet: null });
    await page.answer('/pets/owner/3', PETS);
    await page.answer('/appointments/vet/owner/3', visits);
    await page.answer('/appointments/lab/owner/3', []);
    return page;
  }

  it('says how to reach them, and offers a visit only for the pet without one', async () => {
    const page = await open('Admin');
    await page.answer(MOVEMENTS, pageOf([movement]));
    expect(page.all('h1')).toEqual(['Mahnoor Khan']);
    const links = [...page.screen.querySelectorAll('.meta a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['tel:+92 300 0000101', 'mailto:mahnoor@example.test']);
    expect(page.all('.pets .row-title')).toEqual(['Bruno', 'Mano']);
    expect(page.all('.pets .btn-sm')).toEqual(['Book a visit for Mano']);
    const add = [...page.screen.querySelectorAll('a')].find((a) => a.textContent === 'Add a pet');
    expect(add?.getAttribute('href')).toBe('/pets/new?ownerId=3');
    expect(page.text).toContain('Top-up: bank transfer');
  });

  it('puts what is coming first, and the latest of what is over', async () => {
    const past = [1, 2, 3, 4, 5, 6, 7].map((day) =>
      visit(day, `2026-11-0${day}T05:00:00Z`, `Past ${day}`),
    );
    const coming = [
      visit(8, '2027-01-02T05:00:00Z', 'Later'),
      visit(9, '2026-12-31T05:00:00Z', 'Sooner'),
    ];
    const page = await open('Admin', [...past, ...coming]);
    const [first, second] = page.all('app-appointment-rows');
    expect(first.indexOf('Sooner')).toBeLessThan(first.indexOf('Later'));
    expect(first).not.toContain('Mahnoor Khan');
    expect(second).toContain('Past 7');
    expect(second).not.toContain('Past 2');
    await page.press('Show 2 more');
    expect(page.all('app-appointment-rows')[1]).toContain('Past 1');
  });

  it('shows a vet neither the wallet nor what only an admin does', async () => {
    const page = await open('Vet');
    page.http.verify(); // no request for the movements
    expect(page.all('h2')).toEqual(['Pets']);
    for (const text of ['Wallet', 'Edit', 'Add a pet']) expect(page.text).not.toContain(text);
    expect(page.all('.back-link')).toEqual(['Clients']);
  });

  it('shows the new movement and balance after a top-up', async () => {
    const page = await open('Admin');
    await page.answer(MOVEMENTS, pageOf([]));
    expect(page.text).toContain('Nothing has been paid in or out yet.');
    await page.press('Top up');
    for (const text of ['5,000', 'Cash at reception']) {
      const tile = [...page.screen.querySelectorAll('.choice')].find((c) =>
        c.textContent?.includes(text),
      );
      tile!.querySelector('input')!.click();
      await page.settle();
    }
    await page.press('Add Rs 5,000');
    await page.answer('/petowners/3/add-funds', { ...OWNER, wallet: 6000 });
    await page.answer(MOVEMENTS, pageOf([movement]), { page: '1' });
    expect(page.all('.balance')).toEqual(['Rs 6,000']);
    expect(page.text).toContain('Top-up: bank transfer');
  });
});
