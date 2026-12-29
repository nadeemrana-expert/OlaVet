import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { VetListComponent } from './vet-list.component';
import { AuthResponse, PagedResult, Vet } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';

const vet = (vetId: number, vetName: string): Vet => ({
  vetId,
  vetName,
  specialization: 'Surgery',
  fee: 2500,
  contactNumber: '0300-0000000',
  isActive: true,
  takesBookings: true,
  averageRating: 4.5,
  reviewCount: 2,
});

const page = (items: Vet[]): PagedResult<Vet> => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: 10,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});

describe('VetListComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [VetListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  // The app is zoneless: nothing re-renders a screen when an HTTP response lands unless the state is a signal.
  it('shows the vets once the response arrives', async () => {
    const fixture = TestBed.createComponent(VetListComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Loading veterinarians');

    http.expectOne((r) => r.url === '/api/vets').flush(page([vet(1, 'Dr. Ayesha Khan')]));
    await fixture.whenStable();

    expect(el.textContent).toContain('Dr. Ayesha Khan');
    expect(el.textContent).not.toContain('Loading veterinarians');
  });

  it('shows the empty state when there are no vets', async () => {
    const fixture = TestBed.createComponent(VetListComponent);
    await fixture.whenStable();

    http.expectOne((r) => r.url === '/api/vets').flush(page([]));
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('No veterinarians found');
  });

  const signIn = (permissions: string[]) => {
    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 't', roles: [], permissions } as Partial<AuthResponse>);
  };

  it('offers "Add vet" only to users allowed to create vets', async () => {
    signIn(['vets.read']);
    const owner = TestBed.createComponent(VetListComponent);
    await owner.whenStable();
    expect((owner.nativeElement as HTMLElement).textContent).not.toContain('Add vet');

    signIn(['vets.read', 'vets.create']);
    await owner.whenStable();
    expect((owner.nativeElement as HTMLElement).textContent).toContain('Add vet');
    http.match(() => true).forEach((r) => r.flush(page([])));
  });

  it('drops the answer to an older query when a newer one is sent', async () => {
    const fixture = TestBed.createComponent(VetListComponent);
    await fixture.whenStable();
    const first = http.expectOne((r) => r.url === '/api/vets');

    fixture.componentInstance['onSearch']('khan');
    await fixture.whenStable();

    expect(first.cancelled).toBe(true);
    http.expectOne((r) => r.url === '/api/vets/search').flush([vet(2, 'Dr. Imran Khan')]);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Dr. Imran Khan');
  });
});
