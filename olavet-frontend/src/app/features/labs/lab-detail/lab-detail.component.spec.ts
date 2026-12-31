import { LabDetailComponent } from './lab-detail.component';
import { Lab } from '../../../core/models';
import { TestPage } from '../../../../testing';

const lab: Lab = {
  labId: 7,
  labName: 'Gulberg Vet Diagnostics',
  labAddress: '31 Main Boulevard, Lahore',
  contactNumber: '+92 42 0000 0201',
  specialization: 'Blood tests',
  discount: 10,
  isActive: true,
  averageRating: 4,
  reviewCount: 1,
};
const tests = [
  {
    labTestId: 1,
    labTestName: 'Blood count',
    labTestDescription: 'Red and white cells',
    listPrice: 2500,
    price: 2250,
    turnaroundTimeHours: 24,
  },
  {
    labTestId: 2,
    labTestName: 'Culture',
    labTestType: 'Microbiology',
    listPrice: 5000,
    price: 5000,
    turnaroundTimeHours: 72,
  },
];

describe('LabDetailComponent', () => {
  async function open(
    role: string,
    session: { permissions: string[]; labId?: number },
    more: Partial<Lab> = {},
  ) {
    const page = await TestPage.open(LabDetailComponent, {
      role,
      session,
      at: '/labs/7',
      path: 'labs/:id',
    });
    await page.answer('/labs/7', { ...lab, ...more });
    return page;
  }
  const owner = { permissions: ['appointments.create'] };

  it('tells an owner what is tested, how long it takes and what it costs', async () => {
    const page = await open('PetOwner', owner);
    await page.answer('/labs/7/tests', tests);
    await page.answer('/labs/7/reviews', [
      {
        reviewId: 1,
        rating: 4,
        comments: 'Results the same evening.',
        reviewDateTime: '2026-11-01T05:00:00Z',
        ownerName: 'Asad Dar',
      },
    ]);
    expect(page.all('h1')).toEqual(['Gulberg Vet Diagnostics']);
    expect(page.text).toContain('10% off every test.');
    expect(page.all('app-price-rows li')).toEqual([
      'Blood count Instead of Rs 2,500 Rs 2,250 Red and white cells Results in about 24 hours',
      'Culture Rs 5,000 Microbiology Results in about 3 days',
    ]);
    expect(page.text).toContain('Results the same evening.');
    expect(page.screen.querySelector('app-lab-tests-editor')).toBeNull();

    await page.press('Book tests');
    expect(page.url).toBe('/appointments/new?kind=lab&labId=7');
  });

  it('says nothing about a discount or reviews there are none of', async () => {
    const page = await open('PetOwner', owner, { discount: 0, reviewCount: 0, averageRating: 0 });
    await page.answer('/labs/7/tests', []);
    expect(page.text).not.toContain('off every test');
    expect(page.text).toContain('This lab offers no tests at the moment.');
    expect(page.all('h2')).toEqual(['Tests']);
  });

  it('is "Tests and fees" to its own technicians, who change them here', async () => {
    const page = await open('LabTechnician', { permissions: ['labs.update'], labId: 7 });
    expect(page.all('h1')).toEqual(['Tests and fees']);
    expect(page.screen.querySelector('.back-link')).toBeNull();
    expect(page.screen.querySelector('app-place-people')).toBeNull();
    expect(page.all('.actions a')).toEqual([]);
    expect(page.screen.querySelector('app-lab-tests-editor')).not.toBeNull();
    expect(page.text).not.toContain('Book tests');
    page.http.expectNone('/api/labs/7/tests');
  });

  it("shows another lab's technicians the price list only", async () => {
    const page = await open('LabTechnician', { permissions: ['labs.update'], labId: 8 });
    await page.answer('/labs/7/tests', tests);
    expect(page.all('h1')).toEqual(['Gulberg Vet Diagnostics']);
    expect(page.screen.querySelector('app-lab-tests-editor')).toBeNull();
  });

  it('gives an admin the editor and the reviews', async () => {
    const page = await open('Admin', { permissions: ['labs.update', 'appointments.create'] });
    await page.answer('/labs/7/reviews', []);
    const person = { firstName: 'Farah', email: 'f@example.test', isActive: true };
    await page.answer('/staff', [
      { ...person, userId: 1, lastName: 'Naveed', role: 'LabTechnician', entityId: 7 },
      { ...person, userId: 2, lastName: 'Elsewhere', role: 'LabTechnician', entityId: 8 },
      { ...person, userId: 3, lastName: 'Manager', role: 'StoreManager', entityId: 7 },
    ]);
    expect(page.all('app-place-people li')).toEqual([
      'Farah Naveed f@example.test Never signed in',
    ]);
    expect(page.all('h1')).toEqual(['Gulberg Vet Diagnostics']);
    expect(page.screen.querySelector('app-lab-tests-editor')).not.toBeNull();
    expect(page.all('h2')).toContain('What owners say');
    expect(page.all('.actions a')).toEqual(['Edit', 'Book tests']);
    await page.press('Add a person');
    expect(page.url).toBe('/staff/new?role=LabTechnician&at=7');
  });

  it('says so when there is no such lab', async () => {
    const page = await TestPage.open(LabDetailComponent, {
      role: 'PetOwner',
      at: '/labs/7',
      path: 'labs/:id',
    });
    await page.fail('/labs/7', 404);
    expect(page.text).toContain('This lab could not be found');
  });
});
