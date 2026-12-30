import { TestBed } from '@angular/core/testing';
import { AppointmentCounts, PagedResult, VetAppointment } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';
import { AdminHomeComponent, comparison } from './admin-home.component';

const counted = (totalCount: number, items: object[] = []): PagedResult<object> => ({
  ...pageOf(items),
  totalCount,
});
const request = (id: number, at: string, petName: string) => ({
  vetAppointmentId: id,
  appointmentDateTime: at,
  status: 'Pending',
  petName,
  petSpecies: 'Dog',
  ownerName: 'Ann Owner',
  vetName: 'Dr. Khan',
});
const orderFrom = (orderDateTime: string) => ({ orderDateTime, status: 'Pending' });
const review = (rating: number, comments: string | null, reviewDateTime: string) => ({
  reviewId: Date.parse(reviewDateTime),
  reviewType: 'Vet',
  entityId: 2,
  entityName: 'Dr. Khan',
  ownerName: 'Ann Owner',
  rating,
  comments,
  reviewDateTime,
});
const revenueOf = (date: string, vetRevenue: number) => ({
  date,
  vetRevenue,
  labRevenue: 0,
  storeRevenue: 0,
  totalRevenue: vetRevenue,
});

describe('comparison', () => {
  it('says how two periods compare, when there is something to compare with', () => {
    expect(comparison(112, 100)).toBe('12% more than the 30 days before');
    expect(comparison(75, 100)).toBe('25% less than the 30 days before');
    expect(comparison(1001, 1000)).toBe('as much as the 30 days before');
    expect(comparison(100, 0)).toBe('');
  });
});

describe('AdminHomeComponent', () => {
  // 10:00 AM in the clinic, Wednesday
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(waiting: {
    vet?: PagedResult<object>;
    lab?: PagedResult<object>;
    orders?: object[];
    vetOpen?: number;
    labOpen?: number;
    reviews?: object[];
  }) {
    const page = await TestPage.open(AdminHomeComponent, { role: 'Admin' });
    const { vet = counted(0), lab = counted(0), orders = [], vetOpen = 0, labOpen = 0 } = waiting;
    await page.answer('/dashboard/appointments', {
      vetAppointments: { today: 14 } as AppointmentCounts,
      labAppointments: { today: 1 } as AppointmentCounts,
    });
    await page.answer('/appointments/vet', vet, { when: 'upcoming', status: 'Pending' });
    await page.answer('/appointments/lab', lab, { when: 'upcoming', status: 'Pending' });
    await page.answer('/appointments/vet', counted(vetOpen), { when: 'history' });
    await page.answer('/appointments/lab', counted(labOpen), { when: 'history' });
    await page.answer('/orders', pageOf(orders), { open: 'true' });
    // Thirty whole days up to yesterday, and the thirty before them.
    await page.answer(
      '/dashboard/payments',
      { totalRevenue: 90_000, vetRevenue: 60_000, labRevenue: 20_000, storeRevenue: 10_000 },
      { startDate: '2026-11-30', endDate: '2026-12-29' },
    );
    await page.answer(
      '/dashboard/payments',
      { totalRevenue: 60_000 },
      { startDate: '2026-10-31', endDate: '2026-11-29' },
    );
    await page.answer(
      '/dashboard/revenue-trend',
      [revenueOf('2026-12-29', 5_000), revenueOf('2026-12-30', 700)],
      { days: '31' },
    );
    await page.answer('/dashboard/recent-reviews', waiting.reviews ?? []);
    page.http.verify();
    return page;
  }

  it('says what the day holds and what others left lying, each with its list', async () => {
    const page = await open({
      orders: [orderFrom('2026-12-26T09:00:00Z'), orderFrom('2026-12-29T09:00:00Z')],
      vetOpen: 3,
      labOpen: 1,
    });
    expect(page.all('.subtitle')).toEqual(['Wed 30 Dec, 14 vet visits and 1 lab visit today']);
    expect(page.all('.unfinished')).toEqual([
      '3 vet visits not closed, 1 lab visit unfinished, 1 order late',
    ]);
    const links = [...page.screen.querySelectorAll('.unfinished a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/appointments?kind=vet&when=history&status=Confirmed',
      '/appointments?kind=lab&when=history&status=Confirmed',
      '/orders',
    ]);
    expect(page.text).toContain('Every request is answered');
  });

  it('shows the soonest requests of vets and labs together, and confirms them', async () => {
    const labRequest = {
      ...request(0, '2026-12-31T06:00:00Z', 'Mano'),
      vetAppointmentId: undefined,
      labAppointmentId: 9,
      labName: 'City Lab',
      tests: [],
    };
    delete (labRequest as Partial<VetAppointment>).vetAppointmentId;
    const page = await open({
      vet: counted(7, [
        request(1, '2026-12-31T05:00:00Z', 'Bruno'),
        request(2, '2027-01-02T05:00:00Z', 'Coco'),
      ]),
      lab: counted(1, [labRequest]),
    });
    expect(page.all('.row-title')).toEqual(['Bruno', 'Mano', 'Coco']);
    expect(page.all('h2')[0]).toBe('8 requests to answer');
    expect(page.all('.kinds a')).toEqual(['7 for vets', '1 for labs']);

    await page.press('Confirm', page.screen.querySelectorAll('.end')[1]);
    await page.answer('/appointments/lab/9/status', {});
    await page.answer('/appointments/vet', counted(0), { status: 'Pending' });
    await page.answer('/appointments/lab', counted(0), { status: 'Pending' });
    expect(page.text).not.toContain('to answer');
  });

  it('passes on what owners were unhappy about lately, and leaves the praise to the reviews', async () => {
    const page = await open({
      reviews: [
        review(5, 'So kind.', '2026-12-29T05:00:00Z'),
        review(2, 'We waited an hour.', '2026-12-28T05:00:00Z'),
        review(1, null, '2026-12-27T05:00:00Z'),
        review(1, 'Never again.', '2026-11-20T05:00:00Z'),
      ],
    });
    expect(page.all('.side h2')).toEqual(['What went wrong']);
    expect(page.all('app-review-rows li p')).toEqual(['We waited an hour.']);
    TestBed.resetTestingModule();
    expect((await open({ reviews: [] })).all('.side')).toEqual([]);
  });

  it('shows the revenue of whole days, and every day of it in a table', async () => {
    const page = await open({});
    expect(page.all('.total')).toEqual(['Rs 90,000 50% more than the 30 days before']);
    expect(page.all('.month dl')).toEqual([
      'Vet visits Rs 60,000 Lab tests Rs 20,000 Pharmacy Rs 10,000',
    ]);
    expect(page.all('tbody tr')).toEqual(['29 Dec 5,000 0 0 5,000']);
  });
});
