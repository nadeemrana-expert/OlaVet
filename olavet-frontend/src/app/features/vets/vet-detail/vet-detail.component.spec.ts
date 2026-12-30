import { VetDetailComponent } from './vet-detail.component';
import { Review, VetDetails } from '../../../core/models';
import { TestPage, textOf } from '../../../../testing';

const day = (dayOfWeek: 'Wednesday' | 'Thursday', startTime: string, endTime: string) => ({
  dayOfWeek,
  startTime,
  endTime,
  slotDurationMinutes: 30,
});
const sana: VetDetails = {
  vetId: 3,
  vetName: 'Dr. Sana Malik',
  specialization: 'Dermatology',
  yearsOfExperience: 9,
  clinicLocation: 'Model Town Skin & Ear Clinic, 8-C Block, Lahore',
  fee: 3000,
  contactNumber: '+92 42 0000 0103',
  email: 'sana@example.test',
  licenseNumber: 'PVMC-3',
  isActive: true,
  takesBookings: true,
  averageRating: 4,
  reviewCount: 1,
  nextAvailableAt: '2026-12-31T04:00:00Z',
  services: [{ serviceType: 'Check-up', serviceDescription: 'Skin and ears', serviceFee: 3000 }],
  qualifications: [{ qualificationName: 'DVM', institute: 'UVAS, Lahore', yearOfDegree: 2015 }],
  availability: [
    day('Wednesday', '09:00', '13:00'),
    day('Wednesday', '17:00', '20:00'),
    day('Thursday', '09:00', '13:00'),
  ],
};
const review: Review = {
  reviewId: 1,
  rating: 4,
  comments: 'Patient and kind.',
  reviewDateTime: '2026-12-01T05:00:00Z',
  ownerName: 'Asad Dar',
};
/** Half-hours from 9:00 AM on Thursday; the second one is taken. */
const slots = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    startTime: new Date(Date.UTC(2026, 11, 31, 4, 30 * i)).toISOString(),
    endTime: new Date(Date.UTC(2026, 11, 31, 4, 30 * (i + 1))).toISOString(),
    isAvailable: i !== 1,
  }));

