import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { StaffFormComponent } from './staff-form.component';

describe('StaffFormComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [StaffFormComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function render() {
    const fixture = TestBed.createComponent(StaffFormComponent);
    http.expectOne('/api/staff').flush([{ userId: 5, role: 'Vet', entityId: 1, isActive: false }]);
    const page = (items: unknown[]) => ({ items, totalCount: items.length });
    http
      .expectOne((r) => r.url === '/api/vets')
      .flush(
        page([
          { vetId: 1, vetName: 'Dr. Taken' },
          { vetId: 2, vetName: 'Dr. Free' },
        ]),
      );
    http.expectOne((r) => r.url === '/api/labs').flush(page([{ labId: 7, labName: 'City Lab' }]));
    http.expectOne((r) => r.url === '/api/stores').flush(page([]));
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('offers only the vets without an account, and the labs for a technician', async () => {
    const { fixture, el } = await render();
    expect(el.querySelector('#entityId')!.textContent).toContain('Dr. Free');
    expect(el.querySelector('#entityId')!.textContent).not.toContain('Dr. Taken');

    const role = el.querySelector<HTMLSelectElement>('#role')!;
    role.value = 'LabTechnician';
    role.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(el.querySelector('#entityId')!.textContent).toContain('City Lab');
    expect(el.textContent).toContain('Lab *');
  });

  it('sends nothing until the form is complete, and says what is missing', async () => {
    const { fixture, el } = await render();
    el.querySelector<HTMLButtonElement>('button[type=submit]')!.click();
    await fixture.whenStable();

    expect(el.textContent).toContain('Choose who the account is for');
    expect(el.textContent).toContain('Enter a valid email address');
  });
});
