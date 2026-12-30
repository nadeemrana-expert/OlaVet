import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { MedicalRecord } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { press, textOf } from '../../../../testing';
import { RecordRowsComponent } from './record-rows.component';

const byVet = {
  recordId: 5,
  petId: 1,
  recordType: 'Report',
  recordDate: '2026-10-28T12:20:00Z',
  diagnosis: 'Healthy.',
  treatmentDescription: 'Boosters given.\nNext due in a year.',
  vetId: 3,
  vetName: 'Dr. Sana Malik',
  canEdit: false,
} as MedicalRecord;
const byOwner = {
  recordId: 6,
  petId: 1,
  recordType: 'Vaccination',
  recordDate: '2025-07-07T05:00:00Z',
  treatmentDescription: 'First vaccinations.',
  attachment: { fileName: 'card.pdf', contentType: 'application/pdf', sizeBytes: 348_160 },
  canEdit: true,
} as MedicalRecord;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RecordRowsComponent],
  template: `
    <app-record-rows [records]="records()" [open]="open()" (edit)="open.set($event + '')">
      @if (inPlace()) {
        <ng-template #form let-record>Form for {{ record.recordId }}</ng-template>
      }
    </app-record-rows>
  `,
})
class HostComponent {
  readonly records = signal([byVet, byOwner]);
  readonly open = signal<string | null>(null);
  readonly inPlace = signal(false);
}

describe('RecordRowsComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  function show(role: string, set: (host: HostComponent) => void = () => undefined) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            hasRole: (r: string) => r === role,
            currentUser: () => ({ vetId: role === 'Vet' ? 3 : null }),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    set(fixture.componentInstance);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const texts = (selector: string) => [...element.querySelectorAll(selector)].map(textOf);
    return { element, texts, fixture };
  }

  it('says when, what was found, what was done and who wrote it', () => {
    const { texts } = show('Admin');
    expect(texts('li')).toEqual([
      'Wed 28 Oct Healthy. Boosters given. Next due in a year. Report Dr. Sana Malik',
      // Without a diagnosis the kind of record is its title, and isn't said twice.
      '7 Jul 2025 Vaccination First vaccinations. added by the owner card.pdf (340 kB) Edit the record of 7 Jul 2025',
    ]);
  });

  it('calls whoever reads it "you"', () => {
    expect(show('Vet').texts('.source p')[0]).toBe('Report by you');
    const theirs = show('PetOwner', (host) =>
      host.records.set([byOwner, { ...byOwner, recordId: 7, canEdit: false }]),
    );
    expect(theirs.texts('.source p')).toEqual(['added by you', 'added by the clinic']);
  });

  it('gives the file to whoever presses its name', () => {
    const { element } = show('PetOwner');
    press(element, 'card.pdf');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/medical-records/6/attachment').flush(null, {
      status: 500,
      statusText: 'Error',
    });
    http.verify();
  });

  it("leads to the pet's page to correct one, unless there is a form for it here", () => {
    const elsewhere = show('PetOwner');
    expect(elsewhere.texts('.edit')).toEqual(['Edit the record of 7 Jul 2025']);
    expect(elsewhere.element.querySelector('.edit')!.getAttribute('href')).toBe('/pets/1?record=6');

    const { element, texts, fixture } = show('PetOwner', (host) => host.inPlace.set(true));
    press(element, 'Edit');
    fixture.detectChanges();
    expect(texts('li')[1]).toBe('Form for 6');
    expect(texts('.edit')).toEqual([]); // one at a time
  });

  it("opens no form for a record that isn't the reader's to change", () => {
    const { texts } = show('PetOwner', (host) => {
      host.inPlace.set(true);
      host.open.set('5');
    });
    expect(texts('li')[0]).toContain('Healthy.');
  });
});
