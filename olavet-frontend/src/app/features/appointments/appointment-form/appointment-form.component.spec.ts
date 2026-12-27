import { TestBed } from '@angular/core/testing';
import { ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { AppointmentFormComponent } from './appointment-form.component';
import { AuthService } from '../../../core/services/auth.service';
import {
  AuthResponse,
  Lab,
  LabTestOption,
  PagedResult,
  Pet,
  PetOwner,
  TimeSlot,
  Vet,
} from '../../../core/models';

const page = <T>(items: T[]): PagedResult<T> => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: 100,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});

const pet = { petId: 1, petOwnerId: 5, name: 'Biscuit', species: 'Dog' } as Pet;
const vet = { vetId: 2, vetName: 'Dr. Ayesha Khan', fee: 2500 } as Vet;
const lab = { labId: 3, labName: 'City Lab', discount: 10 } as Lab;
const owner = { petOwnerId: 5, wallet: 3000 } as PetOwner;
const slots: TimeSlot[] = [
  { startTime: '2030-01-05T05:00:00Z', endTime: '2030-01-05T05:30:00Z', isAvailable: true },
  { startTime: '2030-01-05T05:30:00Z', endTime: '2030-01-05T06:00:00Z', isAvailable: false },
];
const tests: LabTestOption[] = [
  { labTestId: 10, labTestName: 'CBC', listPrice: 1000, price: 900, turnaroundTimeHours: 24 },
  { labTestId: 11, labTestName: 'X-ray', listPrice: 2000, price: 1800 },
];

/** Tomorrow, yyyy-MM-dd in local time, as the date input gives it. */
const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

describe('AppointmentFormComponent', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<AppointmentFormComponent>;
  let el: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const type = async (selector: string, value: string) => {
    const input = el.querySelector(selector) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    input.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  };
  const click = async (button: Element | null | undefined) => {
    (button as HTMLElement).click();
    await fixture.whenStable();
  };
  const buttonNamed = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
  const component = () =>
    fixture.componentInstance as unknown as {
      petId: { setValue(v: number): void };
      vetForm: { controls: { vetId: { setValue(v: number): void } } };
      labForm: { controls: { labId: { setValue(v: number): void } } };
    };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [AppointmentFormComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http.expectOne('/api/auth/login').flush({
      accessToken: 't',
      roles: ['PetOwner'],
      permissions: ['appointments.create'],
      petOwnerId: 5,
    } as Partial<AuthResponse>);

    fixture = TestBed.createComponent(AppointmentFormComponent);
    el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/pets').flush(page([pet]));
    http.expectOne((r) => r.url === '/api/vets').flush(page([vet]));
    http.expectOne((r) => r.url === '/api/labs').flush(page([lab]));
    http.expectOne('/api/petowners/5').flush(owner);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it("shows the vet's free times once a vet and a day are chosen", async () => {
    expect(el.textContent).toContain('Choose a vet and a day');

    component().vetForm.controls.vetId.setValue(2);
    await type('#date', tomorrow());

    const request = http.expectOne((r) => r.url === '/api/appointments/vet/available-slots');
    expect(request.request.params.get('vetId')).toBe('2');
    expect(request.request.params.get('date')).toBe(tomorrow());
    request.flush(slots);
    await fixture.whenStable();

    const shown = [...el.querySelectorAll<HTMLButtonElement>('.slot')];
    expect(shown.length).toBe(2);
    expect(shown.map((b) => b.disabled)).toEqual([false, true]);
    expect(el.textContent).toContain('will be paid from the wallet');
  });

  it('books the chosen slot for the pet and its owner, then opens the appointment', async () => {
    component().petId.setValue(1);
    component().vetForm.controls.vetId.setValue(2);
    await type('#date', tomorrow());
    http.expectOne((r) => r.url === '/api/appointments/vet/available-slots').flush(slots);
    await fixture.whenStable();

    const book = buttonNamed('Book') as HTMLButtonElement;
    expect(book.disabled).toBe(true); // no time chosen yet
    await click(el.querySelector('.slot'));
    expect(book.disabled).toBe(false);
    await click(book);

    const post = http.expectOne('/api/appointments/vet');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({
      petId: 1,
      petOwnerId: 5,
      vetId: 2,
      appointmentType: 'Clinic',
      appointmentDateTime: '2030-01-05T05:00:00Z',
      reason: undefined,
      notes: undefined,
    });
    post.flush({ vetAppointmentId: 42 });
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith(['/appointments', 42]);
  });

  it("totals the ticked tests at the lab's prices and books them", async () => {
    await click(buttonNamed('Lab tests'));
    component().petId.setValue(1);
    component().labForm.controls.labId.setValue(3);
    await fixture.whenStable();
    http.expectOne('/api/labs/3/tests').flush(tests);
    await fixture.whenStable();

    for (const box of el.querySelectorAll<HTMLInputElement>('.test-list input[type=checkbox]')) {
      await click(box);
    }
    expect(el.querySelector('.summary')?.textContent).toContain('2,700');
    expect(el.querySelector('.test-list s')?.textContent).toContain('1,000'); // list price, struck

    await type('#dateTime', `${tomorrow()}T10:30`);
    await click(buttonNamed('Book'));

    const post = http.expectOne('/api/appointments/lab');
    expect(post.request.body).toEqual({
      petId: 1,
      petOwnerId: 5,
      labId: 3,
      appointmentDateTime: new Date(`${tomorrow()}T10:30`).toISOString(),
      notes: undefined,
      testIds: [10, 11],
    });
    post.flush({ labAppointmentId: 77 });
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith(['/appointments', 'lab', 77]);
  });

  it("won't book when the wallet holds less than the price", async () => {
    await click(buttonNamed('Lab tests'));
    component().labForm.controls.labId.setValue(3);
    await fixture.whenStable();
    http
      .expectOne('/api/labs/3/tests')
      .flush([{ labTestId: 12, labTestName: 'MRI', listPrice: 9000, price: 9000 }]);
    await fixture.whenStable();
    await click(el.querySelector('.test-list input[type=checkbox]'));

    expect(el.querySelector('.summary.warn')?.textContent).toContain("isn't enough");
    expect((buttonNamed('Book') as HTMLButtonElement).disabled).toBe(true);
  });
});
