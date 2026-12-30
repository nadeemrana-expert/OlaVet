import { TestBed } from '@angular/core/testing';
import { AppointmentStatus, LabAppointmentSummary } from '../../../core/models';
import { TestPage, pageOf, textOf } from '../../../../testing';
import { LabHomeComponent } from './lab-home.component';

let id = 0;
const labVisit = (
  at: string,
  status: AppointmentStatus,
  petName: string,
  results: string[] = [''],
) =>
  ({
    labAppointmentId: ++id,
    appointmentDateTime: at,
    status,
    notes: 'Nervous around dogs',
    petId: 3,
    petName,
    petSpecies: 'Cat',
    ownerName: 'Ann Owner',
    labName: 'City Lab',
    tests: results.map((testResult) => ({ testName: 'Urinalysis', testResult })),
  }) as LabAppointmentSummary;

describe('LabHomeComponent', () => {
  // 10:00 AM in the clinic, Wednesday
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(
    lists: Partial<Record<'requests' | 'confirmed' | 'unfinished', LabAppointmentSummary[]>>,
  ) {
    const page = await TestPage.open(LabHomeComponent, { role: 'LabTechnician' });
    const { requests = [], confirmed = [], unfinished = [] } = lists;
    const list = (items: LabAppointmentSummary[], when: string, status: string) =>
      page.answer('/appointments/lab', pageOf(items), { when, status });
    await list(requests, 'upcoming', 'Pending');
    await list(confirmed, 'upcoming', 'Confirmed');
    await list(unfinished, 'history', 'Confirmed');
    page.http
      .match((r) => r.url.endsWith('/pets/3'))
      .forEach((r) => r.flush({ species: 'Cat', breed: 'Persian', petWeight: 4 }));
    await page.settle();
    page.http.verify();
    return page;
  }

  it('asks for the results of visits that took place, the longest waiting first', async () => {
    const page = await open({
      confirmed: [
        labVisit('2026-12-30T04:00:00Z', 'Confirmed', 'Coco', ['Clear', '', '']),
        labVisit('2026-12-30T08:00:00Z', 'Confirmed', 'Misty'),
        labVisit('2026-12-31T08:00:00Z', 'Confirmed', 'Simba'),
      ],
      unfinished: [
        labVisit('2026-12-29T04:00:00Z', 'Confirmed', 'Leo', ['Clear']),
        labVisit('2026-12-28T04:00:00Z', 'Confirmed', 'Max'),
      ],
    });

    expect(page.all('.meta > *')).toEqual(['Wed 30 Dec', '3 results to enter', '1 visit to come']);
    const [results, comingIn] = [...page.screen.querySelectorAll('app-appointment-rows')];
    const names = (of: Element) =>
      [...of.querySelectorAll('.row-title')].map((e) => e.textContent?.trim());
    expect(names(results)).toEqual(['Max', 'Leo', 'Coco']);
    expect([...results.querySelectorAll('.end')].map(textOf)).toEqual([
      'Enter results for Max, Mon 28 Dec, 9:00 AM',
      'Mark done Leo, Yesterday, 9:00 AM',
      'Enter results for Coco, Today, 9:00 AM',
    ]);
    expect(names(comingIn)).toEqual(['Misty', 'Simba']);
    expect(page.all('.next .row-title')).toEqual(['Misty']);
    expect(page.all('.panel')).toEqual([
      'Up next: Misty Cat, Persian, 4 kg Ann Owner says Nervous around dogs',
    ]);
  });

  it('says when the next one comes in, or that nobody does', async () => {
    const [first, second] = ['2026-12-30T08:00:00Z', '2026-12-30T09:00:00Z'].map((at) =>
      labVisit(at, 'Confirmed', 'Misty'),
    );
    const facts = async (lists: Parameters<typeof open>[0]) => {
      const text = (await open(lists)).all('.meta > *').slice(1);
      TestBed.resetTestingModule();
      return text;
    };
    expect(await facts({ confirmed: [first, second] })).toEqual([
      '2 visits to come, the next at 1:00 PM',
    ]);
    expect(await facts({ confirmed: [first] })).toEqual(['1 visit to come, at 1:00 PM']);
    expect(await facts({})).toEqual(['No more visits today']);
    const past = labVisit('2026-12-28T04:00:00Z', 'Confirmed', 'Max');
    expect(await facts({ unfinished: [past] })).toEqual(['1 result to enter']);
  });

  it("doesn't say that nobody is booked while requests wait for an answer", async () => {
    const page = await open({ requests: [labVisit('2026-12-31T04:00:00Z', 'Pending', 'Max')] });
    expect(page.all('.empty-line')).toEqual(['No visit is confirmed yet.']);
    expect(page.all('.meta a')).toEqual(['1 request to answer']);
    expect(page.all('h2')).toEqual(['Coming in', 'A request to answer']);
    expect(page.all('.side')).toEqual([]);
  });
});
