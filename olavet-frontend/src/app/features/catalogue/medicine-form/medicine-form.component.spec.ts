import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { MedicineFormComponent } from './medicine-form.component';

describe('MedicineFormComponent', () => {
  let http: HttpTestingController;

  async function render(id?: string) {
    TestBed.configureTestingModule({
      imports: [MedicineFormComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(id ? { id } : {}) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(MedicineFormComponent);
    http
      .expectOne('/api/catalogue/medicine-types')
      .flush([{ medicineTypeId: 1, typeName: 'Tablet' }]);
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  afterEach(() => http.verify());

  it('asks for a name and a price before adding anything', async () => {
    const { fixture, el } = await render();
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    expect(el.textContent).toContain('Enter a price above 0');
    expect(el.textContent).not.toContain('In use'); // only an existing one can be retired
  });

  it('retires a medicine, sending back everything else unchanged', async () => {
    const { fixture, el } = await render('7');
    http.expectOne('/api/catalogue/medicines/7').flush({
      medicineId: 7,
      medicineName: 'Amoxi',
      mg: 50,
      price: 200,
      medicineTypeId: 1,
      medicineType: 'Tablet',
      requiresPrescription: true,
      isActive: true,
    });
    await fixture.whenStable();
    el.querySelector<HTMLInputElement>('input[formControlName=isActive]')!.click();
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();

    const request = http.expectOne('/api/catalogue/medicines/7');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      medicineName: 'Amoxi',
      mg: 50,
      price: 200,
      medicineTypeId: 1,
      manufacturer: null,
      description: null,
      requiresPrescription: true,
      isActive: false,
    });
  });
});
