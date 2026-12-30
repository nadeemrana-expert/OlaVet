import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { PetListComponent } from './pet-list.component';
import { AuthService } from '../../../core/services/auth.service';
import { SearchBoxComponent } from '../../../shared/components/search-box/search-box.component';
import { AuthResponse, PagedResult, Pet } from '../../../core/models';

const pet = (petId: number, name: string, species = 'Dog', breed = 'Labrador'): Pet => ({
  ownerName: 'Ann Owner',
  petId,
  petOwnerId: 1,
  name,
  species,
  breed,
  isActive: true,
  createdDate: '2026-01-01T00:00:00Z',
});

const page = (items: Pet[]): PagedResult<Pet> => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: 10,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});

const session = (permissions: string[]): AuthResponse => ({
  userId: 1,
  email: 'user@example.test',
  firstName: 'Test',
  lastName: 'User',
  accessToken: 'token',
  accessTokenExpiry: new Date(Date.now() + 15 * 60_000).toISOString(),
  roles: [],
  permissions,
});

describe('PetListComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PetListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function signIn(permissions: string[]): void {
    TestBed.inject(AuthService).login({ email: 'user@example.test', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush(session(permissions));
  }

  async function render(pets: Pet[]) {
    const fixture = TestBed.createComponent(PetListComponent);
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/pets').flush(page(pets));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  // The app is zoneless: the screen only re-renders when the HTTP response lands because the state is a signal.
  it('shows the pets once the response arrives', async () => {
    const el = await render([pet(1, 'Buddy'), pet(2, 'Misty', 'Cat', 'Persian')]);

    expect(el.textContent).toContain('Buddy');
    expect(el.textContent).toContain('Misty');
    expect(el.textContent).not.toContain('Loading pets');
  });

  // It used to filter only the ten pets already loaded, so a pet on page 2 was never found.
  it('searches on the server, from the first page', async () => {
    const fixture = TestBed.createComponent(PetListComponent);
    await fixture.whenStable();
    http
      .expectOne((r) => r.url === '/api/pets')
      .flush(page([pet(1, 'Buddy'), pet(2, 'Misty', 'Cat', 'Persian')]));
    await fixture.whenStable();

    fixture.debugElement
      .query(By.directive(SearchBoxComponent))
      .componentInstance.searchChange.emit('persian');
    await fixture.whenStable();
    const search = http.expectOne((r) => r.url === '/api/pets');
    expect(search.request.params.get('search')).toBe('persian');
    expect(search.request.params.get('page')).toBe('1');
    search.flush(page([pet(2, 'Misty', 'Cat', 'Persian')]));
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Misty');
    expect(text).not.toContain('Buddy');
  });

  it('shows the empty state when there are no pets', async () => {
    const el = await render([]);

    expect(el.textContent).toContain('No pets found');
  });

  it('hides add, edit and delete without the permissions', async () => {
    signIn(['pets.read']);
    const el = await render([pet(1, 'Buddy')]);

    expect(el.textContent).not.toContain('Add pet');
    expect(el.querySelector('[aria-label="Edit Buddy"]')).toBeNull();
    expect(el.querySelector('[aria-label="Delete Buddy"]')).toBeNull();
  });

  it('offers add, edit and delete with the permissions', async () => {
    signIn(['pets.read', 'pets.create', 'pets.update', 'pets.delete']);
    const el = await render([pet(1, 'Buddy')]);

    expect(el.textContent).toContain('Add pet');
    expect(el.querySelector('[aria-label="Edit Buddy"]')).not.toBeNull();
    expect(el.querySelector('[aria-label="Delete Buddy"]')).not.toBeNull();
  });
});
