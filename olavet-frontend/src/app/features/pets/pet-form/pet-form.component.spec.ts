import { Pet, PetOwner } from '../../../core/models';
import { TestPage, pageOf, textOf } from '../../../../testing';
import { PetFormComponent } from './pet-form.component';

const bruno: Pet = {
  petId: 3,
  petOwnerId: 4,
  ownerName: 'Ann Owner',
  name: 'Bruno',
  species: 'Hamster', // a species the form doesn't offer
  color: 'Black and tan',
  petWeight: 0.12,
  isActive: true,
  createdDate: '2026-01-01T00:00:00Z',
};
const ann = { petOwnerId: 4, ownerName: 'Ann Owner', email: 'ann@example.test' } as PetOwner;

describe('PetFormComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  const add = (role = 'PetOwner', at = '/pets/new') =>
    TestPage.open(PetFormComponent, {
      role,
      at,
      session: { petOwnerId: role === 'PetOwner' ? 12 : undefined },
    });
  const edit = async () => {
    const page = await TestPage.open(PetFormComponent, {
      role: 'PetOwner',
      at: '/pets/3/edit',
      path: 'pets/:id/edit',
    });
    await page.answer('/pets/3', bruno);
    return page;
  };

  const field = (page: TestPage, id: string) =>
    page.screen.querySelector<HTMLInputElement>(`#${id}`)!;
  async function type(page: TestPage, id: string, value: string) {
    field(page, id).value = value;
    field(page, id).dispatchEvent(new Event('input'));
    field(page, id).dispatchEvent(new Event('blur'));
    await page.settle();
  }
  async function choose(page: TestPage, label: string) {
    const tile = [...page.screen.querySelectorAll('.choice')].find((t) => textOf(t) === label)!;
    tile.querySelector('input')!.click();
    await page.settle();
  }
  /** What the picture beside the form shows, below the drawing. */
  const drawn = (page: TestPage) => page.all('.side p');

  it("adds an owner's pet under their own id, without asking for it, and opens its page", async () => {
    const page = await add();
    expect(page.all('h1')).toEqual(['Add a pet']);
    expect(page.all('app-picker')).toEqual([]);
    await type(page, 'name', ' Biscuit ');
    await choose(page, 'Dog');
    await choose(page, 'Male');
    await type(page, 'color', 'Ginger');
    await page.press('Add the pet');

    const saved = page.request('/pets');
    expect(saved.request.method).toBe('POST');
    expect(saved.request.body).toEqual({
      name: 'Biscuit',
      species: 'Dog',
      breed: undefined,
      color: 'Ginger',
      gender: 'Male',
      dateOfBirth: undefined,
      petWeight: undefined,
      petOwnerId: 12,
    });
    saved.flush({ ...bruno, petId: 21, name: 'Biscuit' });
    await page.settle();
    expect(page.url).toBe('/pets/21');
  });

  it('says what is missing beside each field, and goes to the first of them', async () => {
    const page = await add();
    expect(page.all('.error')).toEqual([]);
    await page.press('Add the pet');
    expect(page.all('.error')).toEqual(['Enter its name', 'Choose what it is', 'Choose one']);
    expect(document.activeElement?.id).toBe('name');
    page.http.verify();

    await type(page, 'name', '   ');
    expect(page.all('.error')[0]).toBe('Enter its name');
  });

  it('takes no day to come and no weight a scale would not show', async () => {
    const page = await add();
    await type(page, 'dateOfBirth', '2026-12-31');
    await type(page, 'petWeight', '0');
    expect(page.all('.error')).toEqual([
      'That day is still to come',
      'Enter more than 0, up to 500',
    ]);
    await type(page, 'dateOfBirth', '2026-12-30');
    await type(page, 'petWeight', '0.09');
    expect(page.all('.error')).toEqual([]);
  });

  it('draws the pet as it is described', async () => {
    const page = await add();
    const main = () =>
      page.screen.querySelector<HTMLElement>('.side span')!.style.getPropertyValue('--main');
    expect(drawn(page)).toEqual(['No name yet', 'It takes shape as you type.']);
    expect(main()).toBe('');

    await type(page, 'name', 'Mithu');
    await choose(page, 'Bird');
    expect(page.all('label[for=breed]')).toEqual(['Kind of bird (optional)']);
    await type(page, 'breed', 'Parakeet');
    await type(page, 'dateOfBirth', '2021-10-01');
    expect(drawn(page)).toEqual(['Mithu', 'Parakeet, 5 years']);
    await type(page, 'color', 'Green');
    const green = main();
    expect(green).not.toBe('');
    await type(page, 'color', 'Yellow');
    expect(main()).not.toBe(green);
  });

  it("changes a pet's details, and leaves alone whose it is", async () => {
    const page = await edit();
    expect(page.all('h1')).toEqual(['Edit details']);
    expect(page.all('.back-link')).toEqual(['Bruno']);
    expect(field(page, 'color').value).toBe('Black and tan');
    // What it is stays to choose, though the form wouldn't offer it for a new pet.
    expect(page.all('.choice:has(:checked)')).toEqual(['Hamster', 'Not known']);

    await type(page, 'petWeight', '0.15');
    await page.press('Save');
    const saved = page.request('/pets/3');
    expect(saved.request.method).toBe('PUT');
    expect(saved.request.body).toEqual({
      name: 'Bruno',
      species: 'Hamster',
      breed: undefined,
      color: 'Black and tan',
      gender: undefined,
      dateOfBirth: undefined,
      petWeight: 0.15,
    });
    saved.flush(bruno);
    await page.settle();
    expect(page.url).toBe('/pets/3');
  });

  it('lets the reader try again when it could not be saved', async () => {
    const page = await edit();
    await page.press('Save');
    expect(page.screen.querySelector<HTMLButtonElement>('[type=submit]')!.disabled).toBe(true);
    await page.fail('/pets/3');
    expect(page.screen.querySelector<HTMLButtonElement>('[type=submit]')!.disabled).toBe(false);
    expect(page.url).toBe('/pets/3/edit');
  });

  it('asks an admin whose pet it is, by name', async () => {
    const page = await add('Admin');
    await page.press('Add the pet');
    expect(page.all('.error')[0]).toBe('Choose whose pet it is');
    expect(document.activeElement?.id).toBe('owner');
    await page.answer('/petowners', pageOf([ann]));
    page.screen.querySelector<HTMLElement>('[role=option]')!.click();
    await page.settle();

    await type(page, 'name', 'Biscuit');
    await choose(page, 'Dog');
    await choose(page, 'Not known');
    await page.press('Add the pet');
    expect(page.request('/pets').request.body).toMatchObject({ petOwnerId: 4 });
  });

  it('knows the owner when their page led here, and leads back to it', async () => {
    const page = await add('Admin', '/pets/new?ownerId=4');
    await page.answer('/petowners/4', ann);
    expect(field(page, 'owner').value).toBe('Ann Owner');
    expect(page.all('.back-link')).toEqual(['Ann Owner']);
    expect(page.screen.querySelector('.back-link')!.getAttribute('href')).toBe('/pet-owners/4');
  });
});