describe('VetDetailComponent', () => {
  // A Wednesday, 10:00 AM at the clinic.
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(
    role: string,
    vet: Partial<VetDetails> = {},
    session: { permissions?: string[]; vetId?: number } = {
      permissions: ['appointments.create'],
    },
  ) {
    const page = await TestPage.open(VetDetailComponent, {
      role,
      session,
      at: '/vets/3',
      path: 'vets/:id',
    });
    await page.answer('/vets/3/details', { ...sana, ...vet });
    return page;
  }
  const SLOTS = '/appointments/vet/available-slots';

  it('tells an owner when they can come, what it costs and what others say', async () => {
    const page = await open('PetOwner');
    expect(await page.answer(SLOTS, slots(4))).toEqual({ vetId: '3', date: '2026-12-31' });
    await page.answer('/vets/3/reviews', [review]);

    expect(page.all('h1')).toEqual(['Dr. Sana Malik']);
    expect(page.all('.meta')).toEqual([
      "Dermatology, 9 years' experience ★ 4.0 out of 5, 1 review",
    ]);
    expect(page.all('h2')).toEqual([
      'Free tomorrow',
      'Services',
      'What owners say',
      'Qualifications',
      'Hours',
    ]);
    expect(page.all('app-free-times li')).toEqual([
      'Book 9:00 AM',
      'Book 10:00 AM',
      'Book 10:30 AM',
    ]);
    expect(page.all('app-price-rows li')).toEqual(['Check-up Rs 3,000 Skin and ears']);
    expect(page.all('.qualifications li')).toEqual(['DVM, 2015 UVAS, Lahore']);
    expect(page.text).toContain('Patient and kind.');
    expect(page.text).toContain('Model Town Skin & Ear Clinic, 8-C Block, Lahore');
    // For the clinic's own staff, not for owners.
    expect(page.text).not.toContain('PVMC-3');
    expect(page.text).not.toContain('sana@example.test');
    expect(page.text).not.toContain('Edit');
  });

  it('starts a booking with the vet, or with one of the free times too', async () => {
    const page = await open('PetOwner');
    await page.answer(SLOTS, slots(4));
    const leadsTo = (text: string) =>
      [...page.screen.querySelectorAll('a')]
        .find((link) => textOf(link).endsWith(text))!
        .getAttribute('href');
    expect(leadsTo('Book a visit')).toBe('/appointments/new?vetId=3');
    expect(leadsTo('Other days')).toBe('/appointments/new?vetId=3');
    await page.press('10:30 AM');
    expect(page.url).toBe('/appointments/new?vetId=3&at=2026-12-31T05:30:00.000Z');
  });

  it('shows two lines of a day with many free times', async () => {
    const page = await open('PetOwner');
    await page.answer(SLOTS, slots(12)); // 11 of them free
    const tiles = page.all('app-free-times li');
    expect(tiles).toHaveLength(8);
    expect(tiles[7]).toBe('4 more');
  });

  it('still offers the first free time when the others could not be loaded', async () => {
    const page = await open('PetOwner');
    await page.fail(SLOTS);
    expect(page.all('app-free-times li')).toEqual(['Book 9:00 AM']);
  });

  it('says when nothing is free, and lets them look further ahead', async () => {
    const page = await open('PetOwner', { nextAvailableAt: null });
    page.http.expectNone((request) => request.url.endsWith('available-slots'));
    expect(page.all('h2')[0]).toBe('Nothing free in the next two weeks');
    await page.press('Look further ahead');
    expect(page.url).toBe('/appointments/new?vetId=3');
  });

  it('shows the whole week, with today marked', async () => {
    const page = await open('PetOwner');
    const week = page.all('app-vet-week li');
    expect(week).toHaveLength(7);
    expect(week[0]).toBe('Monday Closed');
    expect(page.all('[aria-current=date]')).toEqual([
      'Wednesday 9:00 AM to 1:00 PM 5:00 PM to 8:00 PM',
    ]);
  });

  it('offers no booking with a vet who has no hours, or whose account is closed', async () => {
    const page = await open('PetOwner', { availability: [], nextAvailableAt: null });
    expect(page.all('.notice')[0]).toContain('has no hours at the moment');
    expect(page.text).not.toContain('Book a visit');
    expect(page.all('h2')).not.toContain('Hours');
  });
  it('tells an admin that the account is closed', async () => {
    const page = await open('Admin', { takesBookings: false, nextAvailableAt: null });
    expect(page.all('.notice')[0]).toContain('The account of Dr. Sana Malik is closed');
    expect(page.screen.querySelector('app-free-times')).toBeNull();
  });

  it('leaves out what a vet has not got', async () => {
    const page = await open('PetOwner', {
      services: [],
      qualifications: [],
      reviewCount: 0,
      averageRating: 0,
    });
    expect(page.all('h2')).toEqual(['Free tomorrow', 'Hours']);
    expect(page.all('.meta')[0]).toContain('No reviews yet');
  });

  it('lets an admin edit, and shows them contact and licence', async () => {
    const page = await open('Admin');
    expect(page.text).toContain('sana@example.test');
    expect(page.text).toContain('PVMC-3');
    expect(page.all('.actions a')).toEqual(['Edit hours', 'Edit']);
    await page.press('Edit hours');
    expect(page.url).toBe('/vets/3/hours');
  });

  it('is "Profile and hours" to the vet themselves, hours first', async () => {
    const page = await open('Vet', {}, { vetId: 3 });
    expect(page.all('h1')).toEqual(['Profile and hours']);
    expect(page.all('h2')).toEqual(['Hours', 'Services', 'Qualifications', 'What owners see']);
    expect(page.screen.querySelector('.back-link')).toBeNull();
    expect(page.all('.actions a')).toEqual(['Edit hours']);
    expect(page.text).toContain('An administrator changes everything here except your hours.');
  });
  it('shows a vet a colleague as anyone sees them', async () => {
    const page = await open('Vet', {}, { vetId: 8 });
    expect(page.all('h1')).toEqual(['Dr. Sana Malik']);
    expect(page.all('.actions a')).toEqual([]);
  });

  it('says so when there is no such vet', async () => {
    const page = await TestPage.open(VetDetailComponent, {
      role: 'PetOwner',
      at: '/vets/99',
      path: 'vets/:id',
    });
    await page.fail('/vets/99/details', 404);
    expect(page.text).toContain('This vet could not be found');
  });
});
