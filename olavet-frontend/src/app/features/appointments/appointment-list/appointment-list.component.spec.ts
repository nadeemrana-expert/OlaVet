import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AppointmentListComponent } from './appointment-list.component';
import {
  AuthResponse,
  LabAppointmentSummary,
  PagedResult,
  VetAppointment,
} from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';

const page = <T>(items: T[]): PagedResult<T> => ({
  items,
  totalCount: items.length,
  page: 1,
  pageSize: 10,
  totalPages: 1,
  hasPrevious: false,
  hasNext: false,
});

const vetAppointment: VetAppointment = {
  vetAppointmentId: 7,
  appointmentDateTime: '2026-01-05T05:00:00Z',
  appointmentType: 'Clinic',
  status: 'Pending',
  petId: 1,
  petName: 'Biscuit',
  petOwnerId: 1,
  ownerName: 'Ann Owner',
  vetId: 2,
  vetName: 'Dr. Ayesha Khan',
  fee: 2500,
  createdDate: '2026-01-01T00:00:00Z',
};

const labAppointment: LabAppointmentSummary = {
  labAppointmentId: 9,
  appointmentDateTime: '2026-01-06T05:00:00Z',
  status: 'Confirmed',
  petId: 1,
  petName: 'Biscuit',
  petOwnerId: 1,
  ownerName: 'Ann Owner',
  labId: 3,
  labName: 'City Lab',
};

describe('AppointmentListComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppointmentListComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    signIn(['PetOwner'], ['appointments.read']);
  });

  afterEach(() => http.verify());

  function signIn(roles: string[], permissions: string[]): void {
    TestBed.inject(AuthService).login({ email: 'a@b.test', password: 'x' }).subscribe();
    http
      .expectOne('/api/auth/login')
      .flush({ accessToken: 't', roles, permissions } as Partial<AuthResponse>);
  }

  it('shows the vet appointments once the response arrives', async () => {
    const fixture = TestBed.createComponent(AppointmentListComponent);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Loading appointments');

    http.expectOne((r) => r.url === '/api/appointments/vet').flush(page([vetAppointment]));
    await fixture.whenStable();

    expect(el.textContent).toContain('Dr. Ayesha Khan');
    expect(el.textContent).not.toContain('Loading appointments');
  });

  it("shows only one vet's upcoming visits when asked to", async () => {
    signIn(['Admin'], ['appointments.read']);
    const fixture = TestBed.createComponent(AppointmentListComponent);
    fixture.componentRef.setInput('vetId', '2');
    await fixture.whenStable();
    const request = http.expectOne((r) => r.url === '/api/appointments/vet');
    expect(request.request.params.get('vetId')).toBe('2');
    expect(request.request.params.get('upcoming')).toBe('true');
    request.flush(page([vetAppointment]));
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Upcoming visits with Dr. Ayesha Khan',
    );
  });

  it('loads the lab appointments when the lab tab is chosen', async () => {
    const fixture = TestBed.createComponent(AppointmentListComponent);
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/appointments/vet').flush(page([]));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('No appointments');

    const labTab = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Lab Appointments'),
    );
    labTab!.click();
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/appointments/lab').flush(page([labAppointment]));
    await fixture.whenStable();

    expect(el.textContent).toContain('City Lab');
    expect(el.querySelector('a[href="/lab/9"]')).not.toBeNull();
  });

  it('offers booking only to users who may create appointments', async () => {
    const fixture = TestBed.createComponent(AppointmentListComponent);
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/appointments/vet').flush(page([]));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('New Appointment');

    signIn(['PetOwner'], ['appointments.read', 'appointments.create']);
    await fixture.whenStable();
    expect(el.textContent).toContain('New Appointment');
  });

  it("shows a lab technician only the lab's appointments, without asking for vet ones", async () => {
    signIn(['LabTechnician'], ['appointments.read']);
    const fixture = TestBed.createComponent(AppointmentListComponent);
    await fixture.whenStable();

    // http.verify() in afterEach fails if a vet-appointments request was made (the API answers 403).
    http.expectOne((r) => r.url === '/api/appointments/lab').flush(page([labAppointment]));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Ann Owner');
    expect(el.textContent).not.toContain('Vet Appointments');
    // Their own lab's name would repeat on every row.
    expect(el.textContent).not.toContain('City Lab');
  });

  it("offers a vet their patients' lab tests", async () => {
    signIn(['Vet'], ['appointments.read']);
    const fixture = TestBed.createComponent(AppointmentListComponent);
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/appointments/vet').flush(page([vetAppointment]));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Dr. Ayesha Khan');

    const labTab = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes("Patients' Lab Tests"),
    );
    labTab!.click();
    await fixture.whenStable();
    http.expectOne((r) => r.url === '/api/appointments/lab').flush(page([labAppointment]));
    await fixture.whenStable();
    expect(el.textContent).toContain('City Lab');
  });
});
