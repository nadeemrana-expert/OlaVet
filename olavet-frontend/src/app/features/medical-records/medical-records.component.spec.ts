import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { MedicalRecordsComponent } from './medical-records.component';

const pets = (...names: string[]) => ({
  items: names.map((name, i) => ({ petId: i + 1, petOwnerId: 1, name, species: 'Dog' })),
  totalCount: names.length,
  page: 1,
  pageSize: 20,
  totalPages: 1,
});

describe('MedicalRecordsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MedicalRecordsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists the pets to choose from and puts the choice in the URL', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(MedicalRecordsComponent);
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/pets').flush(pets('Rex', 'Misty'));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Choose a pet');

    const misty = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Misty'),
    );
    misty!.click();

    expect(navigate).toHaveBeenCalledWith(['/medical-records'], {
      queryParams: { petId: 2 },
      replaceUrl: false,
    });
  });

  it('shows the history of the pet in the URL', async () => {
    const fixture = TestBed.createComponent(MedicalRecordsComponent);
    fixture.componentRef.setInput('petId', '1');
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/pets').flush(pets('Rex', 'Misty'));
    http
      .expectOne('/api/medical-records/pet/1')
      .flush([
        { recordId: 5, petName: 'Rex', recordType: 'Report', diagnosis: 'Healthy', recordDate: '' },
      ]);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Healthy');
  });

  it('explains a pet whose records the user may not see', async () => {
    const fixture = TestBed.createComponent(MedicalRecordsComponent);
    fixture.componentRef.setInput('petId', '9');
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/pets').flush(pets('Rex', 'Misty'));
    http
      .expectOne('/api/medical-records/pet/9')
      .flush(null, { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      "This pet isn't one whose records you can see",
    );
  });
});
