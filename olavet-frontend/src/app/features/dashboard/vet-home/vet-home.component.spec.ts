import { AppointmentStatus, VetAppointment } from '../../../core/models';
import { TestPage, pageOf } from '../../../../testing';
import { VetHomeComponent } from './vet-home.component';

let id = 0;
const visit = (at: string, status: AppointmentStatus, petName = 'Bruno') =>
  ({
    vetAppointmentId: ++id,
    appointmentDateTime: at,
    appointmentType: 'Clinic',
    status,
    petId: 3,
    petName,
    petSpecies: 'Dog',
    ownerName: 'Ann Owner',
    vetName: 'Dr. Ayesha Khan',
  }) as VetAppointment;

describe('VetHomeComponent', () => {
  // 10:00 AM in the clinic, Wednesday
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(
    lists: Partial<Record<'today' | 'requests' | 'later' | 'unclosed', VetAppointment[]>>,
  ) {
    const page = await TestPage.open(VetHomeComponent, { role: 'Vet', session: { vetId: 4 } });
    const { today = [], requests = [], later = [], unclosed = [] } = lists;
    await page.answer('/appointments/vet/schedule', today, { vetId: '4', date: '2026-12-30' });
    const list = (items: VetAppointment[], when: string, status: string) =>
      page.answer('/appointments/vet', pageOf(items), { when, status });
    await list(requests, 'upcoming', 'Pending');
    await list(later, 'upcoming', 'Confirmed');
    await list(unclosed, 'history', 'Confirmed');
    await page.answer('/dashboard/recent-reviews', [
      { reviewId: 1, rating: 5, comments: 'So kind.', reviewDateTime: '2026-12-20T05:00:00Z' },
      { reviewId: 2, rating: 4, comments: null, reviewDateTime: '2026-12-19T05:00:00Z' },
      { reviewId: 3, rating: 2, comments: 'Long ago.', reviewDateTime: '2026-10-19T05:00:00Z' },
    ]);
    const patients = page.http.match((r) => /\/(pets|pet)\/3$/.test(r.url));
    patients.forEach((r) => r.flush(r.request.url.endsWith('/pets/3') ? { species: 'Dog' } : []));
    await page.settle();
    page.http.verify();
    return page;
  }

  it("is today's plan, with the next visit marked and what was called off left out", async () => {
    const page = await open({
      today: [
        visit('2026-12-30T04:00:00Z', 'Completed', 'Coco'),
        visit('2026-12-30T06:00:00Z', 'Cancelled', 'Leo'),
        visit('2026-12-30T07:00:00Z', 'Confirmed', 'Misty'),
        visit('2026-12-30T08:00:00Z', 'Confirmed', 'Rocky'),
      ],
    });
    expect(page.all('.subtitle')).toEqual(['Wed 30 Dec, 3 visits, next Misty at 12:00 PM']);
    expect(page.all('.row-title')).toEqual(['Coco', 'Misty', 'Rocky']);
    expect(page.all('.next .row-title')).toEqual(['Misty']);
    expect(page.all('.side h2')).toEqual(['Up next: Misty', 'What owners say']);
  });

  it('puts requests first, and refreshes the plan when one is confirmed', async () => {
    const request = visit('2026-12-30T09:00:00Z', 'Pending', 'Zoya');
    const page = await open({ requests: [request] });
    expect(page.all('h2')[0]).toBe('A request to answer');
    await page.press('Confirm');
    await page.answer(`/appointments/vet/${request.vetAppointmentId}/status`, {});
    await page.answer('/appointments/vet', pageOf([]), { status: 'Pending' });
    await page.answer('/appointments/vet/schedule', [{ ...request, status: 'Confirmed' }]);
    await page.answer('/appointments/vet', pageOf([]), { when: 'history', status: 'Confirmed' });
    await page.answer('/appointments/vet', pageOf([]), { when: 'upcoming', status: 'Confirmed' });
    expect(page.all('.next .row-title')).toEqual(['Zoya']);
    expect(page.text).not.toContain('request');
  });

  it('shows the days ahead without today, and the first patient of them when today is done', async () => {
    const page = await open({
      later: [
        visit('2026-12-30T08:00:00Z', 'Confirmed', 'Rocky'),
        visit('2027-01-01T08:00:00Z', 'Confirmed', 'Simba'),
      ],
    });
    expect(page.all('app-appointment-rows .row-title')).toEqual(['Simba']);
    expect(page.all('.side h2')[0]).toBe('Up next: Simba');
  });

  it('asks about past visits that are still open, and closes one', async () => {
    const past = visit('2026-12-28T08:00:00Z', 'Confirmed', 'Max');
    const page = await open({ unclosed: [past] });
    expect(page.text).toContain('Did they come?');
    await page.press('Came');
    const change = page.request(`/appointments/vet/${past.vetAppointmentId}/status`);
    expect(change.request.body).toEqual({ status: 'Completed' });
  });

  it('shows what owners wrote lately, not stars without words or old news', async () => {
    const page = await open({});
    expect(page.all('app-review-rows li p')).toEqual(['So kind.']);
  });

  it('says so when the day is free', async () => {
    const page = await open({});
    expect(page.all('.subtitle')).toEqual(['Wed 30 Dec, no visits']);
    expect(page.text).toContain('Nobody is booked for today');
  });
});
