import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { By } from '@angular/platform-browser';
import { MedicalRecord } from '../../../core/models';
import { NotificationService } from '../../../core/services/notification.service';
import { FileFieldComponent } from '../../../shared/components/file-field/file-field.component';
import { UnsavedChanges } from '../../../shared/unsaved-changes';
import { press, signIn, textOf } from '../../../../testing';
import { RecordFormComponent } from './record-form.component';

const own = {
  recordId: 6,
  petId: 1,
  recordType: 'Vaccination',
  recordDate: '2025-07-07T05:00:00Z',
  diagnosis: 'Vaccination card',
  canEdit: true,
} as MedicalRecord;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RecordFormComponent],
  template: `<app-record-form [petId]="1" [record]="record()" (closed)="closed($event)" />`,
})
class HostComponent {
  readonly record = signal<MedicalRecord | undefined>(undefined);
  readonly closed = vi.fn<(changed: boolean) => void>();
}

describe('RecordFormComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  async function open(record?: MedicalRecord, role = 'PetOwner') {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    signIn(role);
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.record.set(record);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    return {
      element,
      closed: fixture.componentInstance.closed,
      http: TestBed.inject(HttpTestingController),
      saves: () => !element.querySelector<HTMLButtonElement>('[type=submit]')!.disabled,
      async type(id: string, value: string) {
        const field = element.querySelector<HTMLInputElement>(`#${id}`)!;
        field.value = value;
        field.dispatchEvent(new Event(field.tagName === 'SELECT' ? 'change' : 'input'));
        await fixture.whenStable();
      },
      async attach(file: File) {
        const field = fixture.debugElement.query(By.directive(FileFieldComponent));
        (field.componentInstance as FileFieldComponent).file.set(file);
        await fixture.whenStable();
      },
      async press(text: string, within: Element = element) {
        press(within, text);
        await fixture.whenStable();
      },
      settle: () => fixture.whenStable(),
    };
  }

  it('saves what was found or done, for now unless another day is given', async () => {
    const page = await open();
    expect(document.activeElement?.id).toBe('record-type');
    expect(page.saves()).toBe(false);
    await page.type('diagnosis', '  ');
    expect(page.saves()).toBe(false);
    await page.type('treatment', ' Ear drops twice a day. ');
    await page.press('Save the record');
    const request = page.http.expectOne('/api/medical-records');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      petId: 1,
      recordType: 'Report',
      recordDate: undefined,
      diagnosis: undefined,
      treatmentDescription: 'Ear drops twice a day.',
    });
    expect(page.saves()).toBe(false); // while it is being saved
    request.flush({ ...own, recordId: 9 });
    expect(page.closed).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('takes a day that has been, as a day in the clinic', async () => {
    const page = await open();
    await page.type('record-type', 'Vaccination');
    await page.type('diagnosis', 'Rabies');
    await page.type('record-day', '2027-01-05');
    expect(textOf(page.element.querySelector('.error'))).toBe('That day is still to come');
    expect(page.saves()).toBe(false);

    await page.type('record-day', '2026-12-23');
    await page.press('Save the record');
    expect(page.http.expectOne('/api/medical-records').request.body).toMatchObject({
      recordType: 'Vaccination',
      recordDate: '2026-12-22T19:00:00.000Z', // midnight in Lahore
    });
  });

  it('corrects a record without touching the time it was written', async () => {
    const page = await open(own);
    expect(page.element.querySelector<HTMLInputElement>('#record-day')!.value).toBe('2025-07-07');
    await page.type('diagnosis', 'Vaccination card from the old clinic');
    await page.press('Save the record');
    const request = page.http.expectOne('/api/medical-records/6');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      recordType: 'Vaccination',
      recordDate: own.recordDate,
      diagnosis: 'Vaccination card from the old clinic',
      treatmentDescription: undefined,
    });
  });

  it('sends the file after the record, and says so when only the file was refused', async () => {
    const warned = vi.spyOn(NotificationService.prototype, 'warning');
    const page = await open();
    await page.type('diagnosis', 'Fracture');
    await page.attach(new File(['x'], 'xray.png'));
    await page.press('Save the record');
    page.http.expectOne('/api/medical-records').flush({ ...own, recordId: 9 });
    const upload = page.http.expectOne('/api/medical-records/9/attachment');
    expect((upload.request.body as FormData).get('file')).toMatchObject({ name: 'xray.png' });
    upload.flush(null, { status: 400, statusText: 'Bad Request' });
    expect(warned).toHaveBeenCalledWith(
      'Saved without the file',
      'Edit the record to attach it again.',
    );
    expect(page.closed).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('stays open with what was written when it could not be saved', async () => {
    const page = await open();
    await page.type('diagnosis', 'Fracture');
    await page.press('Save the record');
    page.http
      .expectOne('/api/medical-records')
      .flush(null, { status: 500, statusText: 'Server Error' });
    await page.settle();
    expect(page.closed).not.toHaveBeenCalled();
    expect(page.saves()).toBe(true);
  });

  it('deletes what an owner wrote, after asking', async () => {
    const page = await open(own);
    await page.press('Delete the record');
    const dialog = page.element.querySelector('dialog')!;
    expect(textOf(dialog)).toContain("Vaccination of 7 Jul 2025. It can't be brought back.");
    page.http.expectNone('/api/medical-records/6');
    await page.press('Delete the record', dialog);
    const request = page.http.expectOne('/api/medical-records/6');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    expect(page.closed).toHaveBeenCalledExactlyOnceWith(true);
  });

  it.each([
    ['Vet', { ...own, vetId: 3 }, false],
    ['PetOwner', { ...own, vetId: 3 }, false],
    ['Admin', { ...own, vetId: 3 }, true],
  ])('lets a %s delete a record of a vet: %s', async (role, record, may) => {
    const page = await open(record, role);
    expect(textOf(page.element).includes('Delete the record')).toBe(may);
  });

  it('asks before the page is left with something unsaved', async () => {
    const page = await open();
    const unsaved = TestBed.inject(UnsavedChanges);
    expect(unsaved.mayLeave()).toBe(true);
    await page.type('diagnosis', 'Frac');
    expect(unsaved.mayLeave()).not.toBe(true);
  });
});
