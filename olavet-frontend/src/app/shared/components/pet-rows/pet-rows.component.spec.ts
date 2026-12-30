import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Pet } from '../../../core/models';
import { AuthService } from '../../../core/services/auth.service';
import { textOf } from '../../../../testing';
import { PetRowsComponent } from './pet-rows.component';

const bruno = {
  petId: 1,
  name: 'Bruno',
  species: 'Dog',
  breed: 'Beagle',
  gender: 'Male',
  dateOfBirth: '2022-05-01',
  petWeight: 12.5,
  color: 'Tricolour',
  ownerName: 'Ann Owner',
  nextVisitAt: '2027-01-02T08:30:00Z',
  lastVisitAt: '2026-12-29T05:00:00Z',
} as Pet;
const mano = { petId: 2, name: 'Mano', species: 'Cat', ownerName: 'Ann Owner' } as Pet;

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [PetRowsComponent],
  template: `
    <app-pet-rows [pets]="pets()" [oneOwner]="oneOwner()">
      @if (waiting()) {
        <ng-template #note let-pet
          ><p class="note">Results for {{ pet.name }}</p></ng-template
        >
      }
    </app-pet-rows>
  `,
})
class HostComponent {
  readonly pets = signal([bruno, mano]);
  readonly oneOwner = signal(false);
  readonly waiting = signal(false);
}

describe('PetRowsComponent', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-30T05:00:00Z'), toFake: ['Date'] }));
  afterEach(() => vi.useRealTimers());

  function show(role: string, set: (host: HostComponent) => void = () => undefined) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { hasRole: (r: string) => r === role } },
      ],
    });
    const fixture = TestBed.createComponent(HostComponent);
    set(fixture.componentInstance);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const texts = (selector: string) => [...element.querySelectorAll(selector)].map(textOf);
    return { element, texts };
  }

  it('tells an owner when each pet is seen, and books for one with nothing coming up', () => {
    const { element, texts } = show('PetOwner');
    expect(texts('li')).toEqual([
      'Bruno Beagle, male, 4 years, 12.5 kg Next visit Sat 2 Jan Last visit Yesterday',
      'Mano Cat Next visit None booked Last visit Not yet Book a visit for Mano',
    ]);
    expect(element.querySelector('.row-title a')!.getAttribute('href')).toBe('/pets/1');
    expect(element.querySelector('.btn-sm')!.getAttribute('href')).toBe(
      '/appointments/new?petId=2',
    );
  });

  it('tells a vet whose patient it is, and the one visit that counts', () => {
    const { element, texts } = show('Vet', (host) =>
      host.pets.set([bruno, { ...bruno, nextVisitAt: undefined }, mano]),
    );
    expect(texts('li')).toEqual([
      'Bruno Dog, Beagle, male, 4 years, 12.5 kg Ann Owner Next visit Sat 2 Jan',
      'Bruno Dog, Beagle, male, 4 years, 12.5 kg Ann Owner Last visit Yesterday',
      'Mano Cat Ann Owner Last visit Not yet',
    ]);
    // Most have a visit coming up, so only the others show what the day is.
    expect(texts('dt.sr-only')).toEqual(['Next visit']);
    expect(element.querySelector('.btn-sm')).toBeNull();
  });

  it("leaves out the owner on that owner's own page, where an admin may book for them", () => {
    const { texts } = show('Admin', (host) => host.oneOwner.set(true));
    expect(texts('li')).toEqual([
      'Bruno Dog, Beagle, male, 4 years, 12.5 kg Next visit Sat 2 Jan Last visit Yesterday',
      'Mano Cat Next visit None booked Last visit Not yet Book a visit for Mano',
    ]);
  });

  it('points out a pet nobody has seen for a year, unless a visit is booked', () => {
    const lastVisitAt = '2025-12-01T05:00:00Z';
    const { texts } = show('PetOwner', (host) =>
      host.pets.set([
        { ...bruno, lastVisitAt },
        { ...mano, lastVisitAt },
      ]),
    );
    expect(texts('.due')).toEqual(['1 Dec 2025']);
    expect(texts('li')[1]).toContain('Last visit 1 Dec 2025');
  });

  it('adds what else there is to say about a pet', () => {
    const { texts } = show('PetOwner', (host) => host.waiting.set(true));
    expect(texts('li .note')).toEqual(['Results for Bruno', 'Results for Mano']);
  });
});
