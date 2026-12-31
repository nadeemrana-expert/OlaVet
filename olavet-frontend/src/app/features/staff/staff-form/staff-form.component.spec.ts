import { TestPage, pageOf } from '../../../../testing';
import { StaffFormComponent } from './staff-form.component';

const TAKEN = { vetId: 1, vetName: 'Dr. Tariq Aziz', email: 'tariq@example.test' };
const FREE = { vetId: 2, vetName: 'Dr. Omar Sheikh Khan', email: 'omar@example.test' };

describe('StaffFormComponent', () => {
  async function open(vets: object[] = [TAKEN, FREE], at = '/staff/new') {
    const page = await TestPage.open(StaffFormComponent, { role: 'Admin', at });
    const person = { firstName: 'Farah', lastName: 'Naveed', isActive: false };
    await page.answer('/staff', [
      { ...person, userId: 5, role: 'Vet', entityId: 1 },
      { ...person, userId: 6, role: 'LabTechnician', entityId: 7 },
    ]);
    await page.answer('/vets', pageOf(vets));
    await page.answer(
      '/labs',
      pageOf([
        { labId: 7, labName: 'City Lab' },
        { labId: 8, labName: 'Pet Lab' },
      ]),
    );
    await page.answer('/stores', pageOf([]));
    const choose = async (text: string) => {
      const label = [...page.screen.querySelectorAll<HTMLElement>('.choice')].find((l) =>
        l.textContent?.includes(text),
      );
      label!.querySelector('input')!.click();
      await page.settle();
    };
    const field = (id: string) => page.screen.querySelector<HTMLInputElement>('#' + id)!;
    const type = async (id: string, value: string) => {
      field(id).value = value;
      field(id).dispatchEvent(new Event('input'));
      await page.settle();
    };
    return { page, choose, field, type };
  }

  it('asks for the role first, then offers the vets without an account, or every lab', async () => {
    const { page, choose } = await open();
    expect(page.all('.choice')).toEqual(['Vet', 'Lab technician', 'Pharmacy manager']);
    expect(page.all('button[type=submit]')).toEqual([]);

    await choose('Vet');
    expect(page.all('.places .choice')).toEqual(['Dr. Omar Sheikh Khan']);
    await choose('Lab technician'); // several people may work at one
    expect(page.all('legend')).toEqual(['Who is it for?', 'Which lab?']);
    expect(page.all('.places .choice')).toEqual(['City Lab Farah Naveed has one', 'Pet Lab']);
  });

  it('fills in what is known of the vet, and sends the rest as it was typed', async () => {
    const { page, choose, field, type } = await open();
    await choose('Vet'); // the only one left is chosen
    expect(['firstName', 'lastName', 'email'].map((id) => field(id).value)).toEqual([
      'Omar',
      'Sheikh Khan',
      'omar@example.test',
    ]);
    await type('password', 'Olavet-2027');
    await page.press('Add the account');
    const request = page.http.expectOne((r) => r.method === 'POST');
    expect(request.request.body).toEqual({
      role: 'Vet',
      entityId: 2,
      firstName: 'Omar',
      lastName: 'Sheikh Khan',
      email: 'omar@example.test',
      phoneNumber: undefined,
      password: 'Olavet-2027',
    });
    request.flush({});
    await page.settle();
    expect(page.url).toBe('/staff');
  });

  it('starts with the vet who was just added', async () => {
    const other = { vetId: 3, vetName: 'Dr. Hina Raza' };
    const { page, field } = await open([TAKEN, FREE, other], '/staff/new?vetId=3');
    expect(page.all('.places .choice:has(:checked)')).toEqual(['Dr. Hina Raza']);
    expect(field('firstName').value).toBe('Hina');
  });

  it('starts with the lab it was opened from, and goes back there', async () => {
    const { page, type } = await open(undefined, '/staff/new?role=LabTechnician&at=8');
    expect(page.all('.choice:has(:checked)')).toEqual(['Lab technician', 'Pet Lab']);
    expect(page.all('.back-link')).toEqual(['Pet Lab']);
    await type('firstName', 'Omar');
    await type('lastName', 'Khan');
    await type('email', 'omar@example.test');
    await type('password', 'Olavet-2027');
    expect(page.all('h1')).toEqual(['Add a person']);
    await page.press('Add the person');
    page.http.expectOne((r) => r.method === 'POST').flush({});
    await page.settle();
    expect(page.url).toBe('/labs/8');
  });

  it('leads to adding a pharmacy when there is none', async () => {
    const { page, choose } = await open();
    await choose('Pharmacy manager');
    expect(page.screen.querySelector('.notice a')!.getAttribute('href')).toBe('/stores/new');
  });

  it('sends nothing until the form is complete, and says what is missing', async () => {
    const { page, choose, type } = await open();
    await choose('Lab technician');
    await type('password', 'olavet7');
    expect(page.all('#password-parts .met')).toEqual(['lower case', 'a number']);
    await page.press('Add the account');
    expect(page.all('.error')).toEqual([
      'Choose one',
      'Enter their first name',
      'Enter their last name',
      'Enter an email address, like name@example.com',
    ]);
    page.http.verify();
  });

  it('sends the reader to add the vet first when every vet has an account', async () => {
    const { page, choose } = await open([TAKEN]);
    await choose('Vet');
    expect(page.all('.notice')).toEqual([
      'Every vet has an account. Add the vet first, then the account.',
    ]);
    expect(page.screen.querySelector('.notice a')!.getAttribute('href')).toBe('/vets/new');
    expect(page.all('input:not([type=radio])')).toEqual([]);
  });
});
