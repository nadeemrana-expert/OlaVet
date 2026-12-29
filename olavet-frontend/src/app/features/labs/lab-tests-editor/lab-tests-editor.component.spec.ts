import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { LabTestsEditorComponent } from './lab-tests-editor.component';

const cbc = {
  labTestId: 1,
  labTestName: 'CBC',
  isOffered: true,
  listPrice: 1000,
  fee: null,
  price: 900,
};

describe('LabTestsEditorComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [LabTestsEditorComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function setFee(value: string) {
    const fixture = TestBed.createComponent(LabTestsEditorComponent);
    fixture.componentRef.setInput('labId', 7);
    await fixture.whenStable();
    http.expectOne('/api/labs/7/test-settings').flush([cbc]);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const fee = el.querySelector<HTMLInputElement>('[aria-label="Your fee for CBC"]')!;
    fee.value = value;
    fee.dispatchEvent(new Event('change'));
    return { fixture, el, fee };
  }

  it("saves the lab's fee and shows what owners then pay", async () => {
    const { fixture, el } = await setFee('800');
    const request = http.expectOne('/api/labs/7/test-settings/1');
    expect(request.request.body).toEqual({ isOffered: true, fee: 800 });
    request.flush({ ...cbc, fee: 800, price: 720 });
    await fixture.whenStable();

    expect(el.textContent).toContain('720');
  });

  it('does not send a fee of zero', async () => {
    const { fee } = await setFee('0');

    http.expectNone('/api/labs/7/test-settings/1');
    expect(fee.value).toBe('');
  });
});
