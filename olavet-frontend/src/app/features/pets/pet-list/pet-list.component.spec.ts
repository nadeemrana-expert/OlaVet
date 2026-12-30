import { TestBed } from '@angular/core/testing';
import { Pet } from '../../../core/models';
import { TestPage, pageOf, textOf } from '../../../../testing';
import { PetListComponent } from './pet-list.component';

const pet = (petId: number, more: Partial<Pet> = {}): Pet => ({
  petId,
  petOwnerId: 1,
  ownerName: 'Ann Owner',
  name: `Pet ${petId}`,
  species: 'Dog',
  breed: 'Labrador',
  isActive: true,
  createdDate: '2026-01-01T00:00:00Z',
  ...more,
});
const some = (count: number) => Array.from({ length: count }, (_, i) => pet(i + 1));

describe('PetListComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  const open = (role: string, at = '/pets', permissions = ['pets.read', 'pets.create']) =>
    TestPage.open(PetListComponent, { role, at, session: { permissions } });
  const box = (page: TestPage) => page.screen.querySelector<HTMLInputElement>('[type=search]');

  // The app is zoneless: the screen only renders again when the answer lands because the state is a signal.
  it('shows an owner their pets once the answer arrives', async () => {
    const page = await open('PetOwner');
    expect(page.all('h1')).toEqual(['Pets']);
    expect(page.text).toContain('Loading: Your pets');
    expect(await page.answer('/pets', pageOf([pet(1), pet(2, { name: 'Misty' })]))).toEqual({
      page: '1',
      pageSize: '20',
    });
    expect(page.text).not.toContain('Loading');
    expect(page.all('.row-title')).toEqual(['Pet 1', 'Misty']);
    expect(textOf(page.screen.querySelector('.page-header a[href="/pets/new"]'))).toBe('Add a pet');
  });

  it('offers a search only for more pets than fit on a screen', async () => {
    const few = await open('PetOwner');
    await few.answer('/pets', pageOf(some(8)));
    expect(few.screen.querySelector('.toolbar')).toBeNull();

    TestBed.resetTestingModule();
    const many = await open('PetOwner');
    await many.answer('/pets', pageOf(some(9)));
    expect(box(many)!.placeholder).toBe('Name or breed');
  });

  it('keeps the search while its text is deleted, however few pets there are', async () => {
    const page = await open('PetOwner', '/pets?search=misty');
    expect(await page.answer('/pets', pageOf([pet(1)]))).toMatchObject({ search: 'misty' });
    expect(box(page)!.value).toBe('misty');
    box(page)!.value = '';
    box(page)!.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(page.url).toBe('/pets'));
    await page.settle();
    await page.answer('/pets', pageOf([pet(1)]));
    expect(box(page)).not.toBeNull();
  });

  // It used to filter only the pets already loaded, so one on page 2 was never found.
  it('searches on the server, from the first page, and keeps that in the address', async () => {
    const page = await open('Admin', '/pets?page=2');
    expect(await page.answer('/pets', pageOf([pet(21)]))).toMatchObject({ page: '2' });
    box(page)!.value = ' persian';
    box(page)!.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(page.url).toBe('/pets?search=persian'));
    await page.settle();
    expect(await page.answer('/pets', pageOf([pet(2, { name: 'Misty' })]))).toEqual({
      search: 'persian',
      page: '1',
      pageSize: '20',
    });
    expect(page.text).toContain('Misty');
    expect(page.text).not.toContain('Pet 21');
  });

  it('gives an admin every pet with its owner and visits, by species', async () => {
    const page = await open('Admin');
    const misty = pet(2, {
      name: 'Misty',
      species: 'Cat',
      breed: undefined,
      dateOfBirth: '2026-07-01',
      lastVisitAt: '2026-12-29T05:00:00Z',
      nextVisitAt: '2027-01-02T08:30:00Z',
    });
    await page.answer('/pets', pageOf([pet(1), misty]));
    expect(page.all('tbody tr')).toEqual([
      'Pet 1 Dog, Labrador Ann Owner Not yet None booked',
      'Misty Cat 5 months Ann Owner Yesterday Sat 2 Jan',
    ]);
    expect(page.screen.querySelector('tbody a')!.getAttribute('href')).toBe('/pets/1');

    const species = page.screen.querySelector<HTMLSelectElement>('select[aria-label=Species]')!;
    species.value = 'Cat';
    species.dispatchEvent(new Event('change'));
    await page.settle();
    expect(await page.answer('/pets', pageOf([misty]))).toMatchObject({ species: 'Cat' });
    expect(page.url).toBe('/pets?species=Cat');
  });

  it("calls them patients for a vet, who finds one by its name, breed or owner and can't add any", async () => {
    const page = await open('Vet', '/pets', ['pets.read']);
    await page.answer('/pets', pageOf([pet(1)]));
    expect(page.all('h1')).toEqual(['Patients']);
    expect(page.all('li')).toEqual(['Pet 1 Dog, Labrador Ann Owner Last visit Not yet']);
    expect(box(page)!.placeholder).toBe('Name, breed or owner');
    expect(page.screen.querySelector('select')).toBeNull();
    expect(page.screen.querySelector('a[href="/pets/new"]')).toBeNull();
  });

  it('says when nothing matches, and clears what it was asked for', async () => {
    const page = await open('Admin', '/pets?search=zebra&species=Other');
    await page.answer('/pets', pageOf([]));
    expect(page.text).toContain('Nothing matches No pet fits this search and species.');

    await page.press('Clear the filters');
    expect(await page.answer('/pets', pageOf([pet(1)]))).toEqual({ page: '1', pageSize: '20' });
    expect(page.url).toBe('/pets');
    expect(box(page)!.value).toBe('');
  });

  it('says what will be here while there are none', async () => {
    const owner = await open('PetOwner');
    await owner.answer('/pets', pageOf([]));
    expect(owner.text).toContain('No pets yet Add your first one');

    TestBed.resetTestingModule();
    const vet = await open('Vet', '/pets', ['pets.read']);
    await vet.answer('/pets', pageOf([]));
    expect(vet.text).toContain(
      'No patients yet A pet appears here once a visit with you is booked',
    );
  });

  it('can try again after a failure', async () => {
    const page = await open('PetOwner');
    await page.fail('/pets');
    expect(page.text).toContain('Your pets could not be loaded');
    await page.press('Try again');
    await page.answer('/pets', pageOf([pet(1)]));
    expect(page.all('.row-title')).toEqual(['Pet 1']);
  });
});
