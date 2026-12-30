import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { textOf } from '../../../../testing';
import { PatientSummaryComponent } from './patient-summary.component';

describe('PatientSummaryComponent', () => {
  async function show(records: object[] | null) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PatientSummaryComponent);
    fixture.componentRef.setInput('petId', 3);
    fixture.detectChanges();
    http
      .expectOne('/api/pets/3')
      .flush({ petId: 3, species: 'Cat', breed: 'Persian', gender: 'Female', petWeight: 4.2 });
    http
      .expectOne('/api/medical-records/pet/3')
      .flush(records, records ? {} : { status: 404, statusText: 'Not Found' });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('says what the pet is, and what was found the last time', async () => {
    const element = await show([
      { recordId: 3, recordType: 'Invoice', recordDate: '2026-12-01T05:00:00Z' },
      {
        recordId: 2,
        recordType: 'Report',
        recordDate: '2026-11-12T05:00:00Z',
        diagnosis: 'Ear infection',
        treatmentDescription: 'Drops twice a day',
      },
    ]);
    expect(textOf(element)).toBe(
      'Cat, Persian, female, 4.2 kg Last record, Thu 12 Nov Ear infection Drops twice a day All records',
    );
    expect(element.querySelector('a')!.getAttribute('href')).toBe('/medical-records?petId=3');
  });

  it('says so when there is nothing on record, and nothing when the records are not theirs to see', async () => {
    expect(textOf(await show([]))).toContain('No medical records yet.');
    TestBed.resetTestingModule();
    expect(textOf(await show(null))).toBe('Cat, Persian, female, 4.2 kg');
  });
});
