import { TestPage, textOf } from '../../../../testing';
import { StaffListComponent } from './staff-list.component';

const account = (userId: number, firstName: string, lastName: string, more: object = {}) => ({
  userId,
  firstName,
  lastName,
  email: `${firstName.toLowerCase()}@example.test`,
  role: 'Vet',
  entityId: userId,
  entityName: `Dr. ${firstName} ${lastName}`,
  isActive: true,
  upcomingVisits: 0,
  ...more,
});
const lab = { role: 'LabTechnician', entityName: 'Johar Town Pet Lab' };

describe('StaffListComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(accounts: object[], at = '/staff') {
    const page = await TestPage.open(StaffListComponent, { role: 'Admin', at });
    await page.answer('/staff', accounts);
    return page;
  }

  it('lists people by first name, with where they work and when they last signed in', async () => {
    const page = await open([
      account(1, 'Sana', 'Malik', { lastLoginDate: '2026-12-29T10:00:00Z' }),
      account(2, 'Farah', 'Naveed', lab),
    ]);
    expect(page.all('.row-title')).toEqual(['Farah Naveed', 'Sana Malik']);
    const [farah, sana] = page.all('tbody tr');
    expect(farah).toContain('Lab technician Johar Town Pet Lab Never');
    expect(sana).toContain('Vet Yesterday, 3:00 PM');
    expect(sana).not.toContain('Dr. Sana Malik'); // her name again
  });

  it('looks for a name, an email or a workplace', async () => {
    const accounts = [account(1, 'Sana', 'Malik'), account(2, 'Farah', 'Naveed', lab)];
    const page = await open(accounts, '/staff?search=johar');
    expect(page.all('.row-title')).toEqual(['Farah Naveed']);
  });

  it('asks before it closes an account, and says which visits that leaves', async () => {
    const page = await open([account(1, 'Sana', 'Malik', { upcomingVisits: 2 })]);
    await page.press("Close Sana Malik's account");
    expect(page.all('dialog h2')).toEqual(["Close Sana Malik's account?"]);
    expect(page.all('dialog')[0]).toContain('2 visits with them are booked and paid for');

    await page.press('Keep it open');
    page.http.verify();

    await page.press("Close Sana Malik's account");
    await page.press('Close the account');
    const request = page.http.expectOne((r) => r.method !== 'GET');
    expect(request.request.url).toContain('/staff/1');
    expect(request.request.body).toEqual({ isActive: false });
    request.flush(null);
    await page.settle();
    await page.answer('/staff', [
      account(1, 'Sana', 'Malik', { upcomingVisits: 2, isActive: false }),
    ]);

    expect(page.all('app-status')).toEqual(['Closed']);
    const visits = page.screen.querySelector('app-status + a');
    expect(textOf(visits)).toBe('2 visits still booked');
    expect(visits?.getAttribute('href')).toBe('/appointments?vetId=1');
  });

  it('reopens a closed one', async () => {
    const page = await open([account(1, 'Sana', 'Malik', { isActive: false })]);
    await page.press("Reopen Sana Malik's account");
    await page.press('Reopen it');
    expect(page.http.expectOne((r) => r.method !== 'GET').request.body).toEqual({ isActive: true });
  });
});
